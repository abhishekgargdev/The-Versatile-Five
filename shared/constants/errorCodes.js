/**
 * Error Codes Constants
 * Standardized error codes for consistent error handling
 */

// Authentication errors
const AUTH_ERRORS = {
  INVALID_CREDENTIALS: {
    code: 'AUTH_001',
    message: 'Invalid email or password',
    statusCode: 401,
  },
  TOKEN_EXPIRED: {
    code: 'AUTH_002',
    message: 'Access token has expired',
    statusCode: 401,
  },
  TOKEN_INVALID: {
    code: 'AUTH_003',
    message: 'Invalid or malformed token',
    statusCode: 401,
  },
  TOKEN_MISSING: {
    code: 'AUTH_004',
    message: 'Authentication token is required',
    statusCode: 401,
  },
  REFRESH_TOKEN_EXPIRED: {
    code: 'AUTH_005',
    message: 'Refresh token has expired',
    statusCode: 401,
  },
  REFRESH_TOKEN_INVALID: {
    code: 'AUTH_006',
    message: 'Invalid refresh token',
    statusCode: 401,
  },
  ACCOUNT_LOCKED: {
    code: 'AUTH_007',
    message: 'Account is temporarily locked due to multiple failed attempts',
    statusCode: 423,
  },
  ACCOUNT_DISABLED: {
    code: 'AUTH_008',
    message: 'Account has been disabled',
    statusCode: 403,
  },
  EMAIL_NOT_VERIFIED: {
    code: 'AUTH_009',
    message: 'Email address is not verified',
    statusCode: 403,
  },
  INSUFFICIENT_PERMISSIONS: {
    code: 'AUTH_010',
    message: 'Insufficient permissions to perform this action',
    statusCode: 403,
  },
  CURRENT_PASSWORD_INVALID: {
    code: 'AUTH_011',
    message: 'Current password is incorrect',
    statusCode: 401,
  },
  SAME_PASSWORD: {
    code: 'AUTH_012',
    message: 'New password must be different from the current password',
    statusCode: 400,
  },
  NO_PASSWORD_SET: {
    code: 'AUTH_013',
    message: 'This account uses social login and does not have a password. Please use the appropriate social login provider.',
    statusCode: 400,
  },
  CURRENT_PASSWORD_REQUIRED: {
    code: 'AUTH_014',
    message: 'Current password is required to set a new password',
    statusCode: 400,
  },
  MISSING_REQUEST_BODY: {
    code: 'AUTH_015',
    message: 'Request body is required',
    statusCode: 400,
  },
  INVALID_JSON: {
    code: 'AUTH_016',
    message: 'Invalid JSON in request body',
    statusCode: 400,
  },
  REFRESH_TOKEN_REQUIRED: {
    code: 'AUTH_017',
    message: 'Refresh token is required',
    statusCode: 400,
  },
};

// User registration and profile errors
const USER_ERRORS = {
  EMAIL_ALREADY_EXISTS: {
    code: 'USER_001',
    message: 'An account with this email already exists',
    statusCode: 409,
  },
  USERNAME_ALREADY_EXISTS: {
    code: 'USER_002',
    message: 'This username is already taken',
    statusCode: 409,
  },
  USER_NOT_FOUND: {
    code: 'USER_003',
    message: 'User not found',
    statusCode: 404,
  },
  INVALID_EMAIL_FORMAT: {
    code: 'USER_004',
    message: 'Invalid email format',
    statusCode: 400,
  },
  WEAK_PASSWORD: {
    code: 'USER_005',
    message: 'Password does not meet security requirements',
    statusCode: 400,
  },
  INVALID_USERNAME: {
    code: 'USER_006',
    message: 'Username contains invalid characters or is too short/long',
    statusCode: 400,
  },
  PROFILE_UPDATE_FAILED: {
    code: 'USER_007',
    message: 'Failed to update user profile',
    statusCode: 500,
  },
  DAILY_REWARD_ALREADY_CLAIMED: {
    code: 'USER_008',
    message: 'Daily reward has already been claimed today',
    statusCode: 409,
  },
  INSUFFICIENT_COINS: {
    code: 'USER_009',
    message: 'Insufficient coins for this operation',
    statusCode: 400,
  },
  ACCOUNT_ALREADY_DELETED: {
    code: 'USER_010',
    message: 'Account has already been deleted',
    statusCode: 409,
  },
  ACCOUNT_DELETION_FAILED: {
    code: 'USER_011',
    message: 'Failed to delete account',
    statusCode: 500,
  },
  ACCOUNT_DELETED: {
    code: 'USER_012',
    message: 'Account has been deleted. Please contact support for assistance.',
    statusCode: 403,
  },
  USER_STATS_NOT_FOUND: {
    code: 'USER_013',
    message: 'User statistics not found',
    statusCode: 404,
  },
  
};

// Game errors
const GAME_ERRORS = {
  GAME_NOT_FOUND: {
    code: 'GAME_001',
    message: 'Game not found',
    statusCode: 404,
  },
  GAME_FULL: {
    code: 'GAME_002',
    message: 'Game is full and cannot accept more players',
    statusCode: 409,
  },
  GAME_ALREADY_STARTED: {
    code: 'GAME_003',
    message: 'Game has already started',
    statusCode: 409,
  },
  GAME_NOT_STARTED: {
    code: 'GAME_004',
    message: 'Game has not started yet',
    statusCode: 400,
  },
  NOT_PLAYER_TURN: {
    code: 'GAME_005',
    message: 'It is not your turn',
    statusCode: 400,
  },
  INVALID_GAME_ACTION: {
    code: 'GAME_006',
    message: 'Invalid game action',
    statusCode: 400,
  },
  INVALID_CARD: {
    code: 'GAME_007',
    message: 'Invalid card or card not in hand',
    statusCode: 400,
  },
  GAME_CREATION_FAILED: {
    code: 'GAME_008',
    message: 'Failed to create game',
    statusCode: 500,
  },
  PLAYER_NOT_IN_GAME: {
    code: 'GAME_009',
    message: 'Player is not part of this game',
    statusCode: 403,
  },
  GAME_ENDED: {
    code: 'GAME_010',
    message: 'Game has already ended',
    statusCode: 409,
  },
  INSUFFICIENT_PLAYERS: {
    code: 'GAME_011',
    message: 'Not enough players to start the game',
    statusCode: 400,
  },
  INVALID_CARD_COMBINATION: {
    code: 'GAME_012',
    message: 'Invalid card combination',
    statusCode: 400,
  },
  TURN_TIMEOUT: {
    code: 'GAME_013',
    message: 'Turn timeout exceeded',
    statusCode: 408,
  },
  GAME_PASSWORD_REQUIRED: {
    code: 'GAME_014',
    message: 'Password required to join this private game',
    statusCode: 401,
  },
  INCORRECT_GAME_PASSWORD: {
    code: 'GAME_015',
    message: 'Incorrect game password',
    statusCode: 401,
  },
  INVALID_GAME_STATE: {
    code: 'GAME_016',
    message: 'Invalid game state',
    statusCode: 400,
  },
  DECK_EMPTY: {
    code: 'GAME_017',
    message: 'No more cards in deck',
    statusCode: 400,
  },
  CARD_REQUIRED: {
    code: 'GAME_018',
    message: 'Card is required for discard action',
    statusCode: 400,
  },
  DECLARATION_REQUIRED: {
    code: 'GAME_019',
    message: 'Declaration is required for declare action',
    statusCode: 400,
  },
  GAME_ID_REQUIRED: {
    code: 'GAME_020',
    message: 'Game ID is required',
    statusCode: 400,
  },
  INSUFFICIENT_BET_COINS: {
    code: 'GAME_021',
    message: 'Insufficient coins to join this bet game',
    statusCode: 400,
  },
};

// WebSocket errors
const WEBSOCKET_ERRORS = {
  CONNECTION_FAILED: {
    code: 'WS_001',
    message: 'WebSocket connection failed',
    statusCode: 500,
  },
  INVALID_MESSAGE_FORMAT: {
    code: 'WS_002',
    message: 'Invalid WebSocket message format',
    statusCode: 400,
  },
  CONNECTION_NOT_FOUND: {
    code: 'WS_003',
    message: 'WebSocket connection not found',
    statusCode: 404,
  },
  MESSAGE_SEND_FAILED: {
    code: 'WS_004',
    message: 'Failed to send WebSocket message',
    statusCode: 500,
  },
  UNAUTHORIZED_CONNECTION: {
    code: 'WS_005',
    message: 'Unauthorized WebSocket connection',
    statusCode: 401,
  },
  CONNECTION_LIMIT_EXCEEDED: {
    code: 'WS_006',
    message: 'Maximum WebSocket connections exceeded',
    statusCode: 429,
  },
};

// Validation errors
const VALIDATION_ERRORS = {
  VALIDATION_FAILED: {
    code: 'VAL_000',
    message: 'Validation failed',
    statusCode: 400,
  },
  REQUIRED_FIELD_MISSING: {
    code: 'VAL_001',
    message: 'Required field is missing',
    statusCode: 400,
  },
  INVALID_DATA_TYPE: {
    code: 'VAL_002',
    message: 'Invalid data type',
    statusCode: 400,
  },
  VALUE_OUT_OF_RANGE: {
    code: 'VAL_003',
    message: 'Value is out of acceptable range',
    statusCode: 400,
  },
  INVALID_FORMAT: {
    code: 'VAL_004',
    message: 'Invalid format',
    statusCode: 400,
  },
  FIELD_TOO_LONG: {
    code: 'VAL_005',
    message: 'Field value exceeds maximum length',
    statusCode: 400,
  },
  FIELD_TOO_SHORT: {
    code: 'VAL_006',
    message: 'Field value is below minimum length',
    statusCode: 400,
  },
  INVALID_ENUM_VALUE: {
    code: 'VAL_007',
    message: 'Invalid enum value',
    statusCode: 400,
  },
};

// Database errors
const DATABASE_ERRORS = {
  ITEM_NOT_FOUND: {
    code: 'DB_001',
    message: 'Item not found in database',
    statusCode: 404,
  },
  DUPLICATE_KEY: {
    code: 'DB_002',
    message: 'Duplicate key violation',
    statusCode: 409,
  },
  CONNECTION_FAILED: {
    code: 'DB_003',
    message: 'Database connection failed',
    statusCode: 500,
  },
  TRANSACTION_FAILED: {
    code: 'DB_004',
    message: 'Database transaction failed',
    statusCode: 500,
  },
  QUERY_TIMEOUT: {
    code: 'DB_005',
    message: 'Database query timeout',
    statusCode: 408,
  },
  OPERATION_FAILED: {
    code: 'DB_006',
    message: 'Database operation failed',
    statusCode: 500,
  },
  CONCURRENT_MODIFICATION: {
    code: 'DB_007',
    message: 'Concurrent modification detected',
    statusCode: 409,
  },
};

// Rate limiting errors
const RATE_LIMIT_ERRORS = {
  TOO_MANY_REQUESTS: {
    code: 'RATE_001',
    message: 'Too many requests, please try again later',
    statusCode: 429,
  },
  LOGIN_ATTEMPTS_EXCEEDED: {
    code: 'RATE_002',
    message: 'Too many login attempts, please try again later',
    statusCode: 429,
  },
  REGISTRATION_ATTEMPTS_EXCEEDED: {
    code: 'RATE_003',
    message: 'Too many registration attempts, please try again later',
    statusCode: 429,
  },
  GAME_CREATION_LIMIT_EXCEEDED: {
    code: 'RATE_004',
    message: 'Game creation limit exceeded, please wait before creating another game',
    statusCode: 429,
  },
  ACCOUNT_DELETION_LIMIT_EXCEEDED: {
    code: 'RATE_005',
    message: 'Account deletion limit exceeded, please try again later',
    statusCode: 429,
  },
};

// System errors
const SYSTEM_ERRORS = {
  INTERNAL_SERVER_ERROR: {
    code: 'SYS_001',
    message: 'Internal server error',
    statusCode: 500,
  },
  SERVICE_UNAVAILABLE: {
    code: 'SYS_002',
    message: 'Service temporarily unavailable',
    statusCode: 503,
  },
  CONFIGURATION_ERROR: {
    code: 'SYS_003',
    message: 'Server configuration error',
    statusCode: 500,
  },
  EXTERNAL_SERVICE_ERROR: {
    code: 'SYS_004',
    message: 'External service error',
    statusCode: 502,
  },
  TIMEOUT: {
    code: 'SYS_005',
    message: 'Request timeout',
    statusCode: 408,
  },
  MAINTENANCE_MODE: {
    code: 'SYS_006',
    message: 'System is under maintenance',
    statusCode: 503,
  },
};

// Social login errors
const SOCIAL_ERRORS = {
  INVALID_PROVIDER: {
    code: 'SOCIAL_001',
    message: 'Invalid social login provider',
    statusCode: 400,
  },
  PROVIDER_TOKEN_INVALID: {
    code: 'SOCIAL_002',
    message: 'Invalid provider token',
    statusCode: 401,
  },
  PROVIDER_API_ERROR: {
    code: 'SOCIAL_003',
    message: 'Social provider API error',
    statusCode: 502,
  },
  ACCOUNT_LINKING_FAILED: {
    code: 'SOCIAL_004',
    message: 'Failed to link social account',
    statusCode: 500,
  },
  SESSION_EXPIRED: {
    code: 'SOCIAL_005',
    message: 'PlayFab session ticket has expired. Please log in again.',
    statusCode: 401,
  },
  EMAIL_MISSING: {
    code: 'SOCIAL_006',
    message: 'Email not found. Ensure your PlayFab account has an email attached, or pass it in the request body.',
    statusCode: 400,
  },
};

// Internal errors (for catch blocks)
const INTERNAL_ERRORS = {
  FAILED_TO_REGISTER: {
    code: 'INT_001',
    message: 'Failed to register user',
    statusCode: 500,
  },
  FAILED_TO_LOGIN: {
    code: 'INT_002',
    message: 'Failed to login user',
    statusCode: 500,
  },
  FAILED_TO_REFRESH_TOKEN: {
    code: 'INT_003',
    message: 'Failed to refresh token',
    statusCode: 500,
  },
  FAILED_TO_CHANGE_PASSWORD: {
    code: 'INT_004',
    message: 'Failed to process password change',
    statusCode: 500,
  },
  FAILED_TO_SOCIAL_LOGIN: {
    code: 'INT_005',
    message: 'Failed to process social login',
    statusCode: 500,
  },
  FAILED_TO_GET_PROFILE: {
    code: 'INT_006',
    message: 'Failed to retrieve profile',
    statusCode: 500,
  },
  FAILED_TO_UPDATE_PROFILE: {
    code: 'INT_007',
    message: 'Failed to update profile',
    statusCode: 500,
  },
  FAILED_TO_UPDATE_EXTENDED_PROFILE: {
    code: 'INT_008',
    message: 'Failed to update extended profile',
    statusCode: 500,
  },
  FAILED_TO_GET_USER_STATS: {
    code: 'INT_009',
    message: 'Failed to retrieve user statistics',
    statusCode: 500,
  },
  FAILED_TO_CLAIM_DAILY_REWARD: {
    code: 'INT_010',
    message: 'Failed to claim daily reward',
    statusCode: 500,
  },
  FAILED_TO_DELETE_ACCOUNT: {
    code: 'INT_011',
    message: 'Failed to delete account',
    statusCode: 500,
  },
  FAILED_TO_CREATE_GAME: {
    code: 'INT_012',
    message: 'Failed to create game',
    statusCode: 500,
  },
  FAILED_TO_JOIN_GAME: {
    code: 'INT_013',
    message: 'Failed to join game',
    statusCode: 500,
  },
  FAILED_TO_PROCESS_GAME_ACTION: {
    code: 'INT_014',
    message: 'Failed to process game action',
    statusCode: 500,
  },
  FAILED_TO_REGISTER_GUEST: {
    code: 'INT_015',
    message: 'Failed to register guest user',
    statusCode: 500,
  },
};

// Combine all error categories
const ERROR_CODES = {
  ...AUTH_ERRORS,
  ...USER_ERRORS,
  ...GAME_ERRORS,
  ...WEBSOCKET_ERRORS,
  ...VALIDATION_ERRORS,
  ...DATABASE_ERRORS,
  ...RATE_LIMIT_ERRORS,
  ...SYSTEM_ERRORS,
  ...SOCIAL_ERRORS,
  ...INTERNAL_ERRORS,
};

// Helper function to get error by code
const getErrorByCode = (code) => {
  return ERROR_CODES[code] || SYSTEM_ERRORS.INTERNAL_SERVER_ERROR;
};

// Helper function to create custom error
const createError = (code, customMessage = null, details = null) => {
  const error = getErrorByCode(code);
  return {
    ...error,
    message: customMessage || error.message,
    details,
    timestamp: new Date().toISOString(),
  };
};

module.exports = {
  AUTH_ERRORS,
  USER_ERRORS,
  GAME_ERRORS,
  WEBSOCKET_ERRORS,
  VALIDATION_ERRORS,
  DATABASE_ERRORS,
  RATE_LIMIT_ERRORS,
  SYSTEM_ERRORS,
  SOCIAL_ERRORS,
  INTERNAL_ERRORS,
  ERROR_CODES,
  getErrorByCode,
  createError,
};
