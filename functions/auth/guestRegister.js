const { v4: uuidv4 } = require('uuid');
const db = require('../../shared/database/dynamodb');
const { validateSchema } = require('../../shared/utils/validation');
const { validatePlayFabSessionTicket, generateTokenPair, checkUserStatus } = require('../../shared/utils/auth');
const { success, error, validationError, internalError } = require('../../shared/utils/response');
const { guestRegisterSchema } = require('../../shared/database/schemas');
const { TABLE_NAMES } = require('../../shared/constants/gameConfig');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');
const { USER_ERRORS, SOCIAL_ERRORS, VALIDATION_ERRORS } = require('../../shared/constants/errorCodes');



// ─────────────────────────────────────────────────────────────────────────────
// Normalize guest stats — take the higher value between local guest data
// and the system default so we never downgrade a real stat
// ─────────────────────────────────────────────────────────────────────────────
const mergeStats = (guestStats = {}, matchStats = {}) => {
  // matchStats may overlap with stats; pick the higher value per field
  const merged = { ...guestStats };

  const matchFields = ['gamesPlayed', 'gamesWon', 'gamesLost', 'winStreak', 'coinsWon', 'biggestCoinWin'];
  matchFields.forEach((field) => {
    if (matchStats[field] !== undefined) {
      merged[field] = Math.max(merged[field] ?? 0, matchStats[field]);
    }
  });

  // Protect system-controlled floor values
  merged.coins = Math.max(merged.coins ?? 1000, 1000);
  merged.level = Math.max(merged.level ?? 1, 1);

  return merged;
};

// ─────────────────────────────────────────────────────────────────────────────
// Normalize customizations — map guest client defaults to DB defaults
// ─────────────────────────────────────────────────────────────────────────────
const normalizeCustomizations = (customizations = {}) => ({
  avatarFrame: customizations.avatarFrame || 'default_frame',
  cardBack: customizations.cardBack && customizations.cardBack !== 'default'
    ? customizations.cardBack
    : 'classic_card',
  tableBackground: customizations.tableBackground && customizations.tableBackground !== 'default'
    ? customizations.tableBackground
    : 'standard_table',
});

// ─────────────────────────────────────────────────────────────────────────────
// Normalize characters — map guest client defaults to DB defaults
// ─────────────────────────────────────────────────────────────────────────────
const normalizeCharacters = (characters = {}) => {
  const defaultLocked = ['shadow_rogue', 'flame_archer', 'desert_raider', 'ice_mage', 'forest_guardian'];

  const current = characters.current && characters.current !== 'default'
    ? characters.current
    : 'default_warrior';

  const unlocked = Array.isArray(characters.unlocked) && characters.unlocked.length > 0
    ? characters.unlocked.map(c => (c === 'default' ? 'default_warrior' : c))
    : ['default_warrior'];

  const locked = Array.isArray(characters.locked) && characters.locked.length > 0
    ? characters.locked
    : defaultLocked.filter(c => !unlocked.includes(c));

  return { current, unlocked, locked };
};

// ─────────────────────────────────────────────────────────────────────────────
// Lambda handler
// ─────────────────────────────────────────────────────────────────────────────
const guestRegisterHandler = async (event, context) => {
  try {
    console.log('Guest registration request received');

    // ── 1. Parse body ──────────────────────────────────────────────────────────
    let requestBody;
    try {
      requestBody = JSON.parse(event.body);
    } catch {
      return error(
        MESSAGE_KEYS.INVALID_JSON,
        VALIDATION_ERRORS.INVALID_JSON.statusCode,
        VALIDATION_ERRORS.INVALID_JSON.code,
        null,
        event
      );
    }

    // ── 2. Validate schema ─────────────────────────────────────────────────────
    const validation = validateSchema(requestBody, guestRegisterSchema);
    if (!validation.isValid) {
      return validationError(MESSAGE_KEYS.VALIDATION_FAILED, validation.errors, event);
    }

    const { checksum: playfabSessionTicket, username, guestData } = validation.data;

    // Get username from root or guestData - prefer root level
    const resolvedUsername = username || guestData?.username;
    
    // If no username provided at all, return validation error
    if (!resolvedUsername) {
      return validationError(MESSAGE_KEYS.VALIDATION_FAILED, ['username is required'], event);
    }

    // ── 3. Check if username already exists ───────────────────────────────────
    const existingByUsername = await db.queryItems(
      TABLE_NAMES.USERS,
      'username = :username',
      { ':username': resolvedUsername },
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

    // ── 4. Verify PlayFab session ticket (checksum) ────────────────────────────
    let playfabData;
    try {
      playfabData = await validatePlayFabSessionTicket(playfabSessionTicket);
    } catch (pfError) {
      console.error('PlayFab validation failed:', pfError.message);
      return error(
        MESSAGE_KEYS.PROVIDER_TOKEN_INVALID,
        SOCIAL_ERRORS.PROVIDER_TOKEN_INVALID.statusCode,
        SOCIAL_ERRORS.PROVIDER_TOKEN_INVALID.code,
        null,
        event
      );
    }

    // ── 5. Check session ticket expiry ─────────────────────────────────────────
    const { UserInfo, IsSessionTicketExpired } = playfabData;

    if (IsSessionTicketExpired) {
      return error(
        MESSAGE_KEYS.SESSION_EXPIRED,
        SOCIAL_ERRORS.SESSION_EXPIRED.statusCode,
        SOCIAL_ERRORS.SESSION_EXPIRED.code,
        null,
        event
      );
    }

    // ── 6. Extract identity from PlayFab ───────────────────────────────────────
    const playfabId    = UserInfo.PlayFabId;
    const playfabEmail = UserInfo.PrivateInfo?.Email;
    const playfabName  = UserInfo.TitleInfo?.DisplayName || UserInfo.Username || null;

    if (!playfabEmail) {
      // PlayFab account exists but has no email — cannot create a proper account
      return error(
        MESSAGE_KEYS.EMAIL_MISSING,
        SOCIAL_ERRORS.EMAIL_MISSING.statusCode,
        SOCIAL_ERRORS.EMAIL_MISSING.code,
        null,
        event
      );
    }

    const normalizedEmail = playfabEmail.toLowerCase();

    // ── 7. Check if user already exists by email ───────────────────────────────
    const existingByEmail = await db.queryItems(
      TABLE_NAMES.USERS,
      'email = :email',
      { ':email': normalizedEmail },
      'EmailIndex'
    );

    if (existingByEmail.length > 0) {
      const existingUser = existingByEmail[0];
      const statusCheck  = checkUserStatus(existingUser);

      // Account exists but is deleted/banned — give a specific error
      if (!statusCheck.isActive) {
        return error(
          statusCheck.error,
          USER_ERRORS.ACCOUNT_DELETED.statusCode,
          statusCheck.errorCode,
          null,
          event
        );
      }

      // Active account already exists — user should use login instead
      return error(
        MESSAGE_KEYS.EMAIL_ALREADY_EXISTS,
        USER_ERRORS.EMAIL_ALREADY_EXISTS.statusCode,
        USER_ERRORS.EMAIL_ALREADY_EXISTS.code,
        {
          hint: 'An account with this email already exists. Please use the login endpoint instead.',
          existingProvider: existingUser.provider || 'unknown',
        },
        event
      );
    }

    // ── 8. Check if PlayFab ID is already linked to another account ────────────
    const existingByPlayfab = await db.scanItems(
      TABLE_NAMES.USERS,
      'socialLogins.playfab.id = :id',
      { ':id': playfabId }
    );

    if (existingByPlayfab.length > 0) {
      const linkedUser   = existingByPlayfab[0];
      const statusCheck  = checkUserStatus(linkedUser);

      if (!statusCheck.isActive) {
        return error(
          statusCheck.error,
          USER_ERRORS.ACCOUNT_DELETED.statusCode,
          statusCheck.errorCode,
          null,
          event
        );
      }

      return error(
        MESSAGE_KEYS.EMAIL_ALREADY_EXISTS,
        USER_ERRORS.EMAIL_ALREADY_EXISTS.statusCode,
        USER_ERRORS.EMAIL_ALREADY_EXISTS.code,
        {
          hint: 'This PlayFab account is already linked to an existing user. Please use the login endpoint.',
          existingProvider: linkedUser.provider || 'playfab',
        },
        event
      );
    }

    // ── 9. Build merged user data ──────────────────────────────────────────────
    const userId   = uuidv4();
    const now      = new Date().toISOString();

    // Derive name parts — prefer guestData firstName/lastName, then PlayFab name, then guestData displayName
    const resolvedFirstName = guestData?.firstName || playfabName?.split(' ')[0] || '';
    const resolvedLastName = guestData?.lastName || playfabName?.split(' ').slice(1).join(' ') || '';
    const resolvedDisplayName = guestData?.displayName || playfabName || 'Guest';

    // Determine provider from PlayFab's linked accounts if available
    // Default to 'playfab' since that's how the guest converted
    const provider = 'playfab';

    // Normalize guest-side values to DB-side values
    const normalizedCustomizations = normalizeCustomizations(guestData.customizations);
    const normalizedCharacters     = normalizeCharacters(guestData.characters);
    const mergedStats              = mergeStats(guestData.stats, guestData.matchStats);

    // Map guest language strings like "English" → "EN"
    const langMap = {
      english: 'EN', arabic: 'AR', french: 'FR', spanish: 'ES',
      german: 'DE', portuguese: 'PT', turkish: 'TR',
    };
    const resolvedLanguage = langMap[(guestData.language || '').toLowerCase()] || 'EN';

    // Resolve avatar: use guest avatarUrl if valid, otherwise generate a random one
    const resolvedAvatarUrl = guestData.avatarUrl && guestData.avatarUrl.startsWith('http')
      ? guestData.avatarUrl
      : `https://randomuser.me/api/portraits/men/${Math.floor(Math.random() * 99) + 1}.jpg`;

    // ── 10. Persist user (profile table) ───────────────────────────────────────
    const userData = {
      userId,
      email:       normalizedEmail,
      provider,
      displayName: resolvedDisplayName,
      gender:      guestData.gender ?? 0,
      avatarUrl:   resolvedAvatarUrl,
      region:      guestData.region || 'US',
      language:    resolvedLanguage,
      fives:       0.0,
      isVIP:       false,
      vipSince:    '',
      badges:      [],
      customizations: normalizedCustomizations,
      gifts:       { received: 0, sent: 0 },
      loginStreak: 0,
      lastLoginAt: now,
      createdAt:   now,
      lastMatchId: '',
      status:      'online',
      deviceToken: '',
      platform:    'unknown',
      characters:  normalizedCharacters,

      // Merge guest settings; the DB schema is the canonical shape
      settings: {
        language:               resolvedLanguage,
        vibration:              guestData.settings?.vibration              ?? false,
        matchingAnimation:      guestData.settings?.matchingAnimation      ?? false,
        isPrivateAccount:       guestData.settings?.isPrivateAccount       ?? false,
        removeFromFantasy:      guestData.settings?.removeFromFantasy      ?? true,
        removeFromLeaderboard:  guestData.settings?.removeFromLeaderboard  ?? true,
        allowSpectators:        guestData.settings?.allowSpectators        ?? true,
        hideGiftsReceived:      guestData.settings?.hideGiftsReceived      ?? true,
      },

      // Legacy / backward-compat fields
      username: resolvedUsername,
      passwordHash:     null,
      firstName:        resolvedFirstName,
      lastName:         resolvedLastName,
      avatar:           null,
      isEmailVerified:  true,   // PlayFab already verified the identity
      isActive:         true,
      socialLogins: {
        playfab: { id: playfabId, linkedAt: now },
      },
      preferences: {
        soundEnabled:  guestData.settings?.soundEnabled  ?? true,
        notifications: guestData.settings?.notifications ?? true,
        language:      resolvedLanguage.toLowerCase(),
      },
    };

    await db.putItem(TABLE_NAMES.USERS, userData);

    // ── 11. Persist user stats (game data table) ───────────────────────────────
    const userStats = {
      userId,
      gamesPlayed:       mergedStats.gamesPlayed       ?? 0,
      gamesWon:          mergedStats.gamesWon           ?? 0,
      gamesLost:         mergedStats.gamesLost          ?? 0,
      totalScore:        mergedStats.totalScore         ?? 0,
      bestScore:         mergedStats.bestScore          ?? 0,
      winStreak:         mergedStats.winStreak          ?? 0,
      longestWinStreak:  mergedStats.longestWinStreak   ?? 0,
      averageGameTime:   mergedStats.averageGameTime    ?? 0,
      totalPlayTime:     mergedStats.totalPlayTime      ?? 0,
      coins:             mergedStats.coins              ?? 1000,
      coinsWon:          mergedStats.coinsWon           ?? 0,
      biggestCoinWin:    mergedStats.biggestCoinWin     ?? 0,
      achievements:      [],
      level:             mergedStats.level              ?? 1,
      experience:        mergedStats.experience         ?? 0,
      createdAt:         now,
      updatedAt:         now,
    };

    await db.putItem(TABLE_NAMES.USER_STATS, userStats);

    // ── 12. Persist daily rewards ──────────────────────────────────────────────
    const lastClaimedDate = guestData.dailyRewards?.lastClaimedDate || null;

    const dailyRewards = {
      userId,
      lastClaimedDate:      lastClaimedDate || null,
      currentStreak:        guestData.dailyRewards?.currentStreak       ?? 0,
      totalRewardsClaimed:  guestData.dailyRewards?.totalRewardsClaimed ?? 0,
    };

    await db.putItem(TABLE_NAMES.DAILY_REWARDS, dailyRewards);

    // ── 13. Issue JWT tokens ───────────────────────────────────────────────────
    const tokens = generateTokenPair({
      userId,
      email:    userData.email,
      username: userData.username,
    });

    // ── 14. Build response (mirrors register.js / socialLogin.js shape) ────────
    const responseData = {
      user: {
        userId,
        email:          userData.email,
        provider:       userData.provider,
        displayName:    userData.displayName,
        gender:         userData.gender,
        avatarUrl:      userData.avatarUrl,
        region:         userData.region,
        language:       userData.language,
        fives:          userData.fives,
        isVIP:          userData.isVIP,
        vipSince:       userData.vipSince,
        badges:         userData.badges,
        customizations: userData.customizations,
        gifts:          userData.gifts,
        loginStreak:    userData.loginStreak,
        lastLoginAt:    userData.lastLoginAt,
        createdAt:      userData.createdAt,
        lastMatchId:    userData.lastMatchId,
        status:         userData.status,
        deviceToken:    userData.deviceToken,
        platform:       userData.platform,
        characters:     userData.characters,
        settings:       userData.settings,
        // Legacy fields
        username:        userData.username,
        firstName:       userData.firstName,
        lastName:        userData.lastName,
        avatar:          userData.avatar,
        isEmailVerified: userData.isEmailVerified,
        preferences:     userData.preferences,
      },
      tokens,
      stats: {
        level:          userStats.level,
        experience:     userStats.experience,
        coins:          userStats.coins,
        gamesPlayed:    userStats.gamesPlayed,
        gamesWon:       userStats.gamesWon,
        gamesLost:      userStats.gamesLost,
        winStreak:      userStats.winStreak,
        coinsWon:       userStats.coinsWon,
        biggestCoinWin: userStats.biggestCoinWin,
      },
      isNewUser:  true,
      playfabId,
    };

    console.log(`Guest registration successful — userId: ${userId} | playfabId: ${playfabId} | email: ${normalizedEmail}`);
    return success(responseData, MESSAGE_KEYS.REGISTER_SUCCESSFUL, 201, event);

  } catch (err) {
    console.error('Guest registration error:', err);
    return internalError('FAILED_TO_REGISTER_GUEST', err, null, event);
  }
};

// Export handler with rate limiting
exports.handler = withRateLimit(guestRegisterHandler);