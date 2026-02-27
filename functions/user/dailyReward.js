const db = require('../../shared/database/dynamodb');
const { authenticateRequest, checkUserStatus } = require('../../shared/utils/auth');
const { success, unauthorized, forbidden, error, internalError } = require('../../shared/utils/response');
const { USER_ERRORS } = require('../../shared/constants/errorCodes');
const { TABLE_NAMES, DAILY_REWARDS } = require('../../shared/constants/gameConfig');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');

/**
 * Calculate daily reward amount based on streak
 * @param {number} streak - Current streak
 * @returns {number} - Reward amount
 */
const calculateRewardAmount = (streak) => {
  const dayKey = ((streak - 1) % 7) + 1; // Cycle through 1-7
  const baseReward = DAILY_REWARDS.REWARDS_BY_DAY[dayKey] || DAILY_REWARDS.BASE_REWARD;
  
  // Apply streak multiplier for longer streaks
  const streakWeeks = Math.floor(streak / 7);
  const multiplier = Math.pow(DAILY_REWARDS.STREAK_MULTIPLIER, streakWeeks);
  
  return Math.min(Math.floor(baseReward * multiplier), DAILY_REWARDS.MAX_STREAK_BONUS);
};

/**
 * Check if dates are on consecutive days
 * @param {string} date1 - First date (ISO string)
 * @param {string} date2 - Second date (ISO string)
 * @returns {boolean} - True if dates are consecutive
 */
const areConsecutiveDays = (date1, date2) => {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  
  // Set both dates to midnight for comparison
  d1.setHours(0, 0, 0, 0);
  d2.setHours(0, 0, 0, 0);
  
  const diffTime = Math.abs(d2.getTime() - d1.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return diffDays === 1;
};

/**
 * Claim daily reward
 * @param {object} event - Lambda event object
 * @param {object} context - Lambda context object
 * @returns {object} - Lambda response object
 */
const dailyRewardHandler = async (event, context) => {
  try {
    console.log('Daily reward request received:', JSON.stringify(event, null, 2));

    // Authenticate request (supports JWT or session ticket)
    const auth = await authenticateRequest(event);
    if (!auth.isAuthenticated) {
      return unauthorized(auth.error, event);
    }

    const { userId } = auth.user;

    // Get user from database to check status
    const user = await db.getItem(TABLE_NAMES.USERS, { userId });

    if (!user) {
      return error(MESSAGE_KEYS.USER_NOT_FOUND, 404, null, null, event);
    }

    // Check if user account is active (not deleted)
    const statusCheck = checkUserStatus(user);
    if (!statusCheck.isActive) {
      if (statusCheck.errorCode === 'ACCOUNT_DELETED') {
        return forbidden(MESSAGE_KEYS.ACCOUNT_DELETED, event);
      }
      return error(MESSAGE_KEYS.USER_NOT_FOUND, USER_ERRORS.USER_NOT_FOUND.statusCode, USER_ERRORS.USER_NOT_FOUND.code, null, event);
    }

    const today = new Date().toISOString();
    const todayDateString = new Date().toDateString();

    // Get current daily rewards data
    let dailyRewards = await db.getItem(TABLE_NAMES.DAILY_REWARDS, { userId });

    if (!dailyRewards) {
      // Initialize daily rewards for new user
      dailyRewards = {
        userId,
        lastClaimedDate: null,
        currentStreak: 0,
        totalRewardsClaimed: 0,
      };
    }

    // Check if reward was already claimed today
    if (dailyRewards.lastClaimedDate) {
      const lastClaimedDateString = new Date(dailyRewards.lastClaimedDate).toDateString();
      if (lastClaimedDateString === todayDateString) {
        return error(
          MESSAGE_KEYS.DAILY_REWARD_ALREADY_CLAIMED,
          USER_ERRORS.DAILY_REWARD_ALREADY_CLAIMED.statusCode,
          USER_ERRORS.DAILY_REWARD_ALREADY_CLAIMED.code,
          null,
          event
        );
      }
    }

    // Calculate new streak
    let newStreak = 1;
    if (dailyRewards.lastClaimedDate) {
      if (areConsecutiveDays(dailyRewards.lastClaimedDate, today)) {
        newStreak = dailyRewards.currentStreak + 1;
      } else {
        newStreak = 1; // Reset streak if not consecutive
      }
    }

    // Calculate reward amount
    const rewardAmount = calculateRewardAmount(newStreak);

    // Get current user stats to update coins
    const userStats = await db.getItem(TABLE_NAMES.USER_STATS, { userId });
    
    if (!userStats) {
      return error(MESSAGE_KEYS.USER_STATS_NOT_FOUND, USER_ERRORS.USER_STATS_NOT_FOUND.statusCode, USER_ERRORS.USER_STATS_NOT_FOUND.code, null, event);
    }

    const newCoins = userStats.coins + rewardAmount;

    // Update user stats with new coins using transaction
    try {
      await db.transactWrite([
        {
          Update: {
            TableName: TABLE_NAMES.USER_STATS,
            Key: { userId },
            UpdateExpression: 'SET coins = :coins, #updatedAt = :updatedAt',
            ExpressionAttributeValues: {
              ':coins': newCoins,
              ':updatedAt': today,
            },
            ExpressionAttributeNames: {
              '#updatedAt': 'updatedAt',
            },
          },
        },
        {
          Put: {
            TableName: TABLE_NAMES.DAILY_REWARDS,
            Item: {
              userId,
              lastClaimedDate: today,
              currentStreak: newStreak,
              totalRewardsClaimed: dailyRewards.totalRewardsClaimed + rewardAmount,
              createdAt: dailyRewards.createdAt || today,
              updatedAt: today,
            },
          },
        },
      ]);
    } catch (transactionError) {
      console.error('Transaction failed:', transactionError);
      return internalError('FAILED_TO_CLAIM_DAILY_REWARD', transactionError);
    }

    // Calculate next reward info
    const nextRewardAmount = calculateRewardAmount(newStreak + 1);
    const nextRewardDay = ((newStreak % 7) + 1);

    // Prepare response data
    const responseData = {
      reward: {
        amount: rewardAmount,
        newStreak,
        totalCoins: newCoins,
        nextRewardAmount,
        nextRewardDay,
        isSpecialReward: newStreak % 7 === 0, // Every 7th day is special
      },
      streak: {
        current: newStreak,
        isNewRecord: newStreak > (dailyRewards.longestStreak || 0),
        daysUntilNextBonus: 7 - (newStreak % 7),
      },
      totals: {
        totalRewardsClaimed: dailyRewards.totalRewardsClaimed + rewardAmount,
        totalCoins: newCoins,
      },
      nextClaim: {
        availableAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        hours: 24,
      },
    };

    console.log(`Daily reward claimed successfully for user: ${userId}, amount: ${rewardAmount}, streak: ${newStreak}`);
    return success(responseData, MESSAGE_KEYS.DAILY_REWARD_CLAIMED, 200, event);

  } catch (err) {
    console.error('Daily reward error:', err);
    return internalError('FAILED_TO_CLAIM_DAILY_REWARD', err, null, event);
  }
};

// Export handler with rate limiting
exports.handler = withRateLimit(dailyRewardHandler);

