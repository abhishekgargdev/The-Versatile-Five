const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const https = require('https');
const db = require('../database/dynamodb');
const { USER_ERRORS, AUTH_ERRORS } = require('../constants/errorCodes');
const { MESSAGE_KEYS } = require('../constants/messages');
const { TABLE_NAMES } = require('../constants/gameConfig');

// PlayFab configuration (same as used in socialLogin)
const PLAYFAB_TITLE_ID = process.env.PLAYFAB_TITLE_ID;
const PLAYFAB_SECRET_KEY = process.env.PLAYFAB_SECRET_KEY;

/**
 * Authentication Utility
 * Provides JWT token generation, verification, and auth helpers
 */

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const JWT_EXPIRES_IN = '1h';
const JWT_REFRESH_EXPIRES_IN = '7d';

/**
 * Generate JWT access token
 * @param {object} payload - Token payload
 * @returns {string} - JWT token
 */
const generateAccessToken = (payload) => {
  if (!JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is not set');
  }

  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
    issuer: 'cinq-backend',
    audience: 'cinq-client',
  });
};

/**
 * Generate JWT refresh token
 * @param {object} payload - Token payload
 * @returns {string} - JWT refresh token
 */
const generateRefreshToken = (payload) => {
  if (!JWT_REFRESH_SECRET) {
    throw new Error('JWT_REFRESH_SECRET environment variable is not set');
  }

  return jwt.sign(payload, JWT_REFRESH_SECRET, {
    expiresIn: JWT_REFRESH_EXPIRES_IN,
    issuer: 'cinq-backend',
    audience: 'cinq-client',
  });
};

/**
 * Verify JWT access token
 * @param {string} token - JWT token to verify
 * @returns {object} - Decoded token payload
 */
const verifyAccessToken = (token) => {
  if (!JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is not set');
  }

  try {
    return jwt.verify(token, JWT_SECRET, {
      issuer: 'cinq-backend',
      audience: 'cinq-client',
    });
  } catch (error) {
    throw new Error('Invalid or expired access token');
  }
};

/**
 * Verify JWT refresh token
 * @param {string} token - JWT refresh token to verify
 * @returns {object} - Decoded token payload
 */
const verifyRefreshToken = (token) => {
  if (!JWT_REFRESH_SECRET) {
    throw new Error('JWT_REFRESH_SECRET environment variable is not set');
  }

  try {
    return jwt.verify(token, JWT_REFRESH_SECRET, {
      issuer: 'cinq-backend',
      audience: 'cinq-client',
    });
  } catch (error) {
    throw new Error('Invalid or expired refresh token');
  }
};

/**
 * Extract token from Authorization header
 * @param {string} authHeader - Authorization header value
 * @returns {string|null} - Extracted token or null
 */
const extractTokenFromHeader = (authHeader) => {
  if (!authHeader || typeof authHeader !== 'string') {
    return null;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }

  return parts[1];
};

/**
 * Hash password using bcrypt
 * @param {string} password - Plain text password
 * @returns {Promise<string>} - Hashed password
 */
const hashPassword = async (password) => {
  const saltRounds = 12;
  return await bcrypt.hash(password, saltRounds);
};

/**
 * Compare password with hash
 * @param {string} password - Plain text password
 * @param {string} hash - Hashed password
 * @returns {Promise<boolean>} - Password match result
 */
const comparePassword = async (password, hash) => {
  return await bcrypt.compare(password, hash);
};

/**
 * Generate secure random token
 * @param {number} length - Token length (default: 32)
 * @returns {string} - Random token
 */
const generateSecureToken = (length = 32) => {
  const crypto = require('crypto');
  return crypto.randomBytes(length).toString('hex');
};

/**
 * Middleware to authenticate requests
 * Supports both JWT access tokens (legacy) and PlayFab session tickets via header.
 * When a session ticket is present we validate it with PlayFab and lookup
 * the corresponding user record in DynamoDB, then run a status check.
 *
 * @param {object} event - Lambda event object
 * @returns {Promise<object>} - Authentication result
 */

/**
 * Validate a PlayFab session ticket using the Server API.
 * Returns the parsed data object if successful.
 * See: https://learn.microsoft.com/en-us/rest/api/playfab/server/authentication/authenticate-session-ticket
 *
 * @param {string} sessionTicket
 * @returns {Promise<object>} resolved data { UserInfo, IsSessionTicketExpired }
 */
const validatePlayFabSessionTicket = (sessionTicket) => {
  return new Promise((resolve, reject) => {
    if (!PLAYFAB_TITLE_ID || !PLAYFAB_SECRET_KEY) {
      return reject(new Error('PLAYFAB_TITLE_ID or PLAYFAB_SECRET_KEY env vars are missing'));
    }

    const body = JSON.stringify({ SessionTicket: sessionTicket });

    const options = {
      hostname: `${PLAYFAB_TITLE_ID}.playfabapi.com`,
      path: '/Server/AuthenticateSessionTicket',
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
          if (parsed.code === 200 && parsed.data) {
            resolve(parsed.data);
          } else {
            reject(new Error(parsed.errorMessage || `PlayFab error code ${parsed.code}`));
          }
        } catch (e) {
          reject(new Error('Failed to parse PlayFab response'));
        }
      });
    });

    req.on('error', reject);
    req.setTimeout(8000, () => {
      req.destroy();
      reject(new Error('PlayFab validation request timed out'));
    });

    req.write(body);
    req.end();
  });
};

/**
 * Authenticate a request using a PlayFab session ticket header.
 * - Validates ticket with PlayFab
 * - Looks up the corresponding user in DynamoDB (by playfab id)
 * - Checks user status
 *
 * @param {object} event - Lambda event object
 * @returns {Promise<object>} result { isAuthenticated, user, error, errorCode }
 */
const authenticateSessionTicket = async (event) => {
  const headerKeys = Object.keys(event.headers || {}).map(k => k.toLowerCase());
  const ticketKey = headerKeys.find(k => k === 'sessionticket' || k === 'x-session-ticket' || k === 'session-ticket');
  const ticket = ticketKey ? event.headers[ticketKey] || event.headers[ticketKey.toLowerCase()] : null;

  if (!ticket) {
    return { isAuthenticated: false, error: MESSAGE_KEYS.TOKEN_MISSING, errorCode: 'AUTH_004', user: null };
  }

  try {
    const playfabData = await validatePlayFabSessionTicket(ticket);
    const { UserInfo, IsSessionTicketExpired } = playfabData;
    if (IsSessionTicketExpired) {
      return { isAuthenticated: false, error: MESSAGE_KEYS.TOKEN_EXPIRED, errorCode: 'AUTH_002', user: null };
    }

    const playfabId = UserInfo.PlayFabId;

    // scan for user by nested socialLogins.playfab.id
    const users = await db.scanItems(
      TABLE_NAMES.USERS,
      'socialLogins.playfab.id = :id',
      { ':id': playfabId }
    );

    if (users.length === 0) {
      return { isAuthenticated: false, error: MESSAGE_KEYS.USER_NOT_FOUND, errorCode: 'USER_003', user: null };
    }

    const user = users[0];
    const statusCheck = checkUserStatus(user);
    if (!statusCheck.isActive) {
      return {
        isAuthenticated: false,
        error: MESSAGE_KEYS.ACCOUNT_DELETED,
        errorCode: statusCheck.errorCode,
        user: null,
      };
    }

    return { isAuthenticated: true, user };
  } catch (err) {
    return { isAuthenticated: false, error: MESSAGE_KEYS.TOKEN_INVALID, errorCode: 'AUTH_003', user: null };
  }
};

const authenticateRequest = async (event) => {
  // if client provided a PlayFab session ticket header use that path
  const headerKeys = Object.keys(event.headers || {}).map(k => k.toLowerCase());
  const sessionHeader = headerKeys.find(k => k === 'sessionticket' || k === 'x-session-ticket' || k === 'session-ticket');
  if (sessionHeader) {
    // delegate to helper that handles the async work
    return authenticateSessionTicket(event);
  }

  // otherwise fall back to legacy JWT behaviour
  try {
    const authHeader = event.headers?.Authorization || event.headers?.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      return {
        isAuthenticated: false,
        error: MESSAGE_KEYS.TOKEN_MISSING,
        errorCode: AUTH_ERRORS.TOKEN_MISSING.code,
        user: null,
      };
    }

    const decoded = verifyAccessToken(token);
    return {
      isAuthenticated: true,
      error: null,
      errorCode: null,
      user: decoded,
    };
  } catch (error) {
    return {
      isAuthenticated: false,
      error: MESSAGE_KEYS.TOKEN_INVALID,
      errorCode: AUTH_ERRORS.TOKEN_INVALID.code,
      user: null,
    };
  }
};

/**
 * Middleware to check if user account is active (not deleted)
 * Should be called after authenticateRequest
 * @param {object} user - User object from database
 * @returns {object} - Check result with error if deleted
 */
const checkUserStatus = (user) => {
  if (!user) {
    return {
      isActive: false,
      error: MESSAGE_KEYS.USER_NOT_FOUND,
      errorCode: 'USER_003',
    };
  }

  if (user.isDeleted === true || user.isActive === false) {
    return {
      isActive: false,
      error: MESSAGE_KEYS.ACCOUNT_DELETED,
      errorCode: 'USER_012',
    };
  }

  return {
    isActive: true,
    error: null,
    errorCode: null,
  };
};

/**
 * Generate token pair (access + refresh)
 * @param {object} user - User object
 * @returns {object} - Token pair
 */
const generateTokenPair = (user) => {
  const payload = {
    userId: user.userId,
    email: user.email,
    username: user.username,
  };

  return {
    accessToken: generateAccessToken(payload),
    refreshToken: generateRefreshToken({ userId: user.userId }),
    expiresIn: JWT_EXPIRES_IN,
    tokenType: 'Bearer',
  };
};

/**
 * Validate token permissions for specific actions
 * @param {object} user - Decoded user from token
 * @param {string} action - Action to validate
 * @param {object} resource - Resource being accessed
 * @returns {boolean} - Has permission
 */
const hasPermission = (user, action, resource = null) => {
  if (!user) {
    return false;
  }

  // Basic permission checks
  switch (action) {
    case 'read_profile':
    case 'update_profile':
    case 'read_stats':
      return user.userId === resource?.userId;

    case 'create_game':
    case 'join_game':
      return true; // All authenticated users can create/join games

    case 'manage_game':
      return user.userId === resource?.hostUserId;

    default:
      return false;
  }
};

/**
 * Create auth context for WebSocket connections
 * @param {string} token - JWT token
 * @returns {object} - Auth context
 */
const createWebSocketAuthContext = (token) => {
  try {
    if (!token) {
      return { isAuthenticated: false, user: null };
    }

    const decoded = verifyAccessToken(token);
    return {
      isAuthenticated: true,
      user: decoded,
    };
  } catch (error) {
    return {
      isAuthenticated: false,
      user: null,
      error: error.message,
    };
  }
};

/**
 * Generate password reset token
 * @param {string} userId - User ID
 * @returns {string} - Password reset token
 */
const generatePasswordResetToken = (userId) => {
  return jwt.sign(
    { userId, type: 'password-reset' },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
};

/**
 * Verify password reset token
 * @param {string} token - Password reset token
 * @returns {object} - Decoded token
 */
const verifyPasswordResetToken = (token) => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.type !== 'password-reset') {
      throw new Error('Invalid token type');
    }
    return decoded;
  } catch (error) {
    throw new Error('Invalid or expired password reset token');
  }
};

/**
 * Update a user's display name on PlayFab
 * @param {string} playfabId - PlayFab player ID
 * @param {string} displayName - New display name
 * @returns {Promise<object>}
 */
const updatePlayFabDisplayName = (playfabId, displayName) => {
  return new Promise((resolve, reject) => {
    if (!PLAYFAB_TITLE_ID || !PLAYFAB_SECRET_KEY) {
      return reject(new Error('PlayFab env vars missing'));
    }

    const body = JSON.stringify({
      PlayFabId: playfabId,
      DisplayName: displayName,
    });

    const options = {
      hostname: `${PLAYFAB_TITLE_ID}.playfabapi.com`,
      path: '/Server/UpdateUserTitleDisplayName',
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
            resolve(parsed.data);
          } else {
            reject(new Error(parsed.errorMessage || `PlayFab error ${parsed.code}`));
          }
        } catch (e) {
          reject(new Error('Failed to parse PlayFab response'));
        }
      });
    });

    req.on('error', reject);
    req.setTimeout(8000, () => { req.destroy(); reject(new Error('PlayFab request timed out')); });
    req.write(body);
    req.end();
  });
};

/**
 * Update a user's avatar URL on PlayFab
 * @param {string} playfabId - PlayFab player ID
 * @param {string} avatarUrl - New avatar URL
 * @returns {Promise<object>}
 */
const updatePlayFabAvatarUrl = (playfabId, avatarUrl) => {
  return new Promise((resolve, reject) => {
    if (!PLAYFAB_TITLE_ID || !PLAYFAB_SECRET_KEY) {
      return reject(new Error('PlayFab env vars missing'));
    }

    const body = JSON.stringify({
      PlayFabId: playfabId,
      ImageUrl: avatarUrl,
    });

    const options = {
      hostname: `${PLAYFAB_TITLE_ID}.playfabapi.com`,
      path: '/Server/UpdateAvatarUrl',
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
          // UpdateAvatarUrl returns 200 with empty data on success
          if (parsed.code === 200) {
            resolve(parsed.data || {});
          } else {
            reject(new Error(parsed.errorMessage || `PlayFab error ${parsed.code}`));
          }
        } catch (e) {
          reject(new Error('Failed to parse PlayFab response'));
        }
      });
    });

    req.on('error', reject);
    req.setTimeout(8000, () => { req.destroy(); reject(new Error('PlayFab request timed out')); });
    req.write(body);
    req.end();
  });
};

/**
 * Update custom key/value user data on PlayFab (title-specific data)
 * Use this for any extra fields you want mirrored in PlayFab
 * @param {string} playfabId - PlayFab player ID
 * @param {object} data - Key/value pairs to update (values must be strings)
 * @returns {Promise<object>}
 */
const updatePlayFabUserData = (playfabId, data) => {
  return new Promise((resolve, reject) => {
    if (!PLAYFAB_TITLE_ID || !PLAYFAB_SECRET_KEY) {
      return reject(new Error('PlayFab env vars missing'));
    }

    // PlayFab requires all values to be strings
    const stringifiedData = {};
    for (const [key, value] of Object.entries(data)) {
      stringifiedData[key] = typeof value === 'string' ? value : JSON.stringify(value);
    }

    const body = JSON.stringify({
      PlayFabId: playfabId,
      Data: stringifiedData,
    });

    const options = {
      hostname: `${PLAYFAB_TITLE_ID}.playfabapi.com`,
      path: '/Server/UpdateUserData',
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
            resolve(parsed.data);
          } else {
            reject(new Error(parsed.errorMessage || `PlayFab error ${parsed.code}`));
          }
        } catch (e) {
          reject(new Error('Failed to parse PlayFab response'));
        }
      });
    });

    req.on('error', reject);
    req.setTimeout(8000, () => { req.destroy(); reject(new Error('PlayFab request timed out')); });
    req.write(body);
    req.end();
  });
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  extractTokenFromHeader,
  hashPassword,
  comparePassword,
  generateSecureToken,
  authenticateRequest,
  authenticateSessionTicket,
  validatePlayFabSessionTicket,
  checkUserStatus,
  generateTokenPair,
  hasPermission,
  createWebSocketAuthContext,
  generatePasswordResetToken,
  verifyPasswordResetToken,
  updatePlayFabDisplayName,
  updatePlayFabAvatarUrl,
  updatePlayFabUserData,
};
