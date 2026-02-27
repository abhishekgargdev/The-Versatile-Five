/**
 * Standard API Response Utility
 * Provides consistent response formats for all API endpoints
 * Supports multilingual responses (English and Arabic)
 */

const { t: translate, getBilingualMessage, detectLanguage, getUserLanguage, getUserLanguageFromDB } = require('../i18n');
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token,X-Amz-User-Agent,X-RateLimit-Limit,X-RateLimit-Remaining,X-RateLimit-Reset,Retry-After,X-Language',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  'Content-Type': 'application/json',
};

// Import system errors for internalError
const { SYSTEM_ERRORS, INTERNAL_ERRORS } = require('../constants/errorCodes');

/**
 * Get language from event or user profile
 * @param {object} event - Lambda event object
 * @param {string} userLanguage - User's preferred language from database (optional)
 * @returns {string} - Language code
 */
const getLanguage = (event, userLanguage = null) => {
  // First priority: user language from database (if provided and valid)
  if (userLanguage) {
    return getUserLanguage(userLanguage);
  }
  
  // Second priority: detect from request headers
  return detectLanguage(event);
};

/**
 * Get translated message
 * Supports both translation keys and direct messages
 * @param {string} message - Translation key (e.g., 'success.login_successful') or direct message
 * @param {string} lang - Language code
 * @returns {string} - Translated message
 */
const getMessage = (message, lang) => {
  if (!message) return '';
  
  // If message contains dots, treat as translation key
  if (message.includes('.')) {
    return translate(message, lang);
  }
  
  // Otherwise return as-is (backward compatibility for direct messages)
  return message;
};

/**
 * Get bilingual message object
 * Returns both English and Arabic translations
 * @param {string} message - Translation key (e.g., 'success.login_successful') or direct message
 * @returns {object} - { en: "...", ar: "..." }
 */
const getMessageBilingual = (message) => {
  if (!message) return { en: '', ar: '' };
  
  // If message contains dots, treat as translation key and get bilingual
  if (message.includes('.')) {
    return getBilingualMessage(message);
  }
  
  // Otherwise return same message for both languages (backward compatibility for direct messages)
  return { en: message, ar: message };
};

/**
 * Build standard response object
 * Reduces code duplication for all response types
 * @param {number} statusCode - HTTP status code
 * @param {string} message - Message key or direct message
 * @param {string} messageKey - Original message key for debugging
 * @param {string} errorCode - Error code (optional)
 * @param {object} event - Lambda event object for language detection
 * @param {string} userLanguage - User's language from database
 * @param {boolean} success - Success flag
 * @param {*} data - Response data (optional)
 * @param {*} details - Additional details (optional)
 * @returns {object} - Lambda response object
 */
const buildResponse = (statusCode, message, messageKey, errorCode = null, event = null, userLanguage = null, success = true, data = null, details = null) => {
  const lang = event ? getLanguage(event, userLanguage) : 'en';
  const translatedMessage = getMessage(message, lang);
  const bilingualMessages = getMessageBilingual(message);
  
  const responseBody = {
    success,
    message: translatedMessage,
    messages: bilingualMessages,
    messageKey: messageKey || message,
    timestamp: new Date().toISOString(),
  };

  if (errorCode) {
    responseBody.errorCode = errorCode;
  }

  if (data !== null) {
    responseBody.data = data;
  }

  if (details) {
    responseBody.details = details;
  }

  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(responseBody),
  };
};

/**
 * Success response
 * @param {*} data - Response data
 * @param {string} message - Success message key or direct message
 * @param {number} statusCode - HTTP status code (default: 200)
 * @param {object} event - Lambda event object for language detection
 * @param {string} userLanguage - User's language from database
 * @returns {object} - Lambda response object
 */
const success = (data = null, message = 'Success', statusCode = 200, event = null, userLanguage = null) => {
  return buildResponse(statusCode, message, message, null, event, userLanguage, true, data);
};

/**
 * Error response
 * @param {string} message - Error message key or direct message
 * @param {number} statusCode - HTTP status code (default: 400)
 * @param {string} errorCode - Custom error code
 * @param {*} details - Additional error details
 * @param {object} event - Lambda event object for language detection
 * @param {string} userLanguage - User's language from database
 * @returns {object} - Lambda response object
 */
const error = (message = 'An error occurred', statusCode = 400, errorCode = null, details = null, event = null, userLanguage = null) => {
  return buildResponse(statusCode, message, message, errorCode, event, userLanguage, false, null, details);
};

/**
 * Validation error response
 * @param {string} message - Validation error message key or direct message
 * @param {array} validationErrors - Array of validation errors
 * @param {object} event - Lambda event object for language detection
 * @param {string} userLanguage - User's language from database
 * @returns {object} - Lambda response object
 */
const validationError = (message = 'Validation failed', validationErrors = [], event = null, userLanguage = null) => {
  const lang = event ? getLanguage(event, userLanguage) : 'en';
  const translatedMessage = getMessage(message, lang);
  const bilingualMessages = getMessageBilingual(message);
  
  return {
    statusCode: 400,
    headers: CORS_HEADERS,
    body: JSON.stringify({
      success: false,
      message: translatedMessage,
      messages: bilingualMessages,
      messageKey: message,
      errorCode: 'VALIDATION_ERROR',
      validationErrors,
      timestamp: new Date().toISOString(),
    }),
  };
};

/**
 * Unauthorized response
 * @param {string} message - Unauthorized message key or direct message
 * @param {object} event - Lambda event object for language detection
 * @param {string} userLanguage - User's language from database
 * @returns {object} - Lambda response object
 */
const unauthorized = (message = 'Unauthorized', event = null, userLanguage = null) => {
  return buildResponse(401, message, message, 'UNAUTHORIZED', event, userLanguage, false);
};

/**
 * Forbidden response
 * @param {string} message - Forbidden message key or direct message
 * @param {object} event - Lambda event object for language detection
 * @param {string} userLanguage - User's language from database
 * @returns {object} - Lambda response object
 */
const forbidden = (message = 'Forbidden', event = null, userLanguage = null) => {
  return buildResponse(403, message, message, 'FORBIDDEN', event, userLanguage, false);
};

/**
 * Not found response
 * @param {string} message - Not found message key or direct message
 * @param {object} event - Lambda event object for language detection
 * @param {string} userLanguage - User's language from database
 * @returns {object} - Lambda response object
 */
const notFound = (message = 'Resource not found', event = null, userLanguage = null) => {
  return buildResponse(404, message, message, 'NOT_FOUND', event, userLanguage, false);
};

/**
 * Internal server error response
 * @param {string} internalErrorKey - Key from INTERNAL_ERRORS (e.g., 'FAILED_TO_REGISTER')
 * @param {*} error - Error object for logging
 * @param {string} customMessage - Custom error message (overrides default)
 * @param {object} event - Lambda event object for language detection
 * @param {string} userLanguage - User's language from database
 * @returns {object} - Lambda response object
 */
const internalError = (internalErrorKey = null, error = null, customMessage = null, event = null, userLanguage = null) => {
  // Log the actual error for debugging
  if (error) {
    console.error('Internal Error:', error);
  }

  let messageKey = 'error.system.internal_server_error';
  let statusCode = 500;
  let errorCode = 'SYS_001';

  // If a valid internal error key is provided, use it
  if (internalErrorKey && INTERNAL_ERRORS[internalErrorKey]) {
    const errorInfo = INTERNAL_ERRORS[internalErrorKey];
    // Map internal error key to translation key
    const keyToTranslationKey = {
      'FAILED_TO_REGISTER': 'error.system.internal_server_error',
      'FAILED_TO_LOGIN': 'error.system.internal_server_error',
      'FAILED_TO_REFRESH_TOKEN': 'error.system.internal_server_error',
      'FAILED_TO_CHANGE_PASSWORD': 'error.system.internal_server_error',
      'FAILED_TO_SOCIAL_LOGIN': 'error.system.internal_server_error',
      'FAILED_TO_GET_PROFILE': 'error.system.internal_server_error',
      'FAILED_TO_UPDATE_PROFILE': 'error.system.internal_server_error',
      'FAILED_TO_UPDATE_EXTENDED_PROFILE': 'error.system.internal_server_error',
      'FAILED_TO_GET_USER_STATS': 'error.system.internal_server_error',
      'FAILED_TO_CLAIM_DAILY_REWARD': 'error.system.internal_server_error',
      'FAILED_TO_DELETE_ACCOUNT': 'error.system.internal_server_error',
      'FAILED_TO_CREATE_GAME': 'error.system.internal_server_error',
      'FAILED_TO_JOIN_GAME': 'error.system.internal_server_error',
      'FAILED_TO_PROCESS_GAME_ACTION': 'error.system.internal_server_error',
      'FAILED_TO_REGISTER_GUEST': 'error.system.internal_server_error',
    };
    messageKey = keyToTranslationKey[internalErrorKey] || 'error.system.internal_server_error';
    statusCode = errorInfo.statusCode;
    errorCode = errorInfo.code;
  }

  return buildResponse(statusCode, messageKey, messageKey, errorCode, event, userLanguage, false);
};

/**
 * Created response
 * @param {*} data - Created resource data
 * @param {string} message - Success message key or direct message
 * @param {object} event - Lambda event object for language detection
 * @param {string} userLanguage - User's language from database
 * @returns {object} - Lambda response object
 */
const created = (data = null, message = 'Resource created successfully', event = null, userLanguage = null) => {
  return success(data, message, 201, event, userLanguage);
};

/**
 * No content response
 * @param {string} message - Success message key or direct message
 * @returns {object} - Lambda response object
 */
const noContent = (message = 'Operation completed successfully') => {
  return {
    statusCode: 204,
    headers: CORS_HEADERS,
  };
};

/**
 * Rate limit exceeded response
 * @param {string} message - Error message key or direct message
 * @param {number} retryAfter - Seconds until retry
 * @param {number} limit - Rate limit max requests
 * @param {number} remaining - Remaining requests
 * @param {number} reset - Unix timestamp when limit resets
 * @param {object} event - Lambda event object for language detection
 * @param {string} userLanguage - User's language from database
 * @returns {object} - Lambda response object
 */
const rateLimitExceeded = (
  message = 'Too many requests, please try again later',
  retryAfter = 60,
  limit = 100,
  remaining = 0,
  reset = null,
  event = null,
  userLanguage = null
) => {
  const lang = event ? getLanguage(event, userLanguage) : 'en';
  const translatedMessage = getMessage(message, lang);
  const bilingualMessages = getMessageBilingual(message);
  
  const resetTime = reset || Math.ceil(Date.now() / 1000) + retryAfter;

  return {
    statusCode: 429,
    headers: {
      ...CORS_HEADERS,
      'X-RateLimit-Limit': limit,
      'X-RateLimit-Remaining': remaining,
      'X-RateLimit-Reset': resetTime,
      'Retry-After': retryAfter,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      success: false,
      message: translatedMessage,
      messages: bilingualMessages,
      messageKey: message,
      errorCode: 'RATE_001',
      retryAfter,
      rateLimit: {
        limit,
        remaining,
        reset: resetTime,
      },
      timestamp: new Date().toISOString(),
    }),
  };
};

/**
 * WebSocket response
 * @param {number} statusCode - HTTP status code
 * @param {*} body - Response body
 * @returns {object} - Lambda response object for WebSocket
 */
const websocket = (statusCode = 200, body = null) => {
  const response = {
    statusCode,
  };

  if (body) {
    response.body = JSON.stringify(body);
  }

  return response;
};

/**
 * Get message key from error code
 * Maps error codes to message keys for translation
 * @param {string} errorCode - Error code (e.g., 'AUTH_001')
 * @returns {string} - Message key for translation
 */
const getMessageKeyFromErrorCode = (errorCode) => {
  const errorCodeToMessageKey = {
    'AUTH_001': 'error.auth.invalid_credentials',
    'AUTH_002': 'error.auth.token_expired',
    'AUTH_003': 'error.auth.token_invalid',
    'AUTH_004': 'error.auth.token_missing',
    'AUTH_005': 'error.auth.refresh_token_expired',
    'AUTH_006': 'error.auth.refresh_token_invalid',
    'AUTH_007': 'error.auth.account_locked',
    'AUTH_008': 'error.auth.account_disabled',
    'AUTH_009': 'error.auth.email_not_verified',
    'AUTH_010': 'error.auth.insufficient_permissions',
    'AUTH_011': 'error.auth.current_password_invalid',
    'AUTH_012': 'error.auth.same_password',
    'AUTH_013': 'error.auth.no_password_set',
    'AUTH_014': 'error.auth.current_password_required',
    'USER_001': 'error.user.email_already_exists',
    'USER_002': 'error.user.username_already_exists',
    'USER_003': 'error.user.user_not_found',
    'USER_004': 'error.user.invalid_email_format',
    'USER_005': 'error.user.weak_password',
    'USER_006': 'error.user.invalid_username',
    'USER_007': 'error.user.profile_update_failed',
    'USER_008': 'error.user.daily_reward_already_claimed',
    'USER_009': 'error.user.insufficient_coins',
    'USER_010': 'error.user.account_already_deleted',
    'USER_011': 'error.user.account_deletion_failed',
    'GAME_001': 'error.game.game_not_found',
    'GAME_002': 'error.game.game_full',
    'GAME_003': 'error.game.game_already_started',
    'GAME_004': 'error.game.game_not_started',
    'GAME_005': 'error.game.not_player_turn',
    'GAME_006': 'error.game.invalid_game_action',
    'GAME_007': 'error.game.invalid_card',
    'GAME_008': 'error.game.game_creation_failed',
    'GAME_009': 'error.game.player_not_in_game',
    'GAME_010': 'error.game.game_ended',
    'GAME_011': 'error.game.insufficient_players',
    'GAME_012': 'error.game.invalid_card_combination',
    'GAME_013': 'error.game.turn_timeout',
    'GAME_014': 'error.game.game_password_required',
    'GAME_015': 'error.game.incorrect_game_password',
    'WS_001': 'error.websocket.connection_failed',
    'WS_002': 'error.websocket.invalid_message_format',
    'WS_003': 'error.websocket.connection_not_found',
    'WS_004': 'error.websocket.message_send_failed',
    'WS_005': 'error.websocket.unauthorized_connection',
    'WS_006': 'error.websocket.connection_limit_exceeded',
    'VAL_001': 'error.validation.required_field_missing',
    'VAL_002': 'error.validation.invalid_data_type',
    'VAL_003': 'error.validation.value_out_of_range',
    'VAL_004': 'error.validation.invalid_format',
    'VAL_005': 'error.validation.field_too_long',
    'VAL_006': 'error.validation.field_too_short',
    'VAL_007': 'error.validation.invalid_enum_value',
    'DB_001': 'error.database.item_not_found',
    'DB_002': 'error.database.duplicate_key',
    'DB_003': 'error.database.connection_failed',
    'DB_004': 'error.database.transaction_failed',
    'DB_005': 'error.database.query_timeout',
    'DB_006': 'error.database.operation_failed',
    'DB_007': 'error.database.concurrent_modification',
    'RATE_001': 'error.rate_limit.too_many_requests',
    'RATE_002': 'error.rate_limit.login_attempts_exceeded',
    'RATE_003': 'error.rate_limit.registration_attempts_exceeded',
    'RATE_004': 'error.rate_limit.game_creation_limit_exceeded',
    'RATE_005': 'error.rate_limit.account_deletion_limit_exceeded',
    'SYS_001': 'error.system.internal_server_error',
    'SYS_002': 'error.system.service_unavailable',
    'SYS_003': 'error.system.configuration_error',
    'SYS_004': 'error.system.external_service_error',
    'SYS_005': 'error.system.timeout',
    'SYS_006': 'error.system.maintenance_mode',
    'SOCIAL_001': 'error.social.invalid_provider',
    'SOCIAL_002': 'error.social.provider_token_invalid',
    'SOCIAL_003': 'error.social.provider_api_error',
    'SOCIAL_004': 'error.social.account_linking_failed',
    'SOCIAL_005': 'error.social.session_expired',
    'SOCIAL_006': 'error.social.email_missing',
  };
  
  return errorCodeToMessageKey[errorCode] || 'error.generic.operation_failed';
};

module.exports = {
  success,
  error,
  validationError,
  unauthorized,
  forbidden,
  notFound,
  internalError,
  created,
  noContent,
  rateLimitExceeded,
  websocket,
  getLanguage,
  getMessage,
  getMessageBilingual,
  getMessageKeyFromErrorCode,
  getUserLanguageFromDB,
  CORS_HEADERS,
  buildResponse,
};

