const { v4: uuidv4 } = require('uuid');
const db = require('../../shared/database/dynamodb');
const { validateSchema } = require('../../shared/utils/validation');
const { hashPassword, generateTokenPair } = require('../../shared/utils/auth');
const { success, error, validationError, internalError } = require('../../shared/utils/response');
const { registrationSchema } = require('../../shared/database/schemas');
const { USER_ERRORS, AUTH_ERRORS } = require('../../shared/constants/errorCodes');
const { TABLE_NAMES } = require('../../shared/constants/gameConfig');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');

/**
 * Register a new user
 * @param {object} event - Lambda event object
 * @param {object} context - Lambda context object
 * @returns {object} - Lambda response object
 */
const registerHandler = async (event, context) => {
  try {
    console.log('Registration request received:', JSON.stringify(event, null, 2));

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
    const validation = validateSchema(requestBody, registrationSchema);
    if (!validation.isValid) {
      return validationError(MESSAGE_KEYS.VALIDATION_FAILED, validation.errors, event);
    }

    const { email, username, password, firstName, lastName } = validation.data;

    // Check if email already exists
    const existingUserByEmail = await db.queryItems(
      TABLE_NAMES.USERS,
      'email = :email',
      { ':email': email.toLowerCase() },
      'EmailIndex'
    );

    if (existingUserByEmail.length > 0) {
      return error(
        MESSAGE_KEYS.EMAIL_ALREADY_EXISTS,
        USER_ERRORS.EMAIL_ALREADY_EXISTS.statusCode,
        USER_ERRORS.EMAIL_ALREADY_EXISTS.code,
        null,
        event
      );
    }

    // Check if username already exists (using UsernameIndex GSI)
    const existingUserByUsername = await db.queryItems(
      TABLE_NAMES.USERS,
      'username = :username',
      { ':username': username },
      'UsernameIndex'
    );

    if (existingUserByUsername.length > 0) {
      return error(
        MESSAGE_KEYS.USERNAME_ALREADY_EXISTS,
        USER_ERRORS.USERNAME_ALREADY_EXISTS.statusCode,
        USER_ERRORS.USERNAME_ALREADY_EXISTS.code,
        null,
        event
      );
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create user object (profile only - no game stats)
    const userId = uuidv4();
    const now = new Date().toISOString();
    const userData = {
      userId,
      email: email.toLowerCase(),
      provider: 'email',
      displayName: firstName || username,
      gender: 1, // Default to male
      avatarUrl: `https://randomuser.me/api/portraits/men/${Math.floor(Math.random() * 99) + 1}.jpg`,
      region: 'US',
      language: 'EN',
      fives: 0.0,
      isVIP: false,
      vipSince: '',
      badges: [],
      customizations: {
        avatarFrame: 'default_frame',
        cardBack: 'classic_card',
        tableBackground: 'standard_table',
      },
      gifts: {
        received: 0,
        sent: 0,
      },
      loginStreak: 0,
      lastLoginAt: now,
      createdAt: now,
      lastMatchId: '',
      status: 'offline',
      deviceToken: '',
      platform: 'unknown',
      characters: {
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
      settings: {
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
      username,
      passwordHash,
      firstName: firstName || '',
      lastName: lastName || '',
      avatar: null,
      isEmailVerified: false,
      isActive: true,
      socialLogins: {},
      preferences: {
        soundEnabled: true,
        notifications: true,
        language: 'en',
      },
    };

    // Save user to database
    await db.putItem(TABLE_NAMES.USERS, userData);

    // Initialize user stats (single source of truth for game data)
    const userStats = {
      userId,
      gamesPlayed: 0,
      gamesWon: 0,
      gamesLost: 0,
      totalScore: 0,
      bestScore: 0,
      winStreak: 0,
      longestWinStreak: 0,
      averageGameTime: 0,
      totalPlayTime: 0,
      // Coin-related stats
      coins: 1000, // Starting coins - single source of truth
      coinsWon: 0,
      biggestCoinWin: 0,
      achievements: [],
      level: 1,
      experience: 0,
      createdAt: now,
      updatedAt: now,
    };

    await db.putItem(TABLE_NAMES.USER_STATS, userStats);

    // Initialize daily rewards
    const dailyRewards = {
      userId,
      lastClaimedDate: null,
      currentStreak: 0,
      totalRewardsClaimed: 0,
    };

    await db.putItem(TABLE_NAMES.DAILY_REWARDS, dailyRewards);

    // Generate tokens
    const tokens = generateTokenPair({
      userId,
      email: userData.email,
      username: userData.username,
    });

    // Prepare response data (exclude sensitive information)
    // Note: coins, level, xp, matchStats come from User Stats table
    const responseData = {
      user: {
        userId,
        email: userData.email,
        provider: userData.provider,
        displayName: userData.displayName,
        gender: userData.gender,
        avatarUrl: userData.avatarUrl,
        region: userData.region,
        language: userData.language,
        fives: userData.fives,
        isVIP: userData.isVIP,
        vipSince: userData.vipSince,
        badges: userData.badges,
        customizations: userData.customizations,
        gifts: userData.gifts,
        loginStreak: userData.loginStreak,
        lastLoginAt: userData.lastLoginAt,
        createdAt: userData.createdAt,
        lastMatchId: userData.lastMatchId,
        status: userData.status,
        deviceToken: userData.deviceToken,
        platform: userData.platform,
        characters: userData.characters,
        settings: userData.settings,
        // Legacy fields
        username: userData.username,
        firstName: userData.firstName,
        lastName: userData.lastName,
        avatar: userData.avatar,
        isEmailVerified: userData.isEmailVerified,
        preferences: userData.preferences,
      },
      tokens,
      stats: {
        level: userStats.level,
        experience: userStats.experience,
        coins: userStats.coins,
        gamesPlayed: userStats.gamesPlayed,
        gamesWon: userStats.gamesWon,
        gamesLost: userStats.gamesLost,
        winStreak: userStats.winStreak,
        coinsWon: userStats.coinsWon,
        biggestCoinWin: userStats.biggestCoinWin,
      },
    };

    console.log('User registered successfully:', userId);
    return success(responseData, MESSAGE_KEYS.REGISTER_SUCCESSFUL, 201, event);

  } catch (err) {
    console.error('Registration error:', err);
    return internalError('FAILED_TO_REGISTER', err, null, event);
  }
};

// Export handler with rate limiting
exports.handler = withRateLimit(registerHandler);
