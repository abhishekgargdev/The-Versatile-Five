/**
 * Response Message Keys
 * Centralized message keys for consistent multilingual support
 */

// Success Messages
const SUCCESS_MESSAGES = {
  // Auth
  LOGIN_SUCCESSFUL: 'success.login_successful',
  REGISTER_SUCCESSFUL: 'success.register_successful',
  PASSWORD_CHANGED: 'success.password_changed',
  TOKEN_REFRESHED: 'success.token_refreshed',
  SOCIAL_LOGIN_SUCCESSFUL: 'success.social_login_successful',

  // Profile
  PROFILE_RETRIEVED: 'success.profile_retrieved',
  PROFILE_UPDATED: 'success.profile_updated',
  EXTENDED_PROFILE_UPDATED: 'success.extended_profile_updated',

  // Stats
  STATS_RETRIEVED: 'success.stats_retrieved',

  // Game
  GAME_CREATED: 'success.game_created',
  GAME_JOINED: 'success.game_joined',
  GAME_ACTION_PROCESSED: 'success.game_action_processed',

  // User
  DAILY_REWARD_CLAIMED: 'success.daily_reward_claimed',
  ACCOUNT_DELETED_SUCCESS: 'success.account_deleted',

  // Generic
  OPERATION_SUCCESSFUL: 'success.operation_successful',
  RESOURCE_CREATED: 'success.resource_created',
  OPERATION_COMPLETED: 'success.operation_completed',
};

// Error Messages (keys used for translation)
const ERROR_MESSAGES = {
  // Auth
  INVALID_CREDENTIALS: 'error.auth.invalid_credentials',
  ACCOUNT_DISABLED: 'error.auth.account_disabled',
  TOKEN_EXPIRED: 'error.auth.token_expired',
  TOKEN_INVALID: 'error.auth.token_invalid',
  TOKEN_MISSING: 'error.auth.token_missing',
  REFRESH_TOKEN_EXPIRED: 'error.auth.refresh_token_expired',
  REFRESH_TOKEN_INVALID: 'error.auth.refresh_token_invalid',
  ACCOUNT_LOCKED: 'error.auth.account_locked',
  EMAIL_NOT_VERIFIED: 'error.auth.email_not_verified',
  CURRENT_PASSWORD_INVALID: 'error.auth.current_password_invalid',
  SAME_PASSWORD: 'error.auth.same_password',
  NO_PASSWORD_SET: 'error.auth.no_password_set',
  CURRENT_PASSWORD_REQUIRED: 'error.auth.current_password_required',

  // User
  EMAIL_ALREADY_EXISTS: 'error.user.email_already_exists',
  USERNAME_ALREADY_EXISTS: 'error.user.username_already_exists',
  USER_NOT_FOUND: 'error.user.user_not_found',
  ACCOUNT_DELETED: 'error.user.account_deleted',
  INVALID_EMAIL_FORMAT: 'error.user.invalid_email_format',
  WEAK_PASSWORD: 'error.user.weak_password',
  INVALID_USERNAME: 'error.user.invalid_username',
  PROFILE_UPDATE_FAILED: 'error.user.profile_update_failed',
  DAILY_REWARD_ALREADY_CLAIMED: 'error.user.daily_reward_already_claimed',
  INSUFFICIENT_COINS: 'error.user.insufficient_coins',
  ACCOUNT_ALREADY_DELETED: 'error.user.account_already_deleted',
  ACCOUNT_DELETION_FAILED: 'error.user.account_deletion_failed',
  USER_STATS_NOT_FOUND: 'error.user.user_stats_not_found',

  // Game
  GAME_NOT_FOUND: 'error.game.game_not_found',
  GAME_FULL: 'error.game.game_full',
  GAME_ALREADY_STARTED: 'error.game.game_already_started',
  GAME_NOT_STARTED: 'error.game.game_not_started',
  NOT_PLAYER_TURN: 'error.game.not_player_turn',
  INVALID_GAME_ACTION: 'error.game.invalid_game_action',
  INVALID_CARD: 'error.game.invalid_card',
  GAME_CREATION_FAILED: 'error.game.game_creation_failed',
  PLAYER_NOT_IN_GAME: 'error.game.player_not_in_game',
  GAME_ENDED: 'error.game.game_ended',
  INSUFFICIENT_PLAYERS: 'error.game.insufficient_players',
  INVALID_CARD_COMBINATION: 'error.game.invalid_card_combination',
  TURN_TIMEOUT: 'error.game.turn_timeout',
  GAME_PASSWORD_REQUIRED: 'error.game.game_password_required',
  INCORRECT_GAME_PASSWORD: 'error.game.incorrect_game_password',
  GAME_ID_REQUIRED: 'error.game.game_id_required',
  INSUFFICIENT_BET_COINS: 'error.game.insufficient_bet_coins',
  INVALID_GAME_STATE: 'error.game.invalid_game_state',
  DECK_EMPTY: 'error.game.deck_empty',
  CARD_REQUIRED: 'error.game.card_required',
  DECLARATION_REQUIRED: 'error.game.declaration_required',

  // WebSocket
  CONNECTION_FAILED: 'error.websocket.connection_failed',
  INVALID_MESSAGE_FORMAT: 'error.websocket.invalid_message_format',
  CONNECTION_NOT_FOUND: 'error.websocket.connection_not_found',
  MESSAGE_SEND_FAILED: 'error.websocket.message_send_failed',
  UNAUTHORIZED_CONNECTION: 'error.websocket.unauthorized_connection',
  CONNECTION_LIMIT_EXCEEDED: 'error.websocket.connection_limit_exceeded',

  // Validation
  VALIDATION_FAILED: 'error.validation.validation_failed',
  REQUIRED_FIELD_MISSING: 'error.validation.required_field_missing',
  INVALID_DATA_TYPE: 'error.validation.invalid_data_type',
  VALUE_OUT_OF_RANGE: 'error.validation.value_out_of_range',
  INVALID_FORMAT: 'error.validation.invalid_format',
  FIELD_TOO_LONG: 'error.validation.field_too_long',
  FIELD_TOO_SHORT: 'error.validation.field_too_short',
  INVALID_ENUM_VALUE: 'error.validation.invalid_enum_value',

  // Database
  ITEM_NOT_FOUND: 'error.database.item_not_found',
  DUPLICATE_KEY: 'error.database.duplicate_key',
  CONNECTION_FAILED: 'error.database.connection_failed',
  TRANSACTION_FAILED: 'error.database.transaction_failed',
  QUERY_TIMEOUT: 'error.database.query_timeout',
  OPERATION_FAILED: 'error.database.operation_failed',
  CONCURRENT_MODIFICATION: 'error.database.concurrent_modification',

  // Rate Limiting
  TOO_MANY_REQUESTS: 'error.rate_limit.too_many_requests',
  LOGIN_ATTEMPTS_EXCEEDED: 'error.rate_limit.login_attempts_exceeded',
  REGISTRATION_ATTEMPTS_EXCEEDED: 'error.rate_limit.registration_attempts_exceeded',
  GAME_CREATION_LIMIT_EXCEEDED: 'error.rate_limit.game_creation_limit_exceeded',
  ACCOUNT_DELETION_LIMIT_EXCEEDED: 'error.rate_limit.account_deletion_limit_exceeded',

  // System
  INTERNAL_SERVER_ERROR: 'error.system.internal_server_error',
  SERVICE_UNAVAILABLE: 'error.system.service_unavailable',
  CONFIGURATION_ERROR: 'error.system.configuration_error',
  EXTERNAL_SERVICE_ERROR: 'error.system.external_service_error',
  TIMEOUT: 'error.system.timeout',
  MAINTENANCE_MODE: 'error.system.maintenance_mode',

  // Social
  INVALID_PROVIDER: 'error.social.invalid_provider',
  PROVIDER_TOKEN_INVALID: 'error.social.provider_token_invalid',
  PROVIDER_API_ERROR: 'error.social.provider_api_error',
  ACCOUNT_LINKING_FAILED: 'error.social.account_linking_failed',
  SESSION_EXPIRED: 'error.social.session_expired',
  EMAIL_MISSING: 'error.social.email_missing',

  // Generic
  INVALID_JSON: 'error.generic.invalid_json',
  UNAUTHORIZED: 'error.generic.unauthorized',
  FORBIDDEN: 'error.generic.forbidden',
  NOT_FOUND: 'error.generic.not_found',
  BAD_REQUEST: 'error.generic.bad_request',
  OPERATION_FAILED: 'error.generic.operation_failed',
  ALREADY_IN_GAME: 'success.already_in_game',
};

// Combine all message keys
const MESSAGE_KEYS = {
  ...SUCCESS_MESSAGES,
  ...ERROR_MESSAGES,
};

module.exports = {
  SUCCESS_MESSAGES,
  ERROR_MESSAGES,
  MESSAGE_KEYS,
};

