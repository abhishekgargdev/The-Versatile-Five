const { v4: uuidv4 } = require('uuid');
const db = require('../../shared/database/dynamodb');
const { authenticateRequest } = require('../../shared/utils/auth');
const { success, unauthorized, validationError, internalError, error } = require('../../shared/utils/response');
const { getPlayersWithUsername } = require('../../shared/utils/playerUtils');
const { 
  TABLE_NAMES, 
  GAME_CONFIG, 
  GAME_STATES
} = require('../../shared/constants/gameConfig');
const { GAME_ERRORS, AUTH_ERRORS, USER_ERRORS } = require('../../shared/constants/errorCodes');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');

/**
 * Create a new game
 * @param {object} event - Lambda event object
 * @param {object} context - Lambda context object
 * @returns {object} - Lambda response object
 */

const createGameHandler = async (event, context) => {
  try {
    console.log('Create game request received:', JSON.stringify(event, null, 2));

    // Authenticate request
    const auth = await authenticateRequest(event);
    if (!auth.isAuthenticated) {
      return unauthorized(auth.error, event);
    }

    const { userId } = auth.user;

    // Validate user exists (username will be looked up when needed from Users table)
    const user = await db.getItem(TABLE_NAMES.USERS, { userId });
    if (!user) {
      return error(
        MESSAGE_KEYS.USER_NOT_FOUND,
        USER_ERRORS.USER_NOT_FOUND.statusCode,
        USER_ERRORS.USER_NOT_FOUND.code,
        null,
        event
      );
    }

    // Parse request body
    let requestBody = {};
    if (event.body) {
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
    }

    // Game settings with defaults
    const gameSettings = {
      maxPlayers: Math.min(Math.max(requestBody.maxPlayers || GAME_CONFIG.MAX_PLAYERS, GAME_CONFIG.MIN_PLAYERS), GAME_CONFIG.MAX_PLAYERS),
      isPrivate: requestBody.isPrivate || false,
      password: requestBody.password || null,
      timeLimit: requestBody.timeLimit || GAME_CONFIG.TURN_TIMEOUT_SECONDS,
      betAmount: Math.max(0, requestBody.betAmount || 0), // Coin bet amount (0 = no bet)
    };

    // Validate password requirement for private games
    if (gameSettings.isPrivate && !gameSettings.password) {
      return error(
        MESSAGE_KEYS.GAME_PASSWORD_REQUIRED,
        GAME_ERRORS.GAME_PASSWORD_REQUIRED.statusCode,
        GAME_ERRORS.GAME_PASSWORD_REQUIRED.code,
        null,
        event
      );
    }

    // Create game ID
    const gameId = uuidv4();

    // Create initial game state (only store userId - username will be looked up when needed)
    const gameData = {
      gameId,
      hostUserId: userId,
      players: [
        {
          userId,
          connectionId: null, // Will be set when player connects via WebSocket
          isReady: false,
          score: 0,
          cards: [], // Cards will be dealt when game starts
        }
      ],
      status: GAME_STATES.WAITING,
      currentTurn: 0,
      gameSettings,
      gameState: {
        deck: [], // Will be initialized when game starts
        discardPile: [],
        currentRound: 1,
        totalRounds: GAME_CONFIG.DEFAULT_ROUNDS,
      },
      winner: null,
      startedAt: null,
      completedAt: null,
    };

    // Save game to database
    await db.putItem(TABLE_NAMES.GAMES, gameData);

    // Prepare response data (get fresh usernames from Users table)
    const playersWithUsername = await getPlayersWithUsername(gameData.players);
    
    const responseData = {
      gameId: gameData.gameId,
      hostUserId: gameData.hostUserId,
      players: playersWithUsername.map(player => ({
        userId: player.userId,
        username: player.username,
        isReady: player.isReady,
        score: player.score,
      })),
      status: gameData.status,
      gameSettings: {
        maxPlayers: gameData.gameSettings.maxPlayers,
        isPrivate: gameData.gameSettings.isPrivate,
        timeLimit: gameData.gameSettings.timeLimit,
        betAmount: gameData.gameSettings.betAmount,
        // Don't include password in response
      },
      gameState: {
        currentRound: gameData.gameState.currentRound,
        totalRounds: gameData.gameState.totalRounds,
      },
      createdAt: gameData.createdAt,
    };

    console.log('Game created successfully:', gameId);
    return success(responseData, MESSAGE_KEYS.GAME_CREATED, 201, event);

  } catch (err) {
    console.error('Create game error:', err);
    return internalError('FAILED_TO_CREATE_GAME', err, null, event);
  }
};

// Export handler with rate limiting
exports.handler = withRateLimit(createGameHandler);
