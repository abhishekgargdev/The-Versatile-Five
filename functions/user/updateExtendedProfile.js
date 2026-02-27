const db = require('../../shared/database/dynamodb');
const { authenticateRequest, checkUserStatus } = require('../../shared/utils/auth');
const { validateSchema } = require('../../shared/utils/validation');
const { success, unauthorized, notFound, forbidden, validationError, error, internalError } = require('../../shared/utils/response');
const { extendedProfileUpdateSchema } = require('../../shared/database/schemas');
const { USER_ERRORS, AUTH_ERRORS, VALIDATION_ERRORS, INTERNAL_ERRORS } = require('../../shared/constants/errorCodes');
const { USER_PROFILE_SUCCESS } = require('../../shared/constants/successMessages');
const { TABLE_NAMES } = require('../../shared/constants/gameConfig');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');

/**
 * Update extended user profile properties
 * @param {object} event - Lambda event object
 * @param {object} context - Lambda context object
 * @returns {object} - Lambda response object
 */
const updateExtendedProfileHandler = async (event, context) => {
  try {
    console.log('Update extended profile request received:', JSON.stringify(event, null, 2));

    // Authenticate request
    const auth = await authenticateRequest(event);
    if (!auth.isAuthenticated) {
      return unauthorized(auth.error, event);
    }

    const { userId } = auth.user;

    // Get existing user
    const existingUser = await db.getItem(TABLE_NAMES.USERS, { userId });

    if (!existingUser) {
      return notFound(MESSAGE_KEYS.USER_NOT_FOUND, event);
    }

    // Check if user account is active (not deleted)
    const statusCheck = checkUserStatus(existingUser);
    if (!statusCheck.isActive) {
      if (statusCheck.errorCode === 'ACCOUNT_DELETED') {
        return forbidden(USER_ERRORS.ACCOUNT_DELETED.message, USER_ERRORS.ACCOUNT_DELETED.statusCode, USER_ERRORS.ACCOUNT_DELETED.code);
      }
      return notFound(USER_ERRORS.USER_NOT_FOUND.message, USER_ERRORS.USER_NOT_FOUND.code);
    }

    // Parse request body
    let requestBody;
    try {
      requestBody = JSON.parse(event.body);
    } catch (parseError) {
      return error(
        AUTH_ERRORS.INVALID_JSON.message,
        AUTH_ERRORS.INVALID_JSON.statusCode,
        AUTH_ERRORS.INVALID_JSON.code
      );
    }

    // Validate request data
    const validation = validateSchema(requestBody, extendedProfileUpdateSchema);
    if (!validation.isValid) {
      return error(
        VALIDATION_ERRORS.VALIDATION_FAILED.message,
        VALIDATION_ERRORS.VALIDATION_FAILED.statusCode,
        VALIDATION_ERRORS.VALIDATION_FAILED.code
      );
    }

    const updateData = validation.data;

    // Check if username is being updated and if it's available
    if (updateData.username && updateData.username !== existingUser.username) {
      const existingUserByUsername = await db.scanItems(
        TABLE_NAMES.USERS,
        'username = :username',
        { ':username': updateData.username }
      );

      if (existingUserByUsername.length > 0) {
        return error(
          MESSAGE_KEYS.USERNAME_ALREADY_EXISTS,
          USER_ERRORS.USERNAME_ALREADY_EXISTS.statusCode,
          USER_ERRORS.USERNAME_ALREADY_EXISTS.code,
          null,
          event
        );
      }
    }

    // Build update expression (profile only - no game stats)
    // Note: coins, level, xp, matchStats are managed in User Stats table
    const updateExpressions = [];
    const expressionAttributeValues = {};
    const expressionAttributeNames = {};

    // Handle new extended properties
    if (updateData.displayName !== undefined) {
      updateExpressions.push('displayName = :displayName');
      expressionAttributeValues[':displayName'] = updateData.displayName;
    }

    if (updateData.gender !== undefined) {
      updateExpressions.push('gender = :gender');
      expressionAttributeValues[':gender'] = updateData.gender;
    }

    if (updateData.avatarUrl !== undefined) {
      updateExpressions.push('avatarUrl = :avatarUrl');
      expressionAttributeValues[':avatarUrl'] = updateData.avatarUrl;
    }

    if (updateData.region !== undefined) {
      updateExpressions.push('region = :region');
      expressionAttributeValues[':region'] = updateData.region;
    }

    if (updateData.language !== undefined) {
      updateExpressions.push('language = :language');
      expressionAttributeValues[':language'] = updateData.language;
    }

    if (updateData.isVIP !== undefined) {
      updateExpressions.push('isVIP = :isVIP');
      expressionAttributeValues[':isVIP'] = updateData.isVIP;
    }

    if (updateData.vipSince !== undefined) {
      updateExpressions.push('vipSince = :vipSince');
      expressionAttributeValues[':vipSince'] = updateData.vipSince;
    }

    if (updateData.badges !== undefined) {
      updateExpressions.push('badges = :badges');
      expressionAttributeValues[':badges'] = updateData.badges;
    }

    if (updateData.customizations !== undefined) {
      updateExpressions.push('customizations = :customizations');
      expressionAttributeValues[':customizations'] = {
        ...existingUser.customizations,
        ...updateData.customizations,
      };
    }

    if (updateData.gifts !== undefined) {
      updateExpressions.push('gifts = :gifts');
      expressionAttributeValues[':gifts'] = {
        ...existingUser.gifts,
        ...updateData.gifts,
      };
    }

    // Note: matchStats is now managed in User Stats table, not here

    if (updateData.loginStreak !== undefined) {
      updateExpressions.push('loginStreak = :loginStreak');
      expressionAttributeValues[':loginStreak'] = updateData.loginStreak;
    }

    if (updateData.lastMatchId !== undefined) {
      updateExpressions.push('lastMatchId = :lastMatchId');
      expressionAttributeValues[':lastMatchId'] = updateData.lastMatchId;
    }

    if (updateData.status !== undefined) {
      updateExpressions.push('#status = :status');
      expressionAttributeValues[':status'] = updateData.status;
      expressionAttributeNames['#status'] = 'status';
    }

    if (updateData.deviceToken !== undefined) {
      updateExpressions.push('deviceToken = :deviceToken');
      expressionAttributeValues[':deviceToken'] = updateData.deviceToken;
    }

    if (updateData.platform !== undefined) {
      updateExpressions.push('platform = :platform');
      expressionAttributeValues[':platform'] = updateData.platform;
    }

    if (updateData.characters !== undefined) {
      updateExpressions.push('characters = :characters');
      expressionAttributeValues[':characters'] = {
        ...existingUser.characters,
        ...updateData.characters,
      };
    }

    if (updateData.settings !== undefined) {
      updateExpressions.push('settings = :settings');
      expressionAttributeValues[':settings'] = {
        ...existingUser.settings,
        ...updateData.settings,
      };
    }

    // Handle legacy fields
    if (updateData.username) {
      updateExpressions.push('username = :username');
      expressionAttributeValues[':username'] = updateData.username;
    }

    if (updateData.firstName !== undefined) {
      updateExpressions.push('firstName = :firstName');
      expressionAttributeValues[':firstName'] = updateData.firstName;
    }

    if (updateData.lastName !== undefined) {
      updateExpressions.push('lastName = :lastName');
      expressionAttributeValues[':lastName'] = updateData.lastName;
    }

    if (updateData.avatar !== undefined) {
      updateExpressions.push('avatar = :avatar');
      expressionAttributeValues[':avatar'] = updateData.avatar;
    }

    if (updateData.preferences) {
      updateExpressions.push('preferences = :preferences');
      expressionAttributeValues[':preferences'] = {
        ...existingUser.preferences,
        ...updateData.preferences,
      };
    }

    if (updateExpressions.length === 0) {
      return error(
        VALIDATION_ERRORS.REQUIRED_FIELD_MISSING.message,
        VALIDATION_ERRORS.REQUIRED_FIELD_MISSING.statusCode,
        VALIDATION_ERRORS.REQUIRED_FIELD_MISSING.code
      );
    }

    // Add updatedAt timestamp
    updateExpressions.push('#updatedAt = :updatedAt');
    expressionAttributeValues[':updatedAt'] = new Date().toISOString();
    expressionAttributeNames['#updatedAt'] = 'updatedAt';

    const updateExpression = `SET ${updateExpressions.join(', ')}`;

    // Update user in database
    const updatedUser = await db.updateItem(
      TABLE_NAMES.USERS,
      { userId },
      updateExpression,
      expressionAttributeValues,
      expressionAttributeNames
    );

    // Prepare response data with all user properties
    // Note: coins, level, xp, matchStats come from User Stats table
    const responseData = {
      user: {
        userId: updatedUser.userId,
        email: updatedUser.email,
        provider: updatedUser.provider || 'email',
        displayName: updatedUser.displayName || updatedUser.username,
        gender: updatedUser.gender || 1,
        avatarUrl: updatedUser.avatarUrl || updatedUser.avatar || '',
        region: updatedUser.region || 'US',
        language: updatedUser.language || 'EN',
        fives: updatedUser.fives || 0.0,
        isVIP: updatedUser.isVIP || false,
        vipSince: updatedUser.vipSince || '',
        badges: updatedUser.badges || [],
        customizations: updatedUser.customizations || {
          avatarFrame: 'default_frame',
          cardBack: 'classic_card',
          tableBackground: 'standard_table',
        },
        gifts: updatedUser.gifts || {
          received: 0,
          sent: 0,
        },
        loginStreak: updatedUser.loginStreak || 0,
        lastLoginAt: updatedUser.lastLoginAt,
        createdAt: updatedUser.createdAt,
        lastMatchId: updatedUser.lastMatchId || '',
        status: updatedUser.status || 'offline',
        deviceToken: updatedUser.deviceToken || '',
        platform: updatedUser.platform || 'unknown',
        characters: updatedUser.characters || {
          current: 'default_warrior',
          unlocked: ['default_warrior'],
          locked: [
            'shadow_rogue',
            'flame_archer',
            'desert_raider',
            'ice_mage',
            'forest_guardian'
          ],
        },
        settings: updatedUser.settings || {
          language: 'EN',
          vibration: false,
          matchingAnimation: false,
          isPrivateAccount: false,
          removeFromFantasy: true,
          removeFromLeaderboard: true,
          allowSpectators: true,
          hideGiftsReceived: true,
        },
        // Legacy fields
        username: updatedUser.username,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        avatar: updatedUser.avatar,
        isEmailVerified: updatedUser.isEmailVerified,
        preferences: updatedUser.preferences,
        lastActivityAt: updatedUser.lastActivityAt,
        updatedAt: updatedUser.updatedAt,
      },
    };

    console.log('Extended profile updated successfully for user:', userId);
    return success(responseData, MESSAGE_KEYS.EXTENDED_PROFILE_UPDATED, 200, event);

  } catch (err) {
    console.error('Update extended profile error:', err);
    return internalError('FAILED_TO_UPDATE_EXTENDED_PROFILE', err);
  }
};

// Export handler with rate limiting
exports.handler = withRateLimit(updateExtendedProfileHandler);

