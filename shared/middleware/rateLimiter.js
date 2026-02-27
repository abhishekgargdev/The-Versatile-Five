/**
 * Rate Limiter Middleware
 * Provides distributed rate limiting for AWS Lambda using DynamoDB
 */

const crypto = require('crypto');
const db = require('../database/dynamodb');
const { error } = require('../utils/response');
const { RATE_LIMIT_ERRORS } = require('../constants/errorCodes');
const { TABLE_NAMES } = require('../constants/gameConfig');
const {
  RATE_LIMIT_KEY_PREFIX,
  RATE_LIMIT_HEADERS,
  getRateLimitConfig,
} = require('../constants/rateLimitConfig');

// Get table name from environment
const getRateLimitTableName = () => {
  return process.env.RATE_LIMITS_TABLE || 'cinq-backend-rate-limits-dev';
};

// In-memory cache for rate limit data (for faster checks within same Lambda execution)
const memoryCache = new Map();

/**
 * Get client identifier (IP address or user ID)
 * @param {object} event - Lambda event object
 * @returns {string} - Client identifier
 */
const getClientIdentifier = (event) => {
  // Check for API Gateway or Lambda URL
  const ip = event.headers?.['X-Forwarded-For'] ||
            event.headers?.['x-forwarded-for'] ||
            event.headers?.['Client-IP'] ||
            event.requestContext?.identity?.sourceIp ||
            'unknown';

  // Take the first IP if there are multiple (proxy chain)
  const clientIp = Array.isArray(ip) ? ip[0] : ip.split(',')[0].trim();

  // If user is authenticated, use userId for rate limiting
  const userId = event.requestContext?.authorizer?.userId ||
                 event.requestContext?.authorizer?.principalId;

  if (userId) {
    return `user:${userId}`;
  }

  return `ip:${clientIp}`;
};

/**
 * Extract endpoint from event
 * @param {object} event - Lambda event object
 * @returns {string} - Endpoint path
 */
const getEndpoint = (event) => {
  const path = event.path || event.rawPath || '';
  const method = event.httpMethod || event.method || 'GET';

  // Extract the path without the base URL
  // Format: /dev/auth/login or /auth/login
  const cleanPath = path.replace(/^\/(dev|prod|staging|stage)[/]/, '/');

  return `${cleanPath}`;
};

/**
 * Generate cache key for rate limiting
 * @param {string} identifier - Client identifier
 * @param {string} endpoint - Endpoint path
 * @param {number} windowMs - Time window in milliseconds
 * @returns {string} - Cache key
 */
const generateCacheKey = (identifier, endpoint, windowMs) => {
  const window = Math.floor(Date.now() / windowMs);
  const hash = crypto.createHash('md5').update(`${identifier}:${endpoint}:${window}`).digest('hex');
  return `${RATE_LIMIT_KEY_PREFIX}:${hash}`;
};

/**
 * Get rate limit data from DynamoDB
 * @param {string} key - Rate limit key
 * @returns {object|null} - Rate limit data
 */
const getRateLimitData = async (key) => {
  try {
    // Check memory cache first
    const cached = memoryCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached;
    }

    // Get from DynamoDB
    const result = await db.getItem(getRateLimitTableName(), { key });

    if (result) {
      const data = {
        count: result.count || 0,
        resetTime: result.resetTime || 0,
        blockedUntil: result.blockedUntil || 0,
        expiresAt: result.resetTime * 1000,
      };

      // Update memory cache
      memoryCache.set(key, data);

      return data;
    }

    return null;
  } catch (err) {
    // Don't log error if table doesn't exist (expected during local development)
    if (err.code !== 'ResourceNotFoundException' && err.code !== 'ValidationException') {
      console.error('Error getting rate limit data:', err.message);
    }
    // Fall back to memory cache only
    const cached = memoryCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached;
    }
    return null;
  }
};

/**
 * Save rate limit data to DynamoDB
 * @param {string} key - Rate limit key
 * @param {object} data - Rate limit data
 */
const saveRateLimitData = async (key, data) => {
  try {
    // Calculate TTL (reset time + 5 minutes buffer)
    const ttl = Math.ceil(data.resetTime / 1000) + 300;

    await db.putItem(getRateLimitTableName(), {
      key,
      count: data.count,
      resetTime: data.resetTime,
      blockedUntil: data.blockedUntil,
      ttl,
      updatedAt: new Date().toISOString(),
    });

    // Update memory cache
    memoryCache.set(key, {
      ...data,
      expiresAt: data.resetTime,
    });

    // Clean up old cache entries periodically
    if (memoryCache.size > 1000) {
      cleanupMemoryCache();
    }
  } catch (err) {
    // Don't log error if table doesn't exist (expected during local development)
    if (err.code !== 'ResourceNotFoundException' && err.code !== 'ValidationException') {
      console.error('Error saving rate limit data:', err.message);
    }
    // Still update memory cache for local development
    memoryCache.set(key, {
      ...data,
      expiresAt: data.resetTime,
    });
  }
};

/**
 * Clean up expired entries from memory cache
 */
const cleanupMemoryCache = () => {
  const now = Date.now();
  for (const [key, value] of memoryCache.entries()) {
    if (value.expiresAt < now) {
      memoryCache.delete(key);
    }
  }
};

/**
 * Check if client is currently blocked
 * @param {object} rateLimitData - Rate limit data
 * @returns {boolean} - Is blocked
 */
const isBlocked = (rateLimitData) => {
  if (!rateLimitData) return false;
  return rateLimitData.blockedUntil > Date.now();
};

/**
 * Calculate remaining requests
 * @param {object} rateLimitData - Rate limit data
 * @param {object} config - Rate limit configuration
 * @returns {number} - Remaining requests
 */
const calculateRemaining = (rateLimitData, config) => {
  if (!rateLimitData) return config.maxRequests - 1;
  return Math.max(0, config.maxRequests - rateLimitData.count - 1);
};

/**
 * Rate limiter middleware factory
 * @param {object} options - Rate limiter options
 * @returns {function} - Rate limiter middleware
 */
const createRateLimiter = (options = {}) => {
  return async (event, context) => {
    try {
      // Get client identifier
      const identifier = getClientIdentifier(event);

      // Get endpoint
      const endpoint = getEndpoint(event);

      // Get rate limit configuration for this endpoint
      const config = {
        ...getRateLimitConfig(endpoint),
        ...options,
      };

      // Generate keys for different time windows
      const minuteKey = generateCacheKey(identifier, endpoint, config.windowMs);
      const hourKey = generateCacheKey(identifier, endpoint, 60 * 60 * 1000);

      // Get current rate limit data
      const minuteData = await getRateLimitData(minuteKey);
      const hourData = await getRateLimitData(hourKey);

      // Check if blocked
      if (isBlocked(minuteData) || isBlocked(hourData)) {
        const blockedUntil = minuteData?.blockedUntil || hourData?.blockedUntil;
        const retryAfter = Math.ceil((blockedUntil - Date.now()) / 1000);

        return {
          ...error(
            RATE_LIMIT_ERRORS.TOO_MANY_REQUESTS.message,
            429,
            RATE_LIMIT_ERRORS.TOO_MANY_REQUESTS.code
          ),
          headers: {
            ...error(429).headers,
            [RATE_LIMIT_HEADERS.LIMIT]: config.maxRequests,
            [RATE_LIMIT_HEADERS.REMAINING]: 0,
            [RATE_LIMIT_HEADERS.RESET]: Math.ceil(blockedUntil / 1000),
            [RATE_LIMIT_HEADERS.RETRY_AFTER]: retryAfter,
          },
        };
      }

      // Calculate current counts
      const currentMinuteCount = minuteData?.count || 0;
      const currentHourCount = hourData?.count || 0;

      // Check if limits are exceeded
      const isMinuteLimitExceeded = currentMinuteCount >= config.maxRequests;
      const isHourLimitExceeded = config.maxPerHour && currentHourCount >= config.maxPerHour;

      if (isMinuteLimitExceeded || isHourLimitExceeded) {
        // Block the client
        const blockUntil = Date.now() + config.blockDuration;

        await saveRateLimitData(minuteKey, {
          count: currentMinuteCount + 1,
          resetTime: Math.ceil(Date.now() / config.windowMs) * config.windowMs,
          blockedUntil: blockUntil,
        });

        const retryAfter = Math.ceil(config.blockDuration / 1000);

        return {
          ...error(
            RATE_LIMIT_ERRORS.TOO_MANY_REQUESTS.message,
            429,
            RATE_LIMIT_ERRORS.TOO_MANY_REQUESTS.code
          ),
          headers: {
            ...error(429).headers,
            [RATE_LIMIT_HEADERS.LIMIT]: config.maxRequests,
            [RATE_LIMIT_HEADERS.REMAINING]: 0,
            [RATE_LIMIT_HEADERS.RESET]: Math.ceil(blockUntil / 1000),
            [RATE_LIMIT_HEADERS.RETRY_AFTER]: retryAfter,
          },
        };
      }

      // Increment rate limit counters
      const now = Date.now();
      const nextResetTime = Math.ceil(now / config.windowMs) * config.windowMs;
      const hourResetTime = Math.ceil(now / (60 * 60 * 1000)) * (60 * 60 * 1000);

      await Promise.all([
        saveRateLimitData(minuteKey, {
          count: currentMinuteCount + 1,
          resetTime: nextResetTime,
          blockedUntil: minuteData?.blockedUntil || 0,
        }),
        config.maxPerHour ? saveRateLimitData(hourKey, {
          count: currentHourCount + 1,
          resetTime: hourResetTime,
          blockedUntil: hourData?.blockedUntil || 0,
        }) : Promise.resolve(),
      ]);

      // Calculate remaining requests
      const remainingMinute = calculateRemaining(minuteData, config);
      const remainingHour = config.maxPerHour
        ? Math.max(0, config.maxPerHour - currentHourCount - 1)
        : config.maxRequests;

      // Return rate limit info in headers (for successful requests)
      const rateLimitInfo = {
        headers: {
          [RATE_LIMIT_HEADERS.LIMIT]: config.maxRequests,
          [RATE_LIMIT_HEADERS.REMAINING]: Math.min(remainingMinute, remainingHour),
          [RATE_LIMIT_HEADERS.RESET]: Math.ceil(nextResetTime / 1000),
        },
      };

      // Attach rate limit info to the event for the handler to use
      event.rateLimit = {
        ...rateLimitInfo,
        identifier,
        endpoint,
        config,
      };

      // Continue to the next middleware/handler
      return null;

    } catch (err) {
      console.error('Rate limiter error:', err);
      // On error, allow the request (fail-open) but log the error
      return null;
    }
  };
};

/**
 * Apply rate limiting to a handler
 * @param {function} handler - Lambda handler function
 * @param {object} options - Rate limiter options
 * @returns {function} - Wrapped handler with rate limiting
 */
const withRateLimit = (handler, options = {}) => {
  const rateLimiter = createRateLimiter(options);

  return async (event, context) => {
    // Run rate limiter first
    const rateLimitResult = await rateLimiter(event, context);

    // If rate limit exceeded, return the error response
    if (rateLimitResult) {
      return rateLimitResult;
    }

    // Add rate limit headers to the response
    const response = await handler(event, context);

    // Add rate limit headers to successful responses
    if (response && response.headers && event.rateLimit) {
      response.headers = {
        ...response.headers,
        ...event.rateLimit.headers,
      };
    }

    return response;
  };
};

/**
 * Quick rate limiter for simple in-memory rate limiting
 * (Alternative to DynamoDB-based for simpler use cases)
 */
const quickRateLimit = (() => {
  const requests = new Map();

  return (identifier, maxRequests = 100, windowMs = 60000) => {
    const now = Date.now();
    const window = Math.floor(now / windowMs);
    const key = `${identifier}:${window}`;

    const current = requests.get(key) || { count: 0, window };

    // Clean up old entries
    if (requests.size > 10000) {
      for (const [k, v] of requests.entries()) {
        if (v.window < window - 1) {
          requests.delete(k);
        }
      }
    }

    // Check if limit exceeded
    if (current.count >= maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetTime: (window + 1) * windowMs,
        retryAfter: Math.ceil(windowMs / 1000),
      };
    }

    // Increment counter
    requests.set(key, { count: current.count + 1, window });

    return {
      allowed: true,
      remaining: maxRequests - current.count - 1,
      resetTime: (window + 1) * windowMs,
      retryAfter: null,
    };
  };
})();

module.exports = {
  createRateLimiter,
  withRateLimit,
  quickRateLimit,
  getClientIdentifier,
  getEndpoint,
  RATE_LIMIT_HEADERS,
  RATE_LIMIT_ERRORS,
};

