const db = require('../../shared/database/dynamodb');
const { authenticateRequest, comparePassword } = require('../../shared/utils/auth');
const { success, unauthorized, notFound, error, internalError } = require('../../shared/utils/response');
const { getPlayersWithUsername } = require('../../shared/utils/playerUtils');
const { 
  TABLE_NAMES, 
  GAME_STATES, 
  PLAYER_STATES 
} = require('../../shared/constants/gameConfig');
const { GAME_ERRORS, AUTH_ERRORS } = require('../../shared/constants/errorCodes');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');

/**
 * Join an existing game
 * @param {object} event - Lambda event object
 * @param {object} context - Lambda context object
 * @returns {object} - Lambda response object
 */

const joinGameHandler = async (event, context) => {
  try {
    console.log('Join game request received:', JSON.stringify(event, null, 2));

    // Authenticate request
    const auth = await authenticateRequest(event);
    if (!auth.isAuthenticated) {
      return unauthorized(auth.error, event);
    }

    const { userId } = auth.user;

    // Validate user exists (username will be looked up when needed from Users table)
    const user = await db.getItem(TABLE_NAMES.USERS, { userId });
    if (!user) {
      return notFound(MESSAGE_KEYS.USER_NOT_FOUND, event);
    }

    // Parse request body
    let requestBody;
    try {
      requestBody = JSON.parse(event.body);
    } catch (parseError) {
      return error(
        MESSAGE_KEYS.INVALID_JSON,
        AUTH_ERRORS.INVALID_JSON.statusCode,
        AUTH_ERRORS.INVALID_JSON.code,
        null,
        event
      );
    }

    const { gameId, password } = requestBody;

    if (!gameId) {
      return error(
        MESSAGE_KEYS.GAME_ID_REQUIRED,
        GAME_ERRORS.GAME_ID_REQUIRED.statusCode,
        GAME_ERRORS.GAME_ID_REQUIRED.code,
        null,
        event
      );
    }

    // Get game from database
    const game = await db.getItem(TABLE_NAMES.GAMES, { gameId });

    if (!game) {
      return notFound(MESSAGE_KEYS.GAME_NOT_FOUND, event);
    }

    // Check if game has already started
    if (game.status !== GAME_STATES.WAITING) {
      return error(
        MESSAGE_KEYS.GAME_ALREADY_STARTED,
        GAME_ERRORS.GAME_ALREADY_STARTED.statusCode,
        GAME_ERRORS.GAME_ALREADY_STARTED.code,
        null,
        event
      );
    }

    // Check if game is full
    if (game.players.length >= game.gameSettings.maxPlayers) {
      return error(
        MESSAGE_KEYS.GAME_FULL,
        GAME_ERRORS.GAME_FULL.statusCode,
        GAME_ERRORS.GAME_FULL.code,
        null,
        event
      );
    }

    // Check if user is already in the game
    const existingPlayer = game.players.find(player => player.userId === userId);
    if (existingPlayer) {
      // User is already in the game, return current game state
      // Get fresh usernames from Users table
      const playersWithUsername = await getPlayersWithUsername(game.players);
      
      const responseData = {
        gameId: game.gameId,
        hostUserId: game.hostUserId,
        players: playersWithUsername.map(player => ({
          userId: player.userId,
          username: player.username,
          isReady: player.isReady,
          score: player.score,
          isCurrentPlayer: player.userId === userId,
        })),
        status: game.status,
        gameSettings: {
          maxPlayers: game.gameSettings.maxPlayers,
          isPrivate: game.gameSettings.isPrivate,
          timeLimit: game.gameSettings.timeLimit,
          betAmount: game.gameSettings.betAmount,
        },
        gameState: {
          currentRound: game.gameState.currentRound,
          totalRounds: game.gameState.totalRounds,
          currentTurn: game.currentTurn,
        },
        message: 'You are already in this game',
      };

      return success(responseData, MESSAGE_KEYS.ALREADY_IN_GAME, 200, event);
    }

    // Check if game has a bet amount and validate player's coin balance
    const betAmount = game.gameSettings.betAmount || 0;
    if (betAmount > 0) {
      // Get user stats to check coin balance
      const userStats = await db.getItem(TABLE_NAMES.USER_STATS, { userId });
      const playerCoins = userStats?.coins || 0;
      
      if (playerCoins < betAmount) {
        return error(
          MESSAGE_KEYS.INSUFFICIENT_BET_COINS,
          GAME_ERRORS.INSUFFICIENT_BET_COINS.statusCode,
          GAME_ERRORS.INSUFFICIENT_BET_COINS.code,
          {
            required: betAmount,
            available: playerCoins,
          },
          event
        );
      }
    }

    // Check password for private games
    if (game.gameSettings.isPrivate) {
      if (!password) {
        return error(
          MESSAGE_KEYS.GAME_PASSWORD_REQUIRED,
          GAME_ERRORS.GAME_PASSWORD_REQUIRED.statusCode,
          GAME_ERRORS.GAME_PASSWORD_REQUIRED.code,
          null,
          event
        );
      }

      if (password !== game.gameSettings.password) {
        return error(
          MESSAGE_KEYS.INCORRECT_GAME_PASSWORD,
          GAME_ERRORS.INCORRECT_GAME_PASSWORD.statusCode,
          GAME_ERRORS.INCORRECT_GAME_PASSWORD.code,
          null,
          event
        );
      }
    }

    // Add player to game (only store userId - username will be looked up when needed)
    const newPlayer = {
      userId,
      connectionId: null, // Will be set when player connects via WebSocket
      isReady: false,
      score: 0,
      cards: [], // Cards will be dealt when game starts
    };

    const updatedPlayers = [...game.players, newPlayer];

    // Update game in database
    const updatedGame = await db.updateItem(
      TABLE_NAMES.GAMES,
      { gameId },
      'SET players = :players, #updatedAt = :updatedAt',
      {
        ':players': updatedPlayers,
        ':updatedAt': new Date().toISOString(),
      },
      {
        '#updatedAt': 'updatedAt',
      }
    );

    // Prepare response data (get fresh usernames from Users table)
    const playersWithUsername = await getPlayersWithUsername(updatedGame.players);
    
    const responseData = {
      gameId: updatedGame.gameId,
      hostUserId: updatedGame.hostUserId,
      players: playersWithUsername.map(player => ({
        userId: player.userId,
        username: player.username,
        isReady: player.isReady,
        score: player.score,
        isCurrentPlayer: player.userId === userId,
        isHost: player.userId === updatedGame.hostUserId,
      })),
      status: updatedGame.status,
      gameSettings: {
        maxPlayers: updatedGame.gameSettings.maxPlayers,
        isPrivate: updatedGame.gameSettings.isPrivate,
        timeLimit: updatedGame.gameSettings.timeLimit,
        betAmount: updatedGame.gameSettings.betAmount,
      },
      gameState: {
        currentRound: updatedGame.gameState.currentRound,
        totalRounds: updatedGame.gameState.totalRounds,
        currentTurn: updatedGame.currentTurn,
        playersNeeded: updatedGame.gameSettings.maxPlayers - updatedGame.players.length,
      },
      joinedAt: new Date().toISOString(),
    };

    console.log(`Player ${userId} joined game ${gameId} successfully`);
    return success(responseData, MESSAGE_KEYS.GAME_JOINED, 200, event);

  } catch (err) {
    console.error('Join game error:', err);
    return internalError('FAILED_TO_JOIN_GAME', err, null, event);
  }
};

// Export handler with rate limiting
exports.handler = withRateLimit(joinGameHandler);

