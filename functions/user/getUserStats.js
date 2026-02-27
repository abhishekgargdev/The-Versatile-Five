const db = require('../../shared/database/dynamodb');
const { authenticateRequest, checkUserStatus } = require('../../shared/utils/auth');
const { success, unauthorized, notFound, forbidden, internalError } = require('../../shared/utils/response');
const { USER_ERRORS } = require('../../shared/constants/errorCodes');
const { TABLE_NAMES, LEVEL_CONFIG } = require('../../shared/constants/gameConfig');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');

/**
 * Calculate experience needed for next level
 * @param {number} currentLevel - Current user level
 * @returns {number} - Experience needed for next level
 */
const calculateExpForNextLevel = (currentLevel) => {
  return Math.floor(LEVEL_CONFIG.BASE_EXP * Math.pow(LEVEL_CONFIG.EXP_MULTIPLIER, currentLevel - 1));
};

/**
 * Calculate level from experience
 * @param {number} experience - Current experience
 * @returns {number} - Calculated level
 */
const calculateLevelFromExp = (experience) => {
  let level = 1;
  let totalExpRequired = 0;
  
  while (level <= LEVEL_CONFIG.MAX_LEVEL) {
    const expForCurrentLevel = calculateExpForNextLevel(level);
    if (totalExpRequired + expForCurrentLevel > experience) {
      break;
    }
    totalExpRequired += expForCurrentLevel;
    level++;
  }
  
  return Math.min(level, LEVEL_CONFIG.MAX_LEVEL);
};

/**
 * Get user statistics
 * @param {object} event - Lambda event object
 * @param {object} context - Lambda context object
 * @returns {object} - Lambda response object
 */
const getUserStatsHandler = async (event, context) => {
  try {
    console.log('Get user stats request received:', JSON.stringify(event, null, 2));

    // Authenticate request
    const auth = await authenticateRequest(event);
    if (!auth.isAuthenticated) {
      return unauthorized(auth.error, event);
    }

    const { userId } = auth.user;

    // Get user from database to check status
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

    // Get user stats from database
    const userStats = await db.getItem(TABLE_NAMES.USER_STATS, { userId });

    if (!userStats) {
      return notFound(MESSAGE_KEYS.USER_STATS_NOT_FOUND, event);
    }

    // Calculate additional stats
    const winRate = userStats.gamesPlayed > 0 
      ? Math.round((userStats.gamesWon / userStats.gamesPlayed) * 100) 
      : 0;

    const lossRate = userStats.gamesPlayed > 0 
      ? Math.round(((userStats.gamesPlayed - userStats.gamesWon) / userStats.gamesPlayed) * 100) 
      : 0;

    const currentLevel = calculateLevelFromExp(userStats.experience);
    const expForNextLevel = calculateExpForNextLevel(currentLevel + 1);
    const expForCurrentLevel = calculateExpForNextLevel(currentLevel);
    const expProgress = userStats.experience - (currentLevel === 1 ? 0 : 
      Array.from({length: currentLevel - 1}, (_, i) => calculateExpForNextLevel(i + 1))
        .reduce((sum, exp) => sum + exp, 0));

    // Get recent games (optional - for extended stats)
    // This could be implemented with a GSI on the games table
    
    // Prepare detailed response data
    // Note: All game stats come from User Stats table
    const responseData = {
      userId: userStats.userId,
      basicStats: {
        gamesPlayed: userStats.gamesPlayed,
        gamesWon: userStats.gamesWon,
        gamesLost: userStats.gamesLost || 0, // Use actual value from User Stats
        winRate,
        lossRate,
        totalScore: userStats.totalScore,
        bestScore: userStats.bestScore,
        averageScore: userStats.gamesPlayed > 0 
          ? Math.round(userStats.totalScore / userStats.gamesPlayed) 
          : 0,
      },
      streakStats: {
        currentWinStreak: userStats.winStreak,
        longestWinStreak: userStats.longestWinStreak,
      },
      timeStats: {
        totalPlayTime: userStats.totalPlayTime,
        averageGameTime: userStats.averageGameTime,
        totalPlayTimeFormatted: formatPlayTime(userStats.totalPlayTime),
        averageGameTimeFormatted: formatPlayTime(userStats.averageGameTime),
      },
      levelStats: {
        currentLevel,
        experience: userStats.experience,
        expForNextLevel,
        expProgress,
        expProgressPercentage: expForNextLevel > 0 
          ? Math.round((expProgress / expForNextLevel) * 100) 
          : 100,
        coins: userStats.coins || 1000, // Default to 1000 if not set
      },
      coinStats: {
        coins: userStats.coins || 1000,
        coinsWon: userStats.coinsWon || 0,
        biggestCoinWin: userStats.biggestCoinWin || 0,
      },
      achievements: userStats.achievements || [],
      createdAt: userStats.createdAt,
      updatedAt: userStats.updatedAt,
    };

    console.log('User stats retrieved successfully for user:', userId);
    return success(responseData, MESSAGE_KEYS.STATS_RETRIEVED, 200, event);

  } catch (err) {
    console.error('Get user stats error:', err);
    return internalError('FAILED_TO_GET_USER_STATS', err, null, event);
  }
};

/**
 * Format play time in a human-readable format
 * @param {number} timeInSeconds - Time in seconds
 * @returns {string} - Formatted time string
 */
const formatPlayTime = (timeInSeconds) => {
  if (!timeInSeconds || timeInSeconds === 0) {
    return '0 minutes';
  }

  const hours = Math.floor(timeInSeconds / 3600);
  const minutes = Math.floor((timeInSeconds % 3600) / 60);
  const seconds = timeInSeconds % 60;

  const parts = [];
  if (hours > 0) {
    parts.push(`${hours} hour${hours > 1 ? 's' : ''}`);
  }
  if (minutes > 0) {
    parts.push(`${minutes} minute${minutes > 1 ? 's' : ''}`);
  }
  if (seconds > 0 && hours === 0) {
    parts.push(`${seconds} second${seconds > 1 ? 's' : ''}`);
  }

  return parts.join(', ') || '0 minutes';
}; 

// Export handler with rate limiting
exports.handler = withRateLimit(getUserStatsHandler);

