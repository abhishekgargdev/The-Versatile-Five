const db = require('../../shared/database/dynamodb');
const { validateSchema } = require('../../shared/utils/validation');
const { comparePassword, generateTokenPair } = require('../../shared/utils/auth');
const { success, error, validationError, internalError, unauthorized } = require('../../shared/utils/response');
const { loginSchema } = require('../../shared/database/schemas');
const { AUTH_ERRORS, USER_ERRORS } = require('../../shared/constants/errorCodes');
const { TABLE_NAMES } = require('../../shared/constants/gameConfig');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');

/**
 * Login user
 * @param {object} event - Lambda event object
 * @param {object} context - Lambda context object
 * @returns {object} - Lambda response object
 */
const loginHandler = async (event, context) => {
  try {
    console.log('Login request received:', JSON.stringify(event, null, 2));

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

    // Validate request data
    const validation = validateSchema(requestBody, loginSchema);
    if (!validation.isValid) {
      return validationError(MESSAGE_KEYS.VALIDATION_FAILED, validation.errors, event);
    }

    const { email, password } = validation.data;

    // Find user by email
    const users = await db.queryItems(
      TABLE_NAMES.USERS,
      'email = :email',
      { ':email': email.toLowerCase() },
      'EmailIndex'
    );

    if (users.length === 0) {
      return unauthorized(MESSAGE_KEYS.INVALID_CREDENTIALS, event);
    }

    const user = users[0];

    // Check if account is active
    if (!user.isActive) {
      return error(
        MESSAGE_KEYS.ACCOUNT_DISABLED,
        AUTH_ERRORS.ACCOUNT_DISABLED.statusCode,
        AUTH_ERRORS.ACCOUNT_DISABLED.code,
        null,
        event
      );
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, user.passwordHash);
    if (!isPasswordValid) {
      return unauthorized(MESSAGE_KEYS.INVALID_CREDENTIALS, event);
    }

    // Get user stats
    const userStats = await db.getItem(TABLE_NAMES.USER_STATS, { userId: user.userId });

    // Generate tokens
    const tokens = generateTokenPair({
      userId: user.userId,
      email: user.email,
      username: user.username,
    });

    // Update last login time
    await db.updateItem(
      TABLE_NAMES.USERS,
      { userId: user.userId },
      'SET lastLoginAt = :lastLoginAt, #updatedAt = :updatedAt',
      {
        ':lastLoginAt': new Date().toISOString(),
        ':updatedAt': new Date().toISOString(),
      },
      {
        '#updatedAt': 'updatedAt',
      }
    );

    // Prepare response data (exclude sensitive information)
    // Note: coins, level, xp, matchStats come from User Stats table
    const responseData = {
      user: {
        userId: user.userId,
        email: user.email,
        provider: user.provider || 'email',
        displayName: user.displayName || user.username,
        gender: user.gender || 1,
        avatarUrl: user.avatarUrl || user.avatar || '',
        region: user.region || 'US',
        language: user.language || 'EN',
        fives: user.fives || 0.0,
        isVIP: user.isVIP || false,
        vipSince: user.vipSince || '',
        badges: user.badges || [],
        customizations: user.customizations || {
          avatarFrame: 'default_frame',
          cardBack: 'classic_card',
          tableBackground: 'standard_table',
        },
        gifts: user.gifts || {
          received: 0,
          sent: 0,
        },
        loginStreak: user.loginStreak || 0,
        lastLoginAt: new Date().toISOString(),
        createdAt: user.createdAt || '',
        lastMatchId: user.lastMatchId || '',
        status: user.status || 'offline',
        deviceToken: user.deviceToken || '',
        platform: user.platform || 'unknown',
        characters: user.characters || {
          current: 'default_warrior',
          unlocked: ['default_warrior'],
          locked: [
            'shadow_rogue',
            'flame_archer',
            'desert_raider',
            'ice_mage',
            'forest_guardian'
          ],
        },
        settings: user.settings || {
          language: 'EN',
          vibration: false,
          matchingAnimation: false,
          isPrivateAccount: false,
          removeFromFantasy: true,
          removeFromLeaderboard: true,
          allowSpectators: true,
          hideGiftsReceived: true,
        },
        // Legacy fields for backward compatibility
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        avatar: user.avatar,
        isEmailVerified: user.isEmailVerified,
        preferences: user.preferences,
      },
      tokens,
      stats: userStats ? {
        level: userStats.level,
        experience: userStats.experience,
        coins: userStats.coins,
        gamesPlayed: userStats.gamesPlayed,
        gamesWon: userStats.gamesWon,
        gamesLost: userStats.gamesLost,
        winStreak: userStats.winStreak,
        coinsWon: userStats.coinsWon,
        biggestCoinWin: userStats.biggestCoinWin,
      } : {
        level: 1,
        experience: 0,
        coins: 1000,
        gamesPlayed: 0,
        gamesWon: 0,
        gamesLost: 0,
        winStreak: 0,
        coinsWon: 0,
        biggestCoinWin: 0,
      },
    };

    console.log('User logged in successfully:', user.userId);
    return success(responseData, MESSAGE_KEYS.LOGIN_SUCCESSFUL, 200, event);

  } catch (err) {
    console.error('Login error:', err);
    return internalError('FAILED_TO_LOGIN', err, null, event);
  }
};

// Export handler with rate limiting
exports.handler = withRateLimit(loginHandler);
