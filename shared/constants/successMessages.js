/**
 * Success Messages Constants
 * Standardized success messages for consistent API responses
 */

// Authentication success messages
const AUTH_SUCCESS = {
  LOGIN: {
    message: 'Login successful',
    code: 'AUTH_SUCCESS_001',
  },
  LOGOUT: {
    message: 'Logout successful',
    code: 'AUTH_SUCCESS_002',
  },
  TOKEN_REFRESHED: {
    message: 'Token refreshed successfully',
    code: 'AUTH_SUCCESS_003',
  },
  PASSWORD_CHANGED: {
    message: 'Password changed successfully',
    code: 'AUTH_SUCCESS_004',
  },
  EMAIL_VERIFIED: {
    message: 'Email verified successfully',
    code: 'AUTH_SUCCESS_005',
  },
  PASSWORD_RESET_SENT: {
    message: 'Password reset email sent',
    code: 'AUTH_SUCCESS_006',
  },
};

// Registration success messages
const REGISTRATION_SUCCESS = {
  REGISTERED: {
    message: 'User registered successfully',
    code: 'REG_SUCCESS_001',
  },
  EMAIL_VERIFICATION_SENT: {
    message: 'Verification email sent',
    code: 'REG_SUCCESS_002',
  },
};

// Social login success messages
const SOCIAL_SUCCESS = {
  LOGIN: {
    message: 'Login successful',
    code: 'SOCIAL_SUCCESS_001',
  },
  ACCOUNT_CREATED: {
    message: 'Account created and logged in successfully',
    code: 'SOCIAL_SUCCESS_002',
  },
  LINKED: {
    message: 'Social account linked successfully',
    code: 'SOCIAL_SUCCESS_003',
  },
};

// User profile success messages
const USER_PROFILE_SUCCESS = {
  PROFILE_RETRIEVED: {
    message: 'Profile retrieved successfully',
    code: 'USER_PROFILE_SUCCESS_001',
  },
  PROFILE_UPDATED: {
    message: 'Profile updated successfully',
    code: 'USER_PROFILE_SUCCESS_002',
  },
  EXTENDED_PROFILE_UPDATED: {
    message: 'Extended profile updated successfully',
    code: 'USER_PROFILE_SUCCESS_003',
  },
  ACCOUNT_DELETED: {
    message: 'Account deleted successfully. Your data has been preserved for compliance purposes.',
    code: 'USER_PROFILE_SUCCESS_004',
  },
  ACCOUNT_ALREADY_DELETED: {
    message: 'Account has already been deleted',
    code: 'USER_PROFILE_SUCCESS_005',
  },
  SETTINGS_UPDATED: {
    message: 'Settings updated successfully',
    code: 'USER_PROFILE_SUCCESS_006',
  },
};

// User stats success messages
const USER_STATS_SUCCESS = {
  STATS_RETRIEVED: {
    message: 'User statistics retrieved successfully',
    code: 'USER_STATS_SUCCESS_001',
  },
  STATS_UPDATED: {
    message: 'User statistics updated successfully',
    code: 'USER_STATS_SUCCESS_002',
  },
};

// Daily rewards success messages
const DAILY_REWARD_SUCCESS = {
  CLAIMED: {
    message: 'Daily reward claimed successfully',
    code: 'DAILY_REWARD_SUCCESS_001',
  },
  ALREADY_CLAIMED: {
    message: 'Daily reward already claimed today',
    code: 'DAILY_REWARD_SUCCESS_002',
  },
};

// Game success messages
const GAME_SUCCESS = {
  CREATED: {
    message: 'Game created successfully',
    code: 'GAME_SUCCESS_001',
  },
  JOINED: {
    message: 'Successfully joined game',
    code: 'GAME_SUCCESS_002',
  },
  ALREADY_IN_GAME: {
    message: 'Already in game',
    code: 'GAME_SUCCESS_003',
  },
  ACTION_PROCESSED: {
    message: 'Game action processed successfully',
    code: 'GAME_SUCCESS_004',
  },
  LEFT: {
    message: 'Successfully left game',
    code: 'GAME_SUCCESS_005',
  },
  ENDED: {
    message: 'Game ended successfully',
    code: 'GAME_SUCCESS_006',
  },
  READY: {
    message: 'Player ready',
    code: 'GAME_SUCCESS_007',
  },
  NOT_READY: {
    message: 'Player not ready',
    code: 'GAME_SUCCESS_008',
  },
};

// WebSocket success messages
const WEBSOCKET_SUCCESS = {
  CONNECTED: {
    message: 'WebSocket connected successfully',
    code: 'WS_SUCCESS_001',
  },
  DISCONNECTED: {
    message: 'WebSocket disconnected successfully',
    code: 'WS_SUCCESS_002',
  },
  MESSAGE_SENT: {
    message: 'Message sent successfully',
    code: 'WS_SUCCESS_003',
  },
};

// Generic success messages
const GENERIC_SUCCESS = {
  SUCCESS: {
    message: 'Success',
    code: 'GEN_SUCCESS_001',
  },
  OPERATION_COMPLETED: {
    message: 'Operation completed successfully',
    code: 'GEN_SUCCESS_002',
  },
  RESOURCE_CREATED: {
    message: 'Resource created successfully',
    code: 'GEN_SUCCESS_003',
  },
  RESOURCE_UPDATED: {
    message: 'Resource updated successfully',
    code: 'GEN_SUCCESS_004',
  },
  RESOURCE_DELETED: {
    message: 'Resource deleted successfully',
    code: 'GEN_SUCCESS_005',
  },
  VALIDATION_PASSED: {
    message: 'Validation passed',
    code: 'GEN_SUCCESS_006',
  },
};

// Combine all success message categories
const SUCCESS_MESSAGES = {
  ...AUTH_SUCCESS,
  ...REGISTRATION_SUCCESS,
  ...SOCIAL_SUCCESS,
  ...USER_PROFILE_SUCCESS,
  ...USER_STATS_SUCCESS,
  ...DAILY_REWARD_SUCCESS,
  ...GAME_SUCCESS,
  ...WEBSOCKET_SUCCESS,
  ...GENERIC_SUCCESS,
};

// Helper function to get success message by code
const getSuccessByCode = (code) => {
  return SUCCESS_MESSAGES[code] || GENERIC_SUCCESS.SUCCESS;
};

// Helper function to create custom success message
const createSuccess = (code, customMessage = null) => {
  const successMsg = getSuccessByCode(code);
  return {
    ...successMsg,
    message: customMessage || successMsg.message,
    timestamp: new Date().toISOString(),
  };
};

module.exports = {
  AUTH_SUCCESS,
  REGISTRATION_SUCCESS,
  SOCIAL_SUCCESS,
  USER_PROFILE_SUCCESS,
  USER_STATS_SUCCESS,
  DAILY_REWARD_SUCCESS,
  GAME_SUCCESS,
  WEBSOCKET_SUCCESS,
  GENERIC_SUCCESS,
  SUCCESS_MESSAGES,
  getSuccessByCode,
  createSuccess,
};

