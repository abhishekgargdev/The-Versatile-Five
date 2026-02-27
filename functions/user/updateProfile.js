const db = require('../../shared/database/dynamodb');
const {
  authenticateRequest,
  checkUserStatus,
  updatePlayFabDisplayName,
  updatePlayFabAvatarUrl,
  updatePlayFabUserData,
} = require('../../shared/utils/auth');
const { validateSchema } = require('../../shared/utils/validation');
const {
  success, unauthorized, notFound, forbidden,
  validationError, error,
} = require('../../shared/utils/response');
const { profileUpdateSchema } = require('../../shared/database/schemas');
const { USER_ERRORS, AUTH_ERRORS, VALIDATION_ERRORS } = require('../../shared/constants/errorCodes');
const { TABLE_NAMES } = require('../../shared/constants/gameConfig');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');

// ─────────────────────────────────────────────────────────────────────────────
// Language string normalizer — "English" → "EN" etc.
// ─────────────────────────────────────────────────────────────────────────────
const langMap = {
  english: 'EN', arabic: 'AR', french: 'FR', spanish: 'ES',
  german: 'DE', portuguese: 'PT', turkish: 'TR',
};

const resolveLanguageCode = (lang = '') => {
  if (!lang) return null;
  if (lang.length <= 5 && lang === lang.toUpperCase()) return lang; // already "EN", "AR" etc.
  return langMap[lang.toLowerCase()] || lang.toUpperCase().slice(0, 5);
};

// ─────────────────────────────────────────────────────────────────────────────
// Sync changed fields back to PlayFab
// Only called when the user authenticated via PlayFab session ticket and
// at least one PlayFab-mirrored field was actually changed.
// Errors here are non-fatal — we log and continue since our DB is source of truth.
// ─────────────────────────────────────────────────────────────────────────────
const syncToPlayFab = async (playfabId, updateData, existingUser) => {
  if (!playfabId) return;

  const playfabSyncPromises = [];
  const customData = {};

  // displayName → PlayFab UpdateUserTitleDisplayName
  if (updateData.displayName && updateData.displayName !== existingUser.displayName) {
    playfabSyncPromises.push(
      updatePlayFabDisplayName(playfabId, updateData.displayName)
        .catch(err => console.warn(`PlayFab displayName sync failed: ${err.message}`))
    );
  }

  // avatarUrl → PlayFab UpdateAvatarUrl
  const newAvatar = updateData.avatarUrl ?? updateData.avatar;
  if (newAvatar && newAvatar !== existingUser.avatarUrl && newAvatar.startsWith('http')) {
    playfabSyncPromises.push(
      updatePlayFabAvatarUrl(playfabId, newAvatar)
        .catch(err => console.warn(`PlayFab avatarUrl sync failed: ${err.message}`))
    );
  }

  // These fields are mirrored as PlayFab custom user data
  if (updateData.region    !== undefined) customData.region    = updateData.region;
  if (updateData.language  !== undefined) customData.language  = updateData.language;
  if (updateData.gender    !== undefined) customData.gender    = String(updateData.gender);
  if (updateData.firstName !== undefined) customData.firstName = updateData.firstName;
  if (updateData.lastName  !== undefined) customData.lastName  = updateData.lastName;
  if (updateData.username  !== undefined) customData.username  = updateData.username;
  if (updateData.platform  !== undefined) customData.platform  = updateData.platform;

  // Sync settings and customizations as JSON blobs
  if (updateData.settings)       customData.settings       = JSON.stringify(updateData.settings);
  if (updateData.customizations) customData.customizations = JSON.stringify(updateData.customizations);

  if (Object.keys(customData).length > 0) {
    playfabSyncPromises.push(
      updatePlayFabUserData(playfabId, customData)
        .catch(err => console.warn(`PlayFab user data sync failed: ${err.message}`))
    );
  }

  // Fire all PlayFab updates in parallel — non-blocking for the response
  if (playfabSyncPromises.length > 0) {
    await Promise.allSettled(playfabSyncPromises);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Lambda handler
// ─────────────────────────────────────────────────────────────────────────────
const updateProfileHandler = async (event, context) => {
  try {
    console.log('Update profile request received');

    // ── 1. Authenticate — supports both JWT (Authorization header) and PlayFab (SessionTicket header) ──
    const auth = await authenticateRequest(event);
    if (!auth.isAuthenticated) {
      return unauthorized(auth.error, event);
    }

    const { userId } = auth.user;

    // ── 2. Fetch current user ──────────────────────────────────────────────────
    const existingUser = await db.getItem(TABLE_NAMES.USERS, { userId });

    if (!existingUser) {
      return notFound(MESSAGE_KEYS.USER_NOT_FOUND, event);
    }

    const statusCheck = checkUserStatus(existingUser);
    if (!statusCheck.isActive) {
      return statusCheck.errorCode === 'USER_012'
        ? forbidden(MESSAGE_KEYS.ACCOUNT_DELETED, event)
        : notFound(MESSAGE_KEYS.USER_NOT_FOUND, event);
    }

    // ── 3. Parse body ──────────────────────────────────────────────────────────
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

    // ── 4. Validate ────────────────────────────────────────────────────────────
    const validation = validateSchema(requestBody, profileUpdateSchema);
    if (!validation.isValid) {
      return validationError(MESSAGE_KEYS.VALIDATION_FAILED, validation.errors, event);
    }

    const updateData = validation.data;

    // Normalize language codes wherever they appear
    if (updateData.language)           updateData.language           = resolveLanguageCode(updateData.language);
    if (updateData.settings?.language) updateData.settings.language  = resolveLanguageCode(updateData.settings.language);
    if (updateData.preferences?.language) {
      updateData.preferences.language = resolveLanguageCode(updateData.preferences.language)?.toLowerCase();
    }

    if (Object.keys(updateData).length === 0) {
      return error(
        MESSAGE_KEYS.REQUIRED_FIELD_MISSING,
        VALIDATION_ERRORS.REQUIRED_FIELD_MISSING.statusCode,
        VALIDATION_ERRORS.REQUIRED_FIELD_MISSING.code,
        { hint: 'No updatable fields provided.' },
        event
      );
    }

    // ── 5. Username uniqueness check ───────────────────────────────────────────
    if (updateData.username && updateData.username !== existingUser.username) {
      const existingByUsername = await db.queryItems(
        TABLE_NAMES.USERS,
        'username = :username',
        { ':username': updateData.username },
        'UsernameIndex'
      );

      if (existingByUsername.length > 0) {
        return error(
          MESSAGE_KEYS.USERNAME_ALREADY_EXISTS,
          USER_ERRORS.USERNAME_ALREADY_EXISTS.statusCode,
          USER_ERRORS.USERNAME_ALREADY_EXISTS.code,
          null,
          event
        );
      }
    }

    // ── 6. Build DynamoDB update expression ────────────────────────────────────
    const updateExpressions      = [];
    const expressionAttrValues   = {};
    const expressionAttrNames    = {};

    // Helper to add a field to the update expression
    const addField = (dbKey, value, nameAlias = null) => {
      const alias = nameAlias || dbKey;
      const valKey = `:${dbKey.replace(/\./g, '_')}`;

      if (nameAlias) {
        // Reserved word — use expression attribute name
        updateExpressions.push(`#${alias} = ${valKey}`);
        expressionAttrNames[`#${alias}`] = dbKey;
      } else {
        updateExpressions.push(`${dbKey} = ${valKey}`);
      }
      expressionAttrValues[valKey] = value;
    };

    // ── Core identity ──────────────────────────────────────────────────────────
    if (updateData.username  !== undefined) addField('username',    updateData.username);
    if (updateData.firstName !== undefined) addField('firstName',   updateData.firstName);
    if (updateData.lastName  !== undefined) addField('lastName',    updateData.lastName);
    if (updateData.avatar    !== undefined) addField('avatar',      updateData.avatar);

    // ── Extended profile ───────────────────────────────────────────────────────
    if (updateData.displayName  !== undefined) addField('displayName',  updateData.displayName);
    if (updateData.gender       !== undefined) addField('gender',       updateData.gender);
    if (updateData.avatarUrl    !== undefined) addField('avatarUrl',    updateData.avatarUrl);
    if (updateData.region       !== undefined) addField('region',       updateData.region);
    if (updateData.language     !== undefined) addField('language',     updateData.language);
    if (updateData.deviceToken  !== undefined) addField('deviceToken',  updateData.deviceToken);
    if (updateData.platform     !== undefined) addField('platform',     updateData.platform);

    // ── Nested objects — merge with existing values ────────────────────────────
    if (updateData.customizations !== undefined) {
      addField('customizations', {
        ...(existingUser.customizations || {}),
        ...updateData.customizations,
      });
    }

    if (updateData.characters !== undefined) {
      addField('characters', {
        ...(existingUser.characters || {}),
        ...updateData.characters,
      });
    }

    if (updateData.settings !== undefined) {
      addField('settings', {
        ...(existingUser.settings || {}),
        ...updateData.settings,
      });
    }

    if (updateData.preferences !== undefined) {
      addField('preferences', {
        ...(existingUser.preferences || {}),
        ...updateData.preferences,
      });
    }

    if (updateExpressions.length === 0) {
      return error(
        MESSAGE_KEYS.REQUIRED_FIELD_MISSING,
        VALIDATION_ERRORS.REQUIRED_FIELD_MISSING.statusCode,
        VALIDATION_ERRORS.REQUIRED_FIELD_MISSING.code,
        { hint: 'No valid fields to update.' },
        event
      );
    }

    // Always update the timestamp
    updateExpressions.push('#updatedAt = :updatedAt');
    expressionAttrNames['#updatedAt']    = 'updatedAt';
    expressionAttrValues[':updatedAt']   = new Date().toISOString();

    const updateExpression = `SET ${updateExpressions.join(', ')}`;

    // ── 7. Persist to DynamoDB ─────────────────────────────────────────────────
    const updatedUser = await db.updateItem(
      TABLE_NAMES.USERS,
      { userId },
      updateExpression,
      expressionAttrValues,
      expressionAttrNames
    );

    // ── 8. Sync relevant fields back to PlayFab ────────────────────────────────
    // Resolve PlayFab ID from stored socialLogins — works regardless of auth method used
    const playfabId = existingUser.socialLogins?.playfab?.id || null;
    await syncToPlayFab(playfabId, updateData, existingUser);

    // ── 9. Build response ──────────────────────────────────────────────────────
    const responseData = {
      user: {
        // Core identity
        userId:         updatedUser.userId,
        email:          updatedUser.email,
        provider:       updatedUser.provider,
        username:       updatedUser.username,
        firstName:      updatedUser.firstName,
        lastName:       updatedUser.lastName,
        avatar:         updatedUser.avatar,
        isEmailVerified:updatedUser.isEmailVerified,
        // Extended profile
        displayName:    updatedUser.displayName,
        gender:         updatedUser.gender,
        avatarUrl:      updatedUser.avatarUrl,
        region:         updatedUser.region,
        language:       updatedUser.language,
        fives:          updatedUser.fives,
        isVIP:          updatedUser.isVIP,
        vipSince:       updatedUser.vipSince,
        badges:         updatedUser.badges,
        customizations: updatedUser.customizations,
        gifts:          updatedUser.gifts,
        loginStreak:    updatedUser.loginStreak,
        lastLoginAt:    updatedUser.lastLoginAt,
        createdAt:      updatedUser.createdAt,
        lastMatchId:    updatedUser.lastMatchId,
        status:         updatedUser.status,
        deviceToken:    updatedUser.deviceToken,
        platform:       updatedUser.platform,
        characters:     updatedUser.characters,
        settings:       updatedUser.settings,
        preferences:    updatedUser.preferences,
        updatedAt:      updatedUser.updatedAt,
      },
      // Inform client which fields were actually synced to PlayFab
      playfabSynced: playfabId ? true : false,
    };

    console.log(`Profile updated — userId: ${userId} | playfabSynced: ${!!playfabId}`);
    return success(responseData, MESSAGE_KEYS.PROFILE_UPDATED, 200, event);

  } catch (err) {
    console.error('Update profile error:', err);
    return error(
      MESSAGE_KEYS.PROFILE_UPDATE_FAILED,
      USER_ERRORS.PROFILE_UPDATE_FAILED.statusCode,
      USER_ERRORS.PROFILE_UPDATE_FAILED.code,
      null,
      event
    );
  }
};

exports.handler = withRateLimit(updateProfileHandler);

