const db = require('../../shared/database/dynamodb');
const { websocket } = require('../../shared/utils/response');
const { TABLE_NAMES, GAME_STATES } = require('../../shared/constants/gameConfig');

/**
 * Handle WebSocket disconnection
 * @param {object} event - Lambda event object
 * @param {object} context - Lambda context object
 * @returns {object} - Lambda response object
 */
exports.handler = async (event, context) => {
  try {
    console.log('WebSocket disconnect request received:', JSON.stringify(event, null, 2));

    const { connectionId } = event.requestContext;

    // Get connection data
    const connection = await db.getItem(TABLE_NAMES.GAME_SESSIONS, { connectionId });

    if (connection) {
      const { userId, username } = connection;

      // Update connection status to disconnected
      await db.updateItem(
        TABLE_NAMES.GAME_SESSIONS,
        { connectionId },
        'SET #status = :status, disconnectedAt = :disconnectedAt, lastActivity = :lastActivity',
        {
          ':status': 'disconnected',
          ':disconnectedAt': new Date().toISOString(),
          ':lastActivity': new Date().toISOString(),
        },
        {
          '#status': 'status',
        }
      );

      // Find and update any active games where this user is a player
      try {
        // Query games where user is a player (this would need a GSI in production)
        const userGames = await db.scanItems(
          TABLE_NAMES.GAMES,
          'contains(players, :userId) AND #status = :gameStatus',
          {
            ':userId': userId,
            ':gameStatus': GAME_STATES.IN_PROGRESS,
          }
        );

        // Update the connection ID in each active game
        for (const game of userGames) {
          const playerIndex = game.players.findIndex(player => player.userId === userId);
          if (playerIndex !== -1) {
            const updatedPlayers = [...game.players];
            updatedPlayers[playerIndex] = {
              ...updatedPlayers[playerIndex],
              connectionId: null, // Remove connection ID
              lastSeen: new Date().toISOString(),
            };

            await db.updateItem(
              TABLE_NAMES.GAMES,
              { gameId: game.gameId },
              'SET players = :players',
              {
                ':players': updatedPlayers,
              }
            );
          }
        }
      } catch (gameUpdateError) {
        console.error('Error updating games on disconnect:', gameUpdateError);
        // Don't fail the disconnect if game update fails
      }

      console.log(`WebSocket disconnected for user ${userId} (${username}) with connectionId: ${connectionId}`);
    } else {
      console.log(`WebSocket disconnect for unknown connectionId: ${connectionId}`);
    }

    // Clean up the connection record (optional - you might want to keep it for analytics)
    // await db.deleteItem(TABLE_NAMES.GAME_SESSIONS, { connectionId });

    return websocket(200);

  } catch (error) {
    console.error('WebSocket disconnect error:', error);
    return websocket(500, { message: 'Internal server error' });
  }
}; 