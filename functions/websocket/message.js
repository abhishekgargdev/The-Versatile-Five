const AWS = require('aws-sdk');
const db = require('../../shared/database/dynamodb');
const { validateSchema } = require('../../shared/utils/validation');
const { websocket } = require('../../shared/utils/response');
const { getPlayersWithUsername, getUsernameByUserId } = require('../../shared/utils/playerUtils');
const { websocketMessageSchema } = require('../../shared/database/schemas');
const { 
  TABLE_NAMES, 
  WS_MESSAGE_TYPES, 
  GAME_STATES 
} = require('../../shared/constants/gameConfig');
const { WEBSOCKET_ERRORS } = require('../../shared/constants/errorCodes');

// Initialize API Gateway Management API
const apiGateway = new AWS.ApiGatewayManagementApi({
  endpoint: process.env.WEBSOCKET_ENDPOINT,
});

/**
 * Send message to a specific connection
 * @param {string} connectionId - Connection ID
 * @param {object} data - Data to send
 */
const sendToConnection = async (connectionId, data) => {
  try {
    await apiGateway.postToConnection({
      ConnectionId: connectionId,
      Data: JSON.stringify(data),
    }).promise();
  } catch (error) {
    if (error.statusCode === 410) {
      // Connection is stale, remove it
      console.log(`Removing stale connection: ${connectionId}`);
      await db.deleteItem(TABLE_NAMES.GAME_SESSIONS, { connectionId });
    } else {
      console.error(`Error sending to connection ${connectionId}:`, error);
    }
    throw error;
  }
};

/**
 * Send message to all players in a game
 * @param {string} gameId - Game ID
 * @param {object} data - Data to send
 * @param {string} excludeConnectionId - Connection ID to exclude
 */
const sendToGame = async (gameId, data, excludeConnectionId = null) => {
  try {
    // Get all connections for this game
    const connections = await db.queryItems(
      TABLE_NAMES.GAME_SESSIONS,
      'gameId = :gameId AND #status = :status',
      {
        ':gameId': gameId,
        ':status': 'connected',
      },
      'GameIdIndex'
    );

    const sendPromises = connections
      .filter(conn => conn.connectionId !== excludeConnectionId)
      .map(conn => sendToConnection(conn.connectionId, data));

    await Promise.allSettled(sendPromises);
  } catch (error) {
    console.error('Error sending to game:', error);
  }
};

/**
 * Handle joining a game via WebSocket
 * @param {string} connectionId - Connection ID
 * @param {string} userId - User ID
 * @param {string} gameId - Game ID
 */
const handleJoinGame = async (connectionId, userId, gameId) => {
  try {
    // Get game details
    const game = await db.getItem(TABLE_NAMES.GAMES, { gameId });
    
    if (!game) {
      await sendToConnection(connectionId, {
        type: WS_MESSAGE_TYPES.ERROR,
        message: 'Game not found',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // Check if user is in the game
    const playerIndex = game.players.findIndex(player => player.userId === userId);
    if (playerIndex === -1) {
      await sendToConnection(connectionId, {
        type: WS_MESSAGE_TYPES.ERROR,
        message: 'You are not a player in this game',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // Update player's connection ID in the game
    const updatedPlayers = [...game.players];
    updatedPlayers[playerIndex] = {
      ...updatedPlayers[playerIndex],
      connectionId,
      lastSeen: new Date().toISOString(),
    };

    await db.updateItem(
      TABLE_NAMES.GAMES,
      { gameId },
      'SET players = :players',
      {
        ':players': updatedPlayers,
      }
    );

    // Update connection with game ID
    await db.updateItem(
      TABLE_NAMES.GAME_SESSIONS,
      { connectionId },
      'SET gameId = :gameId, lastActivity = :lastActivity',
      {
        ':gameId': gameId,
        ':lastActivity': new Date().toISOString(),
      }
    );

    // Get fresh usernames from Users table
    const playersWithUsername = await getPlayersWithUsername(updatedPlayers);

    // Send current game state to the joining player
    await sendToConnection(connectionId, {
      type: WS_MESSAGE_TYPES.GAME_UPDATE,
      gameId,
      game: {
        ...game,
        players: playersWithUsername.map((player, index) => ({
          userId: player.userId,
          username: player.username,
          isReady: player.isReady,
          score: player.score,
          cardCount: player.cards.length,
          cards: player.userId === userId ? player.cards : [], // Only show own cards
          isCurrentTurn: game.currentTurn === index,
          isHost: player.userId === game.hostUserId,
          isConnected: !!player.connectionId,
        })),
      },
      timestamp: new Date().toISOString(),
    });

    // Notify other players that someone joined
    const joiningPlayer = playersWithUsername[playerIndex];
    await sendToGame(gameId, {
      type: WS_MESSAGE_TYPES.NOTIFICATION,
      message: `${joiningPlayer.username} connected to the game`,
      gameId,
      timestamp: new Date().toISOString(),
    }, connectionId);

  } catch (error) {
    console.error('Error handling join game:', error);
    await sendToConnection(connectionId, {
      type: WS_MESSAGE_TYPES.ERROR,
      message: 'Failed to join game',
      timestamp: new Date().toISOString(),
    });
  }
};

/**
 * Handle leaving a game via WebSocket
 * @param {string} connectionId - Connection ID
 * @param {string} userId - User ID
 * @param {string} gameId - Game ID
 */
const handleLeaveGame = async (connectionId, userId, gameId) => {
  try {
    // Get game details
    const game = await db.getItem(TABLE_NAMES.GAMES, { gameId });
    
    if (!game) {
      return;
    }

    // Find player in game
    const playerIndex = game.players.findIndex(player => player.userId === userId);
    if (playerIndex === -1) {
      return;
    }

    // Get fresh username from Users table for notification
    const playerName = await getUsernameByUserId(userId);

    // Update player's connection ID to null
    const updatedPlayers = [...game.players];
    updatedPlayers[playerIndex] = {
      ...updatedPlayers[playerIndex],
      connectionId: null,
      lastSeen: new Date().toISOString(),
    };

    await db.updateItem(
      TABLE_NAMES.GAMES,
      { gameId },
      'SET players = :players',
      {
        ':players': updatedPlayers,
      }
    );

    // Update connection to remove game ID
    await db.updateItem(
      TABLE_NAMES.GAME_SESSIONS,
      { connectionId },
      'REMOVE gameId SET lastActivity = :lastActivity',
      {
        ':lastActivity': new Date().toISOString(),
      }
    );

    // Notify other players
    await sendToGame(gameId, {
      type: WS_MESSAGE_TYPES.NOTIFICATION,
      message: `${playerName} disconnected from the game`,
      gameId,
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('Error handling leave game:', error);
  }
};

/**
 * Handle chat messages
 * @param {string} connectionId - Connection ID
 * @param {string} userId - User ID
 * @param {string} username - Username
 * @param {object} data - Message data
 */
const handleChatMessage = async (connectionId, userId, username, data) => {
  try {
    const { gameId, message } = data;

    if (!gameId || !message) {
      await sendToConnection(connectionId, {
        type: WS_MESSAGE_TYPES.ERROR,
        message: 'Game ID and message are required',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // Sanitize message
    const sanitizedMessage = message.trim().slice(0, 500); // Limit message length

    if (!sanitizedMessage) {
      return;
    }

    // Send chat message to all players in the game
    await sendToGame(gameId, {
      type: WS_MESSAGE_TYPES.CHAT,
      gameId,
      message: {
        userId,
        username,
        content: sanitizedMessage,
        timestamp: new Date().toISOString(),
      },
    });

  } catch (error) {
    console.error('Error handling chat message:', error);
  }
};

/**
 * Handle WebSocket messages
 * @param {object} event - Lambda event object
 * @param {object} context - Lambda context object
 * @returns {object} - Lambda response object
 */
exports.handler = async (event, context) => {
  try {
    console.log('WebSocket message received:', JSON.stringify(event, null, 2));

    const { connectionId } = event.requestContext;

    // Get connection data
    const connection = await db.getItem(TABLE_NAMES.GAME_SESSIONS, { connectionId });

    if (!connection) {
      console.log('Connection not found:', connectionId);
      return websocket(404, { message: 'Connection not found' });
    }

    const { userId } = connection;

    // Get fresh username from Users table
    const username = await getUsernameByUserId(userId);

    // Parse message body
    let messageData;
    try {
      messageData = JSON.parse(event.body);
    } catch (parseError) {
      await sendToConnection(connectionId, {
        type: WS_MESSAGE_TYPES.ERROR,
        message: 'Invalid message format',
        timestamp: new Date().toISOString(),
      });
      return websocket(400, { message: 'Invalid JSON' });
    }

    // Validate message schema
    const validation = validateSchema(messageData, websocketMessageSchema);
    if (!validation.isValid) {
      await sendToConnection(connectionId, {
        type: WS_MESSAGE_TYPES.ERROR,
        message: 'Invalid message format',
        details: validation.errors,
        timestamp: new Date().toISOString(),
      });
      return websocket(400, { message: 'Validation failed' });
    }

    const { action, gameId, data } = validation.data;

    // Update last activity
    await db.updateItem(
      TABLE_NAMES.GAME_SESSIONS,
      { connectionId },
      'SET lastActivity = :lastActivity',
      {
        ':lastActivity': new Date().toISOString(),
      }
    );

    // Handle different message types
    switch (action) {
      case WS_MESSAGE_TYPES.JOIN_GAME:
        if (!gameId) {
          await sendToConnection(connectionId, {
            type: WS_MESSAGE_TYPES.ERROR,
            message: 'Game ID is required',
            timestamp: new Date().toISOString(),
          });
          break;
        }
        await handleJoinGame(connectionId, userId, gameId);
        break;

      case WS_MESSAGE_TYPES.LEAVE_GAME:
        if (!gameId) {
          await sendToConnection(connectionId, {
            type: WS_MESSAGE_TYPES.ERROR,
            message: 'Game ID is required',
            timestamp: new Date().toISOString(),
          });
          break;
        }
        await handleLeaveGame(connectionId, userId, gameId);
        break;

      case WS_MESSAGE_TYPES.CHAT:
        await handleChatMessage(connectionId, userId, username, data);
        break;

      case WS_MESSAGE_TYPES.READY:
        // Handle ready status (this could trigger game logic)
        if (gameId) {
          await sendToGame(gameId, {
            type: WS_MESSAGE_TYPES.NOTIFICATION,
            message: `${username} is ready`,
            gameId,
            timestamp: new Date().toISOString(),
          }, connectionId);
        }
        break;

      default:
        await sendToConnection(connectionId, {
          type: WS_MESSAGE_TYPES.ERROR,
          message: 'Unknown action',
          timestamp: new Date().toISOString(),
        });
        break;
    }

    return websocket(200);

  } catch (error) {
    console.error('WebSocket message error:', error);
    return websocket(500, { message: 'Internal server error' });
  }
}; 