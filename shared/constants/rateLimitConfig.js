/**
 * Rate Limit Configuration
 * Defines rate limit settings for different endpoint categories
 */

const RATE_LIMITS = {
  // Auth endpoints - stricter limits to prevent brute force attacks
  AUTH: {
    login: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 5, // 5 requests per minute
      maxPerHour: 10, // 10 requests per hour
      blockDuration: 5 * 60 * 1000, // Block for 5 minutes after limit exceeded
    },
    register: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 3, // 3 requests per minute
      maxPerHour: 5, // 5 requests per hour
      blockDuration: 15 * 60 * 1000, // Block for 15 minutes after limit exceeded
    },
    socialLogin: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 5, // 5 requests per minute
      maxPerHour: 10, // 10 requests per hour
      blockDuration: 5 * 60 * 1000,
    },
    refreshToken: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 10, // 10 requests per minute
      maxPerHour: 50, // 50 requests per hour
      blockDuration: 2 * 60 * 1000,
    },
    changePassword: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 5, // 5 requests per minute
      maxPerHour: 10, // 10 requests per hour
      blockDuration: 5 * 60 * 1000, // Block for 5 minutes after limit exceeded
    },
    guestRegister: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 3, // 3 requests per minute
      maxPerHour: 5, // 5 requests per hour
      blockDuration: 15 * 60 * 1000, // Block for 15 minutes after limit exceeded
    },
  },

  // Game endpoints - moderate limits
  GAME: {
    createGame: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 5, // 5 requests per minute
      maxPerHour: 20, // 20 requests per hour
      blockDuration: 2 * 60 * 1000,
    },
    joinGame: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 10, // 10 requests per minute
      maxPerHour: 50, // 50 requests per hour
      blockDuration: 2 * 60 * 1000,
    },
    gameAction: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 30, // 30 requests per minute
      maxPerHour: 200, // 200 requests per hour
      blockDuration: 60 * 1000, // Block for 1 minute after limit exceeded
    },
  },

  // User endpoints - more relaxed limits
  USER: {
    getProfile: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 30, // 30 requests per minute
      maxPerHour: 200, // 200 requests per hour
      blockDuration: 60 * 1000,
    },
    updateProfile: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 10, // 10 requests per minute
      maxPerHour: 50, // 50 requests per hour
      blockDuration: 2 * 60 * 1000,
    },
    updateExtendedProfile: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 10, // 10 requests per minute
      maxPerHour: 50, // 50 requests per hour
      blockDuration: 2 * 60 * 1000,
    },
    getUserStats: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 30, // 30 requests per minute
      maxPerHour: 200, // 200 requests per hour
      blockDuration: 60 * 1000,
    },
    dailyReward: {
      windowMs: 24 * 60 * 60 * 1000, // 24 hours
      maxRequests: 1, // 1 request per day
      maxPerDay: 1, // 1 request per day
      blockDuration: 0, // No blocking, just limit
    },
    deleteAccount: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 3, // 3 requests per minute
      maxPerHour: 5, // 5 requests per hour
      blockDuration: 15 * 60 * 1000, // Block for 15 minutes after limit exceeded
    },
  },

  // Default limits for endpoints not specified above
  DEFAULT: {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 100, // 100 requests per minute
    maxPerHour: 500, // 500 requests per hour
    blockDuration: 60 * 1000,
  },
};

// Rate limit key prefix for DynamoDB
const RATE_LIMIT_KEY_PREFIX = 'rate_limit';

// Rate limit table configuration
const RATE_LIMIT_TABLE = {
  tableName: process.env.RATE_LIMITS_TABLE || 'cinq-backend-rate-limits-dev',
  ttlAttribute: 'ttl',
  partitionKey: 'key',
};

// Rate limit headers configuration
const RATE_LIMIT_HEADERS = {
  LIMIT: 'X-RateLimit-Limit',
  REMAINING: 'X-RateLimit-Remaining',
  RESET: 'X-RateLimit-Reset',
  RETRY_AFTER: 'Retry-After',
};

// Endpoint to rate limit config mapping
const ENDPOINT_RATE_LIMITS = {
  // Auth endpoints
  'auth/login': RATE_LIMITS.AUTH.login,
  'auth/register': RATE_LIMITS.AUTH.register,
  'auth/guest-register': RATE_LIMITS.AUTH.guestRegister,
  'auth/social': RATE_LIMITS.AUTH.socialLogin,
  'auth/refresh': RATE_LIMITS.AUTH.refreshToken,
  'auth/change-password': RATE_LIMITS.AUTH.changePassword,

  // Game endpoints
  'game/create': RATE_LIMITS.GAME.createGame,
  'game/join': RATE_LIMITS.GAME.joinGame,
  'game/action': RATE_LIMITS.GAME.gameAction,

  // User endpoints
  'user/profile': RATE_LIMITS.USER.getProfile,
  'user/profile/update': RATE_LIMITS.USER.updateProfile,
  'user/extended-profile': RATE_LIMITS.USER.updateExtendedProfile,
  'user/stats': RATE_LIMITS.USER.getUserStats,
  'user/daily-reward': RATE_LIMITS.USER.dailyReward,
  'user/account': RATE_LIMITS.USER.deleteAccount,
};

/**
 * Get rate limit configuration for an endpoint
 * @param {string} endpoint - API endpoint path
 * @returns {object} - Rate limit configuration
 */
const getRateLimitConfig = (endpoint) => {
  // Check for exact match first
  if (ENDPOINT_RATE_LIMITS[endpoint]) {
    return ENDPOINT_RATE_LIMITS[endpoint];
  }

  // Check for partial matches (e.g., user/profile PUT)
  for (const [key, config] of Object.entries(ENDPOINT_RATE_LIMITS)) {
    if (endpoint.includes(key)) {
      return config;
    }
  }

  // Return default configuration
  return RATE_LIMITS.DEFAULT;
};

module.exports = {
  RATE_LIMITS,
  RATE_LIMIT_KEY_PREFIX,
  RATE_LIMIT_TABLE,
  RATE_LIMIT_HEADERS,
  ENDPOINT_RATE_LIMITS,
  getRateLimitConfig,
};

