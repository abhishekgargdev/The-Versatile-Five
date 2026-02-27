const db = require('../../shared/database/dynamodb');
const { authenticateRequest, checkUserStatus } = require('../../shared/utils/auth');
const { success, unauthorized, notFound, forbidden, internalError } = require('../../shared/utils/response');
const { USER_ERRORS } = require('../../shared/constants/errorCodes');
const { TABLE_NAMES } = require('../../shared/constants/gameConfig');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');

/**
 * Get user profile
 * @param {object} event - Lambda event object
 * @param {object} context - Lambda context object
 * @returns {object} - Lambda response object
 */
const getProfileHandler = async (event, context) => {
  try {
    console.log('Get profile request received:', JSON.stringify(event, null, 2));

    // Authenticate request (supports JWT or session ticket)
    const auth = await authenticateRequest(event);
    if (!auth.isAuthenticated) {
      return unauthorized(auth.error, event);
    }

    const { userId } = auth.user;

    // Get user from database
    const user = await db.getItem(TABLE_NAMES.USERS, { userId });

    if (!user) {
      return notFound(MESSAGE_KEYS.USER_NOT_FOUND, event);
    }

    // Check if user account is active (not deleted)
    const statusCheck = checkUserStatus(user);
    if (!statusCheck.isActive) {
      if (statusCheck.errorCode === 'ACCOUNT_DELETED') {
        return forbidden(MESSAGE_KEYS.ACCOUNT_DELETED, event);
      }
      return notFound(MESSAGE_KEYS.USER_NOT_FOUND, event);
    }

    // Get user stats
    const userStats = await db.getItem(TABLE_NAMES.USER_STATS, { userId });

    // Get daily rewards info
    const dailyRewards = await db.getItem(TABLE_NAMES.DAILY_REWARDS, { userId });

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
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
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
        lastActivityAt: user.lastActivityAt,
        updatedAt: user.updatedAt,
      },
      stats: userStats ? {
        gamesPlayed: userStats.gamesPlayed,
        gamesWon: userStats.gamesWon,
        gamesLost: userStats.gamesLost,
        totalScore: userStats.totalScore,
        bestScore: userStats.bestScore,
        winStreak: userStats.winStreak,
        longestWinStreak: userStats.longestWinStreak,
        averageGameTime: userStats.averageGameTime,
        totalPlayTime: userStats.totalPlayTime,
        achievements: userStats.achievements,
        level: userStats.level,
        experience: userStats.experience,
        coins: userStats.coins,
        coinsWon: userStats.coinsWon,
        biggestCoinWin: userStats.biggestCoinWin,
      } : {
        gamesPlayed: 0,
        gamesWon: 0,
        gamesLost: 0,
        totalScore: 0,
        bestScore: 0,
        winStreak: 0,
        longestWinStreak: 0,
        averageGameTime: 0,
        totalPlayTime: 0,
        achievements: [],
        level: 1,
        experience: 0,
        coins: 1000,
        coinsWon: 0,
        biggestCoinWin: 0,
      },
      dailyRewards: dailyRewards ? {
        lastClaimedDate: dailyRewards.lastClaimedDate,
        currentStreak: dailyRewards.currentStreak,
        totalRewardsClaimed: dailyRewards.totalRewardsClaimed,
        canClaim: !dailyRewards.lastClaimedDate || 
                  new Date().toDateString() !== new Date(dailyRewards.lastClaimedDate).toDateString(),
      } : null,
    };

    console.log('Profile retrieved successfully for user:', userId);
    return success(responseData, MESSAGE_KEYS.PROFILE_RETRIEVED, 200, event);

  } catch (err) {
    console.error('Get profile error:', err);
    return internalError('FAILED_TO_GET_PROFILE', err, null, event);
  }
};

// Export handler with rate limiting
exports.handler = withRateLimit(getProfileHandler);
