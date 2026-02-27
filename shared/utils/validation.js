const Joi = require('joi');

/**
 * Validation Utility
 * Provides common validation functions and helpers
 */

/**
 * Validate request body against a Joi schema
 * @param {object} data - Data to validate
 * @param {object} schema - Joi schema
 * @returns {object} - Validation result
 */
const validateSchema = (data, schema) => {
  const { error, value } = schema.validate(data, {
    abortEarly: false,
    allowUnknown: false,
    stripUnknown: true,
  });

  if (error) {
    const validationErrors = error.details.map(detail => ({
      field: detail.path.join('.'),
      message: detail.message,
      value: detail.context.value,
    }));

    return {
      isValid: false,
      errors: validationErrors,
      data: null,
    };
  }

  return {
    isValid: true,
    errors: [],
    data: value,
  };
};

/**
 * Validate email format
 * @param {string} email - Email to validate
 * @returns {boolean} - Is valid email
 */
const isValidEmail = (email) => {
  const emailSchema = Joi.string().email();
  const { error } = emailSchema.validate(email);
  return !error;
};

/**
 * Validate password strength
 * @param {string} password - Password to validate
 * @returns {object} - Validation result with strength details
 */
const validatePasswordStrength = (password) => {
  const result = {
    isValid: false,
    score: 0,
    feedback: [],
  };

  if (!password || typeof password !== 'string') {
    result.feedback.push('Password is required');
    return result;
  }

  // Length check
  if (password.length < 6) {
    result.feedback.push('Password must be at least 6 characters long');
  } else if (password.length >= 8) {
    result.score += 1;
  }

  // Uppercase check
  if (/[A-Z]/.test(password)) {
    result.score += 1;
  } else {
    result.feedback.push('Password should contain at least one uppercase letter');
  }

  // Lowercase check
  if (/[a-z]/.test(password)) {
    result.score += 1;
  } else {
    result.feedback.push('Password should contain at least one lowercase letter');
  }

  // Number check
  if (/\d/.test(password)) {
    result.score += 1;
  } else {
    result.feedback.push('Password should contain at least one number');
  }

  // Special character check
  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    result.score += 1;
  } else {
    result.feedback.push('Password should contain at least one special character');
  }

  // Common patterns check
  if (/(.)\1{2,}/.test(password)) {
    result.feedback.push('Password should not contain repeated characters');
    result.score -= 1;
  }

  if (/123|abc|qwe/i.test(password)) {
    result.feedback.push('Password should not contain common sequences');
    result.score -= 1;
  }

  result.isValid = password.length >= 6 && result.feedback.length === 0;
  return result;
};

/**
 * Validate username
 * @param {string} username - Username to validate
 * @returns {object} - Validation result
 */
const validateUsername = (username) => {
  const result = {
    isValid: false,
    errors: [],
  };

  if (!username || typeof username !== 'string') {
    result.errors.push('Username is required');
    return result;
  }

  if (username.length < 3) {
    result.errors.push('Username must be at least 3 characters long');
  }

  if (username.length > 20) {
    result.errors.push('Username must be no more than 20 characters long');
  }

  if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
    result.errors.push('Username can only contain letters, numbers, underscores, and hyphens');
  }

  if (/^[_-]|[_-]$/.test(username)) {
    result.errors.push('Username cannot start or end with underscore or hyphen');
  }

  result.isValid = result.errors.length === 0;
  return result;
};

/**
 * Validate game ID format
 * @param {string} gameId - Game ID to validate
 * @returns {boolean} - Is valid game ID
 */
const isValidGameId = (gameId) => {
  return typeof gameId === 'string' && gameId.length > 0 && /^[a-zA-Z0-9-_]+$/.test(gameId);
};

/**
 * Validate UUID format
 * @param {string} uuid - UUID to validate
 * @returns {boolean} - Is valid UUID
 */
const isValidUUID = (uuid) => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return typeof uuid === 'string' && uuidRegex.test(uuid);
};

/**
 * Sanitize input string
 * @param {string} input - Input to sanitize
 * @param {number} maxLength - Maximum length (default: 1000)
 * @returns {string} - Sanitized input
 */
const sanitizeInput = (input, maxLength = 1000) => {
  if (typeof input !== 'string') {
    return '';
  }

  return input
    .trim()
    .slice(0, maxLength)
    .replace(/[<>]/g, '') // Remove potential HTML tags
    .replace(/javascript:/gi, '') // Remove potential JavaScript
    .replace(/on\w+=/gi, ''); // Remove event handlers
};

/**
 * Validate card object
 * @param {object} card - Card to validate
 * @returns {boolean} - Is valid card
 */
const isValidCard = (card) => {
  if (!card || typeof card !== 'object') {
    return false;
  }

  const validSuits = ['hearts', 'diamonds', 'clubs', 'spades'];
  const validValues = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  return validSuits.includes(card.suit) && validValues.includes(card.value);
};

/**
 * Validate array of cards
 * @param {array} cards - Array of cards to validate
 * @returns {boolean} - Are all cards valid
 */
const isValidCardArray = (cards) => {
  if (!Array.isArray(cards)) {
    return false;
  }

  return cards.every(card => isValidCard(card));
};

/**
 * Rate limit validation
 * @param {string} identifier - Unique identifier (IP, userId, etc.)
 * @param {number} limit - Request limit
 * @param {number} windowMs - Time window in milliseconds
 * @returns {object} - Rate limit result
 */
const rateLimitCheck = (() => {
  const requests = new Map();

  return (identifier, limit = 100, windowMs = 60000) => {
    const now = Date.now();
    const key = `${identifier}-${Math.floor(now / windowMs)}`;
    
    const current = requests.get(key) || 0;
    requests.set(key, current + 1);

    // Clean up old entries
    for (const [reqKey, _] of requests) {
      const [_, timestamp] = reqKey.split('-');
      if (now - parseInt(timestamp) * windowMs > windowMs) {
        requests.delete(reqKey);
      }
    }

    return {
      allowed: current < limit,
      remaining: Math.max(0, limit - current - 1),
      resetTime: Math.ceil(now / windowMs) * windowMs,
    };
  };
})();

module.exports = {
  validateSchema,
  isValidEmail,
  validatePasswordStrength,
  validateUsername,
  isValidGameId,
  isValidUUID,
  sanitizeInput,
  isValidCard,
  isValidCardArray,
  rateLimitCheck,
}; 