const https = require('https');
const db = require('../../shared/database/dynamodb');
const { authenticateRequest } = require('../../shared/utils/auth');
const { success, error, unauthorized, notFound, internalError } = require('../../shared/utils/response');
const { USER_ERRORS } = require('../../shared/constants/errorCodes');
const { TABLE_NAMES } = require('../../shared/constants/gameConfig');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');

const PLAYFAB_TITLE_ID = process.env.PLAYFAB_TITLE_ID;
const PLAYFAB_SECRET_KEY = process.env.PLAYFAB_SECRET_KEY;

// ─────────────────────────────────────────────────────────────────────────────
// Call PlayFab Server/DeletePlayer API
// Docs: https://learn.microsoft.com/en-us/rest/api/playfab/server/account-management/delete-player
// Non-fatal: errors are logged but do not block local deletion.
// ─────────────────────────────────────────────────────────────────────────────
const deletePlayFabPlayer = (playfabId) => {
  return new Promise((resolve) => {
    if (!PLAYFAB_TITLE_ID || !PLAYFAB_SECRET_KEY) {
      console.warn('PlayFab env vars not set — skipping PlayFab account deletion.');
      return resolve({ skipped: true, playfabId });
    }

    const body = JSON.stringify({ PlayFabId: playfabId });

    const options = {
      hostname: `${PLAYFAB_TITLE_ID}.playfabapi.com`,
      path: '/Server/DeletePlayer',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SecretKey': PLAYFAB_SECRET_KEY,
        'Content-Length': Buffer.byteLength(body),
      },
    };

    const req = https.request(options, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(raw);
          if (parsed.code === 200) {
            resolve({ deleted: true, playfabId });
          } else {
            console.error('PlayFab DeletePlayer non-200:', parsed);
            resolve({ deleted: false, playfabId, reason: parsed.errorMessage });
          }
        } catch (e) {
          console.error('Failed to parse PlayFab DeletePlayer response:', e);
          resolve({ deleted: false, playfabId, reason: 'parse_error' });
        }
      });
    });

    req.on('error', (err) => {
      console.error('PlayFab DeletePlayer request error:', err.message);
      resolve({ deleted: false, playfabId, reason: err.message });
    });

    req.setTimeout(8000, () => {
      req.destroy();
      console.error('PlayFab DeletePlayer timed out for:', playfabId);
      resolve({ deleted: false, playfabId, reason: 'timeout' });
    });

    req.write(body);
    req.end();
  });
};

// ─────────────────────────────────────────────────────────────────────────────
// Soft-delete the DynamoDB user record
// Marks user as deleted while preserving data for:
// - Player support requests
// - Fraud investigations
// - Payment disputes
// - GDPR restore requests
// - Leaderboard integrity
// ─────────────────────────────────────────────────────────────────────────────
const softDeleteUser = async (userId, reason) => {
  const now = new Date().toISOString();

  await db.updateItem(
    TABLE_NAMES.USERS,
    { userId },
    'SET isDeleted = :isDeleted, isActive = :isActive, #status = :status, deletedAt = :deletedAt, deletionReason = :deletionReason, #updatedAt = :updatedAt',
    {
      ':isDeleted': true,
      ':isActive': false,
      ':status': 'deleted',
      ':deletedAt': now,
      ':deletionReason': reason || 'user_requested',
      ':updatedAt': now,
    },
    {
      '#status': 'status',
      '#updatedAt': 'updatedAt',
    },
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Cascade cleanup: Mark related data as deleted
// This ensures all user data is properly marked for cleanup
// ─────────────────────────────────────────────────────────────────────────────
const cascadeUserDataDeletion = async (userId) => {
  const now = new Date().toISOString();
  const results = {
    userStats: false,
    dailyRewards: false,
  };

  try {
    // Mark user stats as deleted
    const userStats = await db.getItem(TABLE_NAMES.USER_STATS, { userId });
    if (userStats) {
      await db.updateItem(
        TABLE_NAMES.USER_STATS,
        { userId },
        'SET isDeleted = :isDeleted',
        { ':isDeleted': true },
      );
      results.userStats = true;
    }
  } catch (err) {
    console.error('Error marking user stats as deleted:', err);
  }

  try {
    // Mark daily rewards as deleted
    const dailyRewards = await db.getItem(TABLE_NAMES.DAILY_REWARDS, { userId });
    if (dailyRewards) {
      await db.updateItem(
        TABLE_NAMES.DAILY_REWARDS,
        { userId },
        'SET isDeleted = :isDeleted',
        { ':isDeleted': true },
      );
      results.dailyRewards = true;
    }
  } catch (err) {
    console.error('Error marking daily rewards as deleted:', err);
  }

  return results;
};

/**
 * Delete user account (soft-delete) + Cascade cleanup
 * 
 * DELETE /user/account
 * Authorization: Bearer <accessToken>
 * 
 * No request body required.
 * 
 * Features:
 * - Soft delete (preserves data for support/compliance)
 * - Idempotent (safe to call multiple times)
 * - Rate limited (3/min IP, 5/hour user) via centralized middleware
 * - Cascade cleanup (marks stats & rewards as deleted)
 * 
 * Flow:
 *  1. Verify JWT + load user record
 *  2. Check rate limits (via centralized middleware)
 *  3. If already deleted (idempotent) → return success
 *  4. Soft-delete user record (isDeleted=true, isActive=false, deletedAt)
 *  5. Cascade delete related data (stats, daily rewards)
 *  6. Delete from PlayFab (non-fatal)
 *  7. Return success
 */
const deleteAccountHandler = async (event, context) => {
  try {

    // ── 1. Authenticate ────────────────────────────────────────────────────────
    const auth = await authenticateRequest(event);
    if (!auth.isAuthenticated) {
      return unauthorized(auth.error, event);
    }

    const { userId } = auth.user;

    // ── 2. Fetch user record ─────────────────────────────────────────────────
    const user = await db.getItem(TABLE_NAMES.USERS, { userId });

    if (!user) {
      return notFound(MESSAGE_KEYS.USER_NOT_FOUND, event);
    }

    // ── 5. Idempotency: Check if already deleted ─────────────────────────────
    if (user.isDeleted === true || user.isActive === false) {
      return success(
        {
          userId,
          alreadyDeleted: true,
          deletedAt: user.deletedAt || null,
        },
        MESSAGE_KEYS.ACCOUNT_DELETED,
        200,
        event
      );
    }

    // ── 6. Soft-delete local DynamoDB record ─────────────────────────────────
    await softDeleteUser(userId, 'user_requested');

    // ── 7. Cascade cleanup: Mark related data as deleted ──────────────────────
    const cascadeResults = await cascadeUserDataDeletion(userId);

    // ── 8. Delete from PlayFab (non-fatal) ───────────────────────────────────
    const playfabResults = [];
    const socialLogins = user.socialLogins || {};

    // Primary PlayFab ID
    if (socialLogins.playfab?.id) {
      const result = await deletePlayFabPlayer(socialLogins.playfab.id);
      playfabResults.push({ provider: 'playfab', ...result });
    }

    // Any OAuth providers that may have a separate PlayFab ID
    for (const provider of ['google', 'facebook', 'apple']) {
      const entry = socialLogins[provider];
      if (entry?.playfabId && entry.playfabId !== socialLogins.playfab?.id) {
        const result = await deletePlayFabPlayer(entry.playfabId);
        playfabResults.push({ provider, ...result });
      }
    }

 

    // ── 9. Respond ─────────────────────────────────────────────────────────────
    const responseData = {
      userId,
      deletedAt: new Date().toISOString(),
      cascadeCleanup: cascadeResults,
      playfabDeletion: playfabResults.length > 0 ? playfabResults : null,
    };

    return success(
      responseData,
      MESSAGE_KEYS.ACCOUNT_DELETED,
      200,
      event
    );

  } catch (err) {
    console.error('Delete account error:', err);
    return internalError('FAILED_TO_DELETE_ACCOUNT', err, null, event);
  }
};

// Export handler with rate limiting
exports.handler = withRateLimit(deleteAccountHandler);

