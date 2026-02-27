const db = require('../../shared/database/dynamodb');
const { verifyRefreshToken, generateTokenPair } = require('../../shared/utils/auth');
const { success, error, unauthorized, internalError } = require('../../shared/utils/response');
const { AUTH_ERRORS, USER_ERRORS } = require('../../shared/constants/errorCodes');
const { TABLE_NAMES } = require('../../shared/constants/gameConfig');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');

/**
 * Refresh access token using refresh token
 * @param {object} event - Lambda event object
 * @param {object} context - Lambda context object
 * @returns {object} - Lambda response object
 */
const refreshTokenHandler = async (event, context) => {
  try {
    console.log('Token refresh request received:', JSON.stringify(event, null, 2));

    // Parse request body
    let requestBody;
    try {
      requestBody = JSON.parse(event.body);
    } catch (parseError) {
      return error(
        MESSAGE_KEYS.INVALID_JSON,
        AUTH_ERRORS.INVALID_JSON.statusCode,
        AUTH_ERRORS.INVALID_JSON.code,
        null,
        event
      );
    }

    const { refreshToken } = requestBody;

    if (!refreshToken) {
      return error(
        MESSAGE_KEYS.REFRESH_TOKEN_REQUIRED,
        AUTH_ERRORS.REFRESH_TOKEN_REQUIRED.statusCode,
        AUTH_ERRORS.REFRESH_TOKEN_REQUIRED.code,
        null,
        event
      );
    }

    // Verify refresh token
    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch (tokenError) {
      return unauthorized(MESSAGE_KEYS.REFRESH_TOKEN_INVALID, event);
    }

    const { userId } = decoded;

    // Get user from database
    const user = await db.getItem(TABLE_NAMES.USERS, { userId });

    if (!user) {
      return error(
        MESSAGE_KEYS.USER_NOT_FOUND,
        USER_ERRORS.USER_NOT_FOUND.statusCode,
        USER_ERRORS.USER_NOT_FOUND.code,
        null,
        event
      );
    }

    // Check if account is active
    if (!user.isActive) {
      return error(
        MESSAGE_KEYS.ACCOUNT_DISABLED,
        AUTH_ERRORS.ACCOUNT_DISABLED.statusCode,
        AUTH_ERRORS.ACCOUNT_DISABLED.code,
        null,
        event
      );
    }

    // Generate new token pair
    const tokens = generateTokenPair({
      userId: user.userId,
      email: user.email,
      username: user.username,
    });

    // Update last activity
    await db.updateItem(
      TABLE_NAMES.USERS,
      { userId: user.userId },
      'SET lastActivityAt = :lastActivityAt, #updatedAt = :updatedAt',
      {
        ':lastActivityAt': new Date().toISOString(),
        ':updatedAt': new Date().toISOString(),
      },
      {
        '#updatedAt': 'updatedAt',
      }
    );

    // Prepare response data
    const responseData = {
      tokens,
      user: {
        userId: user.userId,
        email: user.email,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        avatar: user.avatar,
        isEmailVerified: user.isEmailVerified,
        preferences: user.preferences,
      },
    };

    console.log('Token refreshed successfully for user:', userId);
    return success(responseData, MESSAGE_KEYS.TOKEN_REFRESHED, 200, event);

  } catch (err) {
    console.error('Token refresh error:', err);
    return internalError('FAILED_TO_REFRESH_TOKEN', err, null, event);
  }
};

// Export handler with rate limiting
exports.handler = withRateLimit(refreshTokenHandler);

