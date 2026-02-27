const db = require('../../shared/database/dynamodb');
const { authenticateRequest, comparePassword, hashPassword } = require('../../shared/utils/auth');
const { validateSchema } = require('../../shared/utils/validation');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const {
  success,
  error,
  unauthorized,
  notFound,
  validationError,
  internalError
} = require('../../shared/utils/response');

const { changePasswordSchema } = require('../../shared/database/schemas');
const { AUTH_ERRORS } = require('../../shared/constants/errorCodes');
const { TABLE_NAMES } = require('../../shared/constants/gameConfig');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');

/**
 * Change user password
 * POST /auth/change-password
 */
const changePasswordHandler = async (event) => {
  try {
    console.log('Change password request received');

    // ─────────────────────────────────────────
    // Authenticate User
    // ─────────────────────────────────────────
    const auth = await authenticateRequest(event);

    if (!auth.isAuthenticated) {
      return unauthorized(auth.error, event);
    }

    const { userId } = auth.user;

    // ─────────────────────────────────────────
    // Parse Request Body
    // ─────────────────────────────────────────
    if (!event.body) {
      return error(
        MESSAGE_KEYS.BAD_REQUEST,
        AUTH_ERRORS.MISSING_REQUEST_BODY.statusCode,
        AUTH_ERRORS.MISSING_REQUEST_BODY.code,
        null,
        event
      );
    }

    let requestBody;
    try {
      requestBody = JSON.parse(event.body);
    } catch {
      return error(
        MESSAGE_KEYS.INVALID_JSON,
        AUTH_ERRORS.INVALID_JSON.statusCode,
        AUTH_ERRORS.INVALID_JSON.code,
        null,
        event
      );
    }

    // ─────────────────────────────────────────
    //  Validate Schema
    // ─────────────────────────────────────────
    const validation = validateSchema(requestBody, changePasswordSchema);

    if (!validation.isValid) {
      return validationError(MESSAGE_KEYS.VALIDATION_FAILED, validation.errors, event);
    }

    const { currentPassword, newPassword } = validation.data;

    // ─────────────────────────────────────────
    //  Fetch User from DB
    // ─────────────────────────────────────────
    const user = await db.getItem(TABLE_NAMES.USERS, { userId });

    if (!user) {
      return notFound(MESSAGE_KEYS.USER_NOT_FOUND, event);
    }

    // ─────────────────────────────────────────
    //  Check Account Status
    // ─────────────────────────────────────────
    if (!user.isActive) {
      return error(
        MESSAGE_KEYS.ACCOUNT_DISABLED,
        AUTH_ERRORS.ACCOUNT_DISABLED.statusCode,
        AUTH_ERRORS.ACCOUNT_DISABLED.code,
        null,
        event
      );
    }

    // ─────────────────────────────────────────
    //  Determine Auth Type
    // ─────────────────────────────────────────
    const hasPassword = !!user.passwordHash;

    /*
      CASE A: User already has password (Email user OR social user who set password)
      → Must verify currentPassword
    */
    if (hasPassword) {

      if (!currentPassword) {
        return error(
          MESSAGE_KEYS.CURRENT_PASSWORD_REQUIRED,
          AUTH_ERRORS.CURRENT_PASSWORD_REQUIRED.statusCode,
          AUTH_ERRORS.CURRENT_PASSWORD_REQUIRED.code,
          null,
          event
        );
      }

      const isPasswordValid = await comparePassword(
        currentPassword,
        user.passwordHash
      );

      if (!isPasswordValid) {
        return error(
          MESSAGE_KEYS.CURRENT_PASSWORD_INVALID,
          AUTH_ERRORS.CURRENT_PASSWORD_INVALID.statusCode,
          AUTH_ERRORS.CURRENT_PASSWORD_INVALID.code,
          null,
          event
        );
      }

      // Prevent reusing same password
      const isSamePassword = await comparePassword(
        newPassword,
        user.passwordHash
      );

      if (isSamePassword) {
        return error(
          MESSAGE_KEYS.SAME_PASSWORD,
          AUTH_ERRORS.SAME_PASSWORD.statusCode,
          AUTH_ERRORS.SAME_PASSWORD.code,
          null,
          event
        );
      }
    }

    /*
      CASE B: Social login user without password
      → Allow setting password directly
    */

    // ─────────────────────────────────────────
    // Hash New Password
    // ─────────────────────────────────────────
    const newPasswordHash = await hashPassword(newPassword);

    // ─────────────────────────────────────────
    //  Update User Record
    // ─────────────────────────────────────────
    await db.updateItem(
      TABLE_NAMES.USERS,
      { userId },
      `
        SET passwordHash = :passwordHash,
            #updatedAt = :updatedAt
      `,
      {
        ':passwordHash': newPasswordHash,
        ':updatedAt': new Date().toISOString(),
      },
      { '#updatedAt': 'updatedAt' }
    );

    console.log('Password changed successfully for user:', userId);

    return success(null, MESSAGE_KEYS.PASSWORD_CHANGED, 200, event);

  } catch (err) {
    console.error('Change password error:', err);
    return internalError('FAILED_TO_CHANGE_PASSWORD', err, null, event);
  }
};

// Export handler with rate limiting
exports.handler = withRateLimit(changePasswordHandler);

