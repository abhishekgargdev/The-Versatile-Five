const { v4: uuidv4 } = require('uuid');
const db = require('../../shared/database/dynamodb');
const { validateSchema } = require('../../shared/utils/validation');
const { generateTokenPair, validatePlayFabSessionTicket, checkUserStatus } = require('../../shared/utils/auth');
const { success, error, validationError, internalError } = require('../../shared/utils/response');
const { socialLoginSchema } = require('../../shared/database/schemas');
const { SOCIAL_ERRORS, AUTH_ERRORS, VALIDATION_ERRORS, USER_ERRORS } = require('../../shared/constants/errorCodes');
const { SOCIAL_SUCCESS } = require('../../shared/constants/successMessages');
const { TABLE_NAMES } = require('../../shared/constants/gameConfig');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');

// ─────────────────────────────────────────────────────────────────────────────
// Generate a unique username, appending a counter if collisions exist
// ─────────────────────────────────────────────────────────────────────────────
const generateUniqueUsername = async (base) => {
  const clean = base.replace(/[^a-zA-Z0-9]/g, '') || 'user';
  let candidate = clean;
  let counter = 1;

  while (true) {
    const existing = await db.queryItems(
      TABLE_NAMES.USERS,
      'username = :username',
      { ':username': candidate },
      'UsernameIndex'
    );
    if (existing.length === 0) return candidate;
    candidate = `${clean}${counter++}`;
  }
};



// ─────────────────────────────────────────────────────────────────────────────
// Map language strings like "English" → "EN"
// ─────────────────────────────────────────────────────────────────────────────
const langMap = {
  english: 'EN', arabic: 'AR', french: 'FR', spanish: 'ES',
  german: 'DE', portuguese: 'PT', turkish: 'TR',
};

const resolveLanguageCode = (lang = '') => {
  if (!lang) return 'EN';
  // If it's already a short code like "EN", "AR" — keep it
  if (lang.length <= 5 && lang === lang.toUpperCase()) return lang;
  return langMap[lang.toLowerCase()] || 'EN';
};

// ─────────────────────────────────────────────────────────────────────────────
// Build a complete new user object with all default fields (profile only)
// ─────────────────────────────────────────────────────────────────────────────
const buildNewUser = ({
  userId, email, username, firstName, lastName,
  displayName, avatar, provider, playfabId, gender, region, language,
}) => {
  const now = new Date().toISOString();
  const resolvedLanguage = resolveLanguageCode(language);
  const resolvedAvatar = avatar && avatar.startsWith('http')
    ? avatar
    : `https://randomuser.me/api/portraits/men/${Math.floor(Math.random() * 99) + 1}.jpg`;

  return {
    // Core identity
    userId,
    email: email.toLowerCase(),
    provider,

    // Profile fields (game stats live in User Stats table)
    displayName: displayName || firstName || username || 'User',
    gender:      gender ?? 1,
    avatarUrl:   resolvedAvatar,
    region:      region || 'US',
    language:    resolvedLanguage,
    fives:       0.0,
    isVIP:       false,
    vipSince:    '',
    badges:      [],
    customizations: {
      avatarFrame:     'default_frame',
      cardBack:        'classic_card',
      tableBackground: 'standard_table',
    },
    gifts:       { received: 0, sent: 0 },
    loginStreak: 0,
    lastLoginAt: now,
    createdAt:   now,
    lastMatchId: '',
    status:      'online',
    deviceToken: '',
    platform:    'unknown',
    characters: {
      current:  'default_warrior',
      unlocked: ['default_warrior'],
      locked:   ['shadow_rogue', 'flame_archer', 'desert_raider', 'ice_mage', 'forest_guardian'],
    },
    settings: {
      language:              resolvedLanguage,
      vibration:             false,
      matchingAnimation:     false,
      isPrivateAccount:      false,
      removeFromFantasy:     true,
      removeFromLeaderboard: true,
      allowSpectators:       true,
      hideGiftsReceived:     true,
    },

    // Legacy / backward-compat fields
    username,
    passwordHash:     null,
    firstName:        firstName || '',
    lastName:         lastName  || '',
    avatar:           null,
    isEmailVerified:  true,   // PlayFab has already verified the identity
    isActive:         true,
    socialLogins: {
      playfab: { id: playfabId, linkedAt: now },
      ...(provider !== 'email' && provider !== 'playfab'
        ? { [provider]: { playfabId, linkedAt: now } }
        : {}),
    },
    preferences: { soundEnabled: true, notifications: true, language: resolvedLanguage.toLowerCase() },
  };
};

// ─────────────────────────────────────────────────────────────────────────────
// Lambda handler
// ─────────────────────────────────────────────────────────────────────────────
const socialLoginHandler = async (event, context) => {
  try {
    console.log('Social/PlayFab login request received');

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
    const validation = validateSchema(requestBody, socialLoginSchema);
    if (!validation.isValid) {
      return validationError(MESSAGE_KEYS.VALIDATION_FAILED, validation.errors, event);
    }

    const {
      playfabSessionTicket,
      provider,
      email: clientEmail,
      username: clientUsername,
      firstName,
      lastName,
      displayName: clientDisplayName,
      profilePicture,
      gender,
      region,
      language,
    } = validation.data;


    // ── 3. Verify PlayFab session ticket — token check ONLY ────────────────────
    // We use PlayFab solely to confirm this session ticket is valid and not expired.
    // No profile data is pulled from PlayFab; all identity data comes from the payload.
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

    // ── 4. Check ticket expiry ─────────────────────────────────────────────────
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

    // Extract only the PlayFab ID — used to link/update socialLogins in DB
    const playfabId = UserInfo.PlayFabId;
    // Email: pulled from PlayFab first (same as guestRegister), client value is fallback only
    const playfabEmail = UserInfo.PrivateInfo?.Email || clientEmail;

     if (!playfabEmail) {
      return error(
        MESSAGE_KEYS.EMAIL_MISSING,
        SOCIAL_ERRORS.EMAIL_MISSING.statusCode,
        SOCIAL_ERRORS.EMAIL_MISSING.code,
        null,
        event
      );
    }

    const normalizedEmail = playfabEmail.toLowerCase();

    // ── 5. Find or create user in DynamoDB by client-provided email ────────────
    const existingUsers = await db.queryItems(
      TABLE_NAMES.USERS,
      'email = :email',
      { ':email': normalizedEmail },
      'EmailIndex'
    );

    let user;
    let isNewUser = false;

    if (existingUsers.length > 0) {
      // ── LOGIN FLOW — user already has an account ─────────────────────────────
      user = existingUsers[0];

      const statusCheck = checkUserStatus(user);
      if (!statusCheck.isActive) {
        return error(
          statusCheck.error,
          USER_ERRORS.ACCOUNT_DELETED.statusCode,
          statusCheck.errorCode,
          null,
          event
        );
      }

      // Update socialLogins to link/refresh this PlayFab ID
      const socialLogins = user.socialLogins || {};
      socialLogins.playfab = { id: playfabId, linkedAt: new Date().toISOString() };
      if (provider !== 'email' && provider !== 'playfab') {
        socialLogins[provider] = { playfabId, linkedAt: new Date().toISOString() };
      }

      await db.updateItem(
        TABLE_NAMES.USERS,
        { userId: user.userId },
        'SET socialLogins = :socialLogins, isEmailVerified = :verified, #status = :status, #updatedAt = :updatedAt',
        {
          ':socialLogins': socialLogins,
          ':verified':     true,
          ':status':       'online',
          ':updatedAt':    new Date().toISOString(),
        },
        { '#status': 'status', '#updatedAt': 'updatedAt' }
      );

      user.socialLogins    = socialLogins;
      user.isEmailVerified = true;
      user.status          = 'online';

    } else {
      // ── REGISTRATION FLOW — first time this email is seen ───────────────────
      isNewUser = true;

      // Resolve username: client-provided → email prefix → uniqueness-checked
      const baseUsername = clientUsername || normalizedEmail.split('@')[0];
      const username = clientUsername
        ? await (async () => {
            // If client provided a username, verify it's not taken
            const taken = await db.queryItems(
              TABLE_NAMES.USERS,
              'username = :username',
              { ':username': clientUsername },
              'UsernameIndex'
            );
            // If taken, fall back to auto-generate from email prefix
            return taken.length === 0 ? clientUsername : await generateUniqueUsername(normalizedEmail.split('@')[0]);
          })()
        : await generateUniqueUsername(baseUsername);

      const userId = uuidv4();

      user = buildNewUser({
        userId,
        email:       normalizedEmail,
        username,
        firstName:   firstName   || '',
        lastName:    lastName    || '',
        displayName: clientDisplayName || firstName || username,
        avatar:      profilePicture || null,
        provider,
        playfabId,
        gender:      gender  ?? 1,
        region:      region  || 'US',
        language:    language || 'EN',
      });

      await db.putItem(TABLE_NAMES.USERS, user);

      await db.putItem(TABLE_NAMES.USER_STATS, {
        userId,
        gamesPlayed: 0, gamesWon: 0, gamesLost: 0,
        totalScore: 0, bestScore: 0,
        winStreak: 0, longestWinStreak: 0,
        averageGameTime: 0, totalPlayTime: 0,
        coins: 1000, coinsWon: 0, biggestCoinWin: 0,
        achievements: [], level: 1, experience: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      await db.putItem(TABLE_NAMES.DAILY_REWARDS, {
        userId,
        lastClaimedDate:     null,
        currentStreak:       0,
        totalRewardsClaimed: 0,
      });
    }

    // ── 6. Final account status guard ─────────────────────────────────────────
    const finalStatus = checkUserStatus(user);
    if (!finalStatus.isActive) {
      return error(
        MESSAGE_KEYS.ACCOUNT_DISABLED,
        AUTH_ERRORS.ACCOUNT_DISABLED.statusCode,
        AUTH_ERRORS.ACCOUNT_DISABLED.code,
        null,
        event
      );
    }

    // ── 7. Fetch stats ─────────────────────────────────────────────────────────
    const userStats = await db.getItem(TABLE_NAMES.USER_STATS, { userId: user.userId });

    // ── 8. Issue JWT tokens ────────────────────────────────────────────────────
    const tokens = generateTokenPair({
      userId:   user.userId,
      email:    user.email,
      username: user.username,
    });

    // ── 9. Update last login timestamp ────────────────────────────────────────
    await db.updateItem(
      TABLE_NAMES.USERS,
      { userId: user.userId },
      'SET lastLoginAt = :lastLoginAt, #updatedAt = :updatedAt',
      {
        ':lastLoginAt': new Date().toISOString(),
        ':updatedAt':   new Date().toISOString(),
      },
      { '#updatedAt': 'updatedAt' }
    );

    // ── 10. Build response ─────────────────────────────────────────────────────
    const responseData = {
      user: {
        userId:         user.userId,
        email:          user.email,
        provider:       user.provider,
        displayName:    user.displayName,
        gender:         user.gender,
        avatarUrl:      user.avatarUrl,
        region:         user.region,
        language:       user.language,
        fives:          user.fives,
        isVIP:          user.isVIP,
        vipSince:       user.vipSince,
        badges:         user.badges,
        customizations: user.customizations,
        gifts:          user.gifts,
        loginStreak:    user.loginStreak,
        lastLoginAt:    new Date().toISOString(),
        createdAt:      user.createdAt,
        lastMatchId:    user.lastMatchId,
        status:         user.status,
        deviceToken:    user.deviceToken,
        platform:       user.platform,
        characters:     user.characters,
        settings:       user.settings,
        // Legacy fields
        username:        user.username,
        firstName:       user.firstName,
        lastName:        user.lastName,
        avatar:          user.avatar,
        isEmailVerified: user.isEmailVerified,
        preferences:     user.preferences,
      },
      tokens,
      stats: userStats ? {
        level:          userStats.level,
        experience:     userStats.experience,
        coins:          userStats.coins,
        gamesPlayed:    userStats.gamesPlayed,
        gamesWon:       userStats.gamesWon,
        gamesLost:      userStats.gamesLost,
        winStreak:      userStats.winStreak,
        coinsWon:       userStats.coinsWon,
        biggestCoinWin: userStats.biggestCoinWin,
      } : {
        level: 1, experience: 0, coins: 1000,
        gamesPlayed: 0, gamesWon: 0, gamesLost: 0,
        winStreak: 0, coinsWon: 0, biggestCoinWin: 0,
      },
      isNewUser,
      playfabId,
    };

    const message = isNewUser
      ? MESSAGE_KEYS.REGISTER_SUCCESSFUL
      : MESSAGE_KEYS.SOCIAL_LOGIN_SUCCESSFUL;

    console.log(`PlayFab auth OK — userId: ${user.userId} | playfabId: ${playfabId} | provider: ${provider} | newUser: ${isNewUser}`);
    return success(responseData, message, 200, event);

  } catch (err) {
    console.error('Social login error:', err);
    return internalError('FAILED_TO_SOCIAL_LOGIN', err, null, event);
  }
};

exports.handler = withRateLimit(socialLoginHandler);

