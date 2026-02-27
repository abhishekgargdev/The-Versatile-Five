// Unit tests for CINQ Card Game backend
const { isValidEmail, validatePasswordStrength, validateUsername } = require('../shared/utils/validation');
const { hashPassword, comparePassword, generateAccessToken, verifyAccessToken, checkUserStatus, authenticateRequest } = require('../shared/utils/auth');
const { success, error } = require('../shared/utils/response');
const { GAME_CONFIG, createDeck, shuffleDeck } = require('../shared/constants/gameConfig');

describe('Shared Utilities', () => {
  
  describe('Response Helper', () => {
    test('should create success response', () => {
      const result = success({ message: 'Test success' });
      
      expect(result.statusCode).toBe(200);
      expect(result.headers['Content-Type']).toBe('application/json');
      expect(JSON.parse(result.body).success).toBe(true);
      expect(JSON.parse(result.body).data.message).toBe('Test success');
    });

    test('should create error response', () => {
      const result = error('Test error', 400);
      
      expect(result.statusCode).toBe(400);
      expect(result.headers['Content-Type']).toBe('application/json');
      expect(JSON.parse(result.body).success).toBe(false);
      expect(JSON.parse(result.body).message).toBe('Test error');
    });
  });

  describe('Validation Helper', () => {
    test('should validate email format', () => {
      expect(isValidEmail('test@example.com')).toBe(true);
      expect(isValidEmail('invalid-email')).toBe(false);
      expect(isValidEmail('')).toBe(false);
    });

    test('should validate password strength', () => {
      const strongResult = validatePasswordStrength('StrongPass8$');
      expect(strongResult.isValid).toBe(true);
      
      const weakResult = validatePasswordStrength('weak');
      expect(weakResult.isValid).toBe(false);
      
      const emptyResult = validatePasswordStrength('');
      expect(emptyResult.isValid).toBe(false);
      
      expect(typeof strongResult.score).toBe('number');
      expect(Array.isArray(strongResult.feedback)).toBe(true);
    });

    test('should validate username format', () => {
      const validResult = validateUsername('validuser123');
      expect(validResult.isValid).toBe(true);
      
      const shortResult = validateUsername('ab');
      expect(shortResult.isValid).toBe(false);
      
      const spacesResult = validateUsername('user with spaces');
      expect(spacesResult.isValid).toBe(false);
    });
  });

  describe('Authentication Helper', () => {
    test('should hash and verify password', async () => {
      const password = 'TestPassword123!';
      const hashedPassword = await hashPassword(password);
      
      expect(hashedPassword).toBeDefined();
      expect(hashedPassword).not.toBe(password);
      
      const isValid = await comparePassword(password, hashedPassword);
      expect(isValid).toBe(true);
      
      const isInvalid = await comparePassword('wrongpassword', hashedPassword);
      expect(isInvalid).toBe(false);
    });

    test('should generate and verify JWT token', () => {
      const payload = { userId: 'test-user-id', email: 'test@example.com' };
      const token = generateAccessToken(payload);
      
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      
      const decoded = verifyAccessToken(token);
      expect(decoded.userId).toBe(payload.userId);
      expect(decoded.email).toBe(payload.email);
    });

    test('should reject invalid JWT token', () => {
      expect(() => verifyAccessToken('invalid-token')).toThrow();
    });

    test('checkUserStatus returns correct flags', () => {
      expect(checkUserStatus(null).isActive).toBe(false);
      expect(checkUserStatus({ isActive: true }).isActive).toBe(true);
      expect(checkUserStatus({ isActive: false }).isActive).toBe(false);
      expect(checkUserStatus({ isActive: true, isDeleted: true }).isActive).toBe(false);
    });
  });

  // ─── Session ticket authentication ────────────────────────────────────────
  // Strategy: mock the 'https' module so validatePlayFabSessionTicket's internal
  // HTTP call is intercepted regardless of how the function was imported/destructured.
  describe('session ticket authentication', () => {
    let auth;
    let db;
    let mockHttpsRequest;

    // Helper: make https.request emit a fake PlayFab response
    const mockPlayFabResponse = (responseData, statusCode = 200) => {
      const { EventEmitter } = require('events');

      const res = new EventEmitter();
      const req = new EventEmitter();
      req.write = jest.fn();
      req.end = jest.fn();
      req.setTimeout = jest.fn();
      req.destroy = jest.fn();

      mockHttpsRequest.mockImplementation((options, callback) => {
        callback(res);
        // Emit data and end asynchronously
        process.nextTick(() => {
          res.emit('data', JSON.stringify({
            code: statusCode,
            data: responseData,
          }));
          res.emit('end');
        });
        return req;
      });
    };

    const mockPlayFabError = (errorMessage) => {
      const { EventEmitter } = require('events');

      const res = new EventEmitter();
      const req = new EventEmitter();
      req.write = jest.fn();
      req.end = jest.fn();
      req.setTimeout = jest.fn();
      req.destroy = jest.fn();

      mockHttpsRequest.mockImplementation((options, callback) => {
        callback(res);
        process.nextTick(() => {
          res.emit('data', JSON.stringify({
            code: 400,
            errorMessage,
          }));
          res.emit('end');
        });
        return req;
      });
    };

    beforeAll(() => {
      // Set env vars required by validatePlayFabSessionTicket
      process.env.PLAYFAB_TITLE_ID = 'testTitle';
      process.env.PLAYFAB_SECRET_KEY = 'testSecret';
    });

    beforeEach(() => {
      jest.resetModules();
      // Mock https BEFORE requiring auth so the module picks up the mock
      const https = require('https');
      mockHttpsRequest = jest.spyOn(https, 'request');

      auth = require('../shared/utils/auth');
      db = require('../shared/database/dynamodb');
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    test('authenticateRequest returns false when no headers present', async () => {
      const res = await auth.authenticateRequest({ headers: {} });
      expect(res.isAuthenticated).toBe(false);
    });

    test('authenticateSessionTicket rejects missing ticket', async () => {
      const res = await auth.authenticateSessionTicket({ headers: {} });
      expect(res.isAuthenticated).toBe(false);
      expect(res.error).toContain('token_missing');
    });

    test('authenticateSessionTicket returns user when ticket valid', async () => {
      const dummyUser = {
        userId: 'u1',
        isActive: true,
        socialLogins: { playfab: { id: 'pf1' } },
      };

      mockPlayFabResponse({
        UserInfo: { PlayFabId: 'pf1' },
        IsSessionTicketExpired: false,
      });

      jest.spyOn(db, 'scanItems').mockResolvedValue([dummyUser]);

      const res = await auth.authenticateSessionTicket({
        headers: { sessionticket: 'foo' },
      });
      expect(res.isAuthenticated).toBe(true);
      expect(res.user).toBe(dummyUser);
    });

    test('authenticateSessionTicket fails when ticket is expired', async () => {
      mockPlayFabResponse({
        UserInfo: { PlayFabId: 'pf1' },
        IsSessionTicketExpired: true,
      });

      const res = await auth.authenticateSessionTicket({
        headers: { sessionticket: 'foo' },
      });
      expect(res.isAuthenticated).toBe(false);
      expect(res.error).toMatch(/token_expired/);
    });

    test('authenticateSessionTicket fails when playfab validation throws', async () => {
      mockPlayFabError('bad ticket');

      const res = await auth.authenticateSessionTicket({
        headers: { sessionticket: 'foo' },
      });
      expect(res.isAuthenticated).toBe(false);
      expect(res.error).toMatch(/token_invalid/);
    });

    test('authenticateSessionTicket fails when user not found', async () => {
      mockPlayFabResponse({
        UserInfo: { PlayFabId: 'pf2' },
        IsSessionTicketExpired: false,
      });

      jest.spyOn(db, 'scanItems').mockResolvedValue([]);

      const res = await auth.authenticateSessionTicket({
        headers: { sessionticket: 'foo' },
      });
      expect(res.isAuthenticated).toBe(false);
      expect(res.error).toMatch(/user_not_found/);
    });
  });

  describe('Game Configuration', () => {
    test('should have valid game constants', () => {
      expect(GAME_CONFIG.CARDS_PER_PLAYER).toBe(13);
      expect(GAME_CONFIG.MIN_PLAYERS).toBe(2);
      expect(GAME_CONFIG.MAX_PLAYERS).toBe(5);
      expect(GAME_CONFIG.TURN_TIMEOUT_SECONDS).toBeGreaterThan(0);
      expect(GAME_CONFIG.GAME_START_DELAY_SECONDS).toBeGreaterThan(0);
    });

    test('should generate valid deck', () => {
      const deck = createDeck();
      
      expect(Array.isArray(deck)).toBe(true);
      expect(deck.length).toBe(52);
      
      expect(deck[0]).toHaveProperty('suit');
      expect(deck[0]).toHaveProperty('value');
    });

    test('should shuffle deck randomly', () => {
      const originalDeck = createDeck();
      const deck1 = shuffleDeck(originalDeck);
      const deck2 = shuffleDeck(originalDeck);
      
      expect(deck1.length).toBe(deck2.length);
      expect(deck1.length).toBe(52);
      
      let identical = true;
      for (let i = 0; i < deck1.length; i++) {
        if (deck1[i].suit !== deck2[i].suit || deck1[i].value !== deck2[i].value) {
          identical = false;
          break;
        }
      }
      expect(identical).toBe(false);
    });

    test('should have valid scoring system', () => {
      expect(GAME_CONFIG.WINNING_SCORE).toBeGreaterThan(0);
      expect(GAME_CONFIG.PENALTY_SCORE).toBeGreaterThan(0);
      expect(GAME_CONFIG.BONUS_SCORE).toBeGreaterThan(0);
      expect(GAME_CONFIG.WINNING_SCORE).toBe(100);
    });
  });
});

// ─── Social login function ─────────────────────────────────────────────────
// Same https-mocking strategy so validatePlayFabSessionTicket inside
// socialLogin.js is intercepted correctly.
describe('Social login function', () => {
  let db;
  let socialLogin;
  let mockHttpsRequest;

  // ── helpers ──────────────────────────────────────────────────────────────
  const mockPlayFabResponse = (responseData) => {
    const { EventEmitter } = require('events');
    const res = new EventEmitter();
    const req = new EventEmitter();
    req.write = jest.fn();
    req.end = jest.fn();
    req.setTimeout = jest.fn();
    req.destroy = jest.fn();
    mockHttpsRequest.mockImplementation((options, callback) => {
      callback(res);
      process.nextTick(() => {
        res.emit('data', JSON.stringify({ code: 200, data: responseData }));
        res.emit('end');
      });
      return req;
    });
  };

  const mockPlayFabError = () => {
    const { EventEmitter } = require('events');
    const res = new EventEmitter();
    const req = new EventEmitter();
    req.write = jest.fn();
    req.end = jest.fn();
    req.setTimeout = jest.fn();
    req.destroy = jest.fn();
    mockHttpsRequest.mockImplementation((options, callback) => {
      callback(res);
      process.nextTick(() => {
        res.emit('data', JSON.stringify({ code: 400, errorMessage: 'invalid ticket' }));
        res.emit('end');
      });
      return req;
    });
  };

  // ── setup ─────────────────────────────────────────────────────────────────
  beforeAll(() => {
    process.env.PLAYFAB_TITLE_ID = 'testTitle';
    process.env.PLAYFAB_SECRET_KEY = 'testSecret';
    process.env.JWT_SECRET = 'test-jwt-secret-key';
    process.env.JWT_REFRESH_SECRET = 'test-jwt-refresh-secret-key';
  });

  beforeEach(() => {
    jest.resetModules();

    // 1. Re-register AWS SDK mock after resetModules wipes the registry
    jest.mock('aws-sdk', () => ({
      config: { update: jest.fn() },
      DynamoDB: {
        DocumentClient: jest.fn(() => ({
          get: jest.fn().mockReturnValue({ promise: jest.fn().mockResolvedValue({ Item: null }) }),
          put: jest.fn().mockReturnValue({ promise: jest.fn().mockResolvedValue({}) }),
          update: jest.fn().mockReturnValue({ promise: jest.fn().mockResolvedValue({ Attributes: {} }) }),
          delete: jest.fn().mockReturnValue({ promise: jest.fn().mockResolvedValue({}) }),
          query: jest.fn().mockReturnValue({ promise: jest.fn().mockResolvedValue({ Items: [] }) }),
          scan: jest.fn().mockReturnValue({ promise: jest.fn().mockResolvedValue({ Items: [] }) }),
        })),
      },
      ApiGatewayManagementApi: jest.fn(() => ({
        postToConnection: jest.fn().mockReturnValue({ promise: jest.fn().mockResolvedValue({}) }),
      })),
    }));

    // 2. Mock the ENTIRE auth module so socialLogin.js's destructured import
    //    receives our controlled validatePlayFabSessionTicket, not the real one.
    //    We keep real implementations for everything else (generateTokenPair etc.)
    //    by requiring the actual module and spreading it.
    jest.mock('../shared/utils/auth', () => {
      const actual = jest.requireActual('../shared/utils/auth');
      return {
        ...actual,
        // Replace only validatePlayFabSessionTicket with a jest.fn()
        // Individual tests will configure it via mockResolvedValue / mockRejectedValue
        validatePlayFabSessionTicket: jest.fn(),
      };
    });

    // 3. Spy on https so auth.js internal calls are also intercepted
    const https = require('https');
    mockHttpsRequest = jest.spyOn(https, 'request');

    // 4. Require modules AFTER all mocks are in place
    db = require('../shared/database/dynamodb');
    socialLogin = require('../functions/auth/socialLogin');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ── tests ─────────────────────────────────────────────────────────────────

  test('existing active user should be logged in and status set online', async () => {
    const auth = require('../shared/utils/auth');

    const existing = {
      userId: 'u123',
      email: 'test@ex.com',
      isActive: true,
      isDeleted: false,
      socialLogins: { playfab: { id: 'pf123' } },
      status: 'offline',
      username: 'tester',
      displayName: 'Tester',
      provider: 'playfab',
      gender: 1,
      avatarUrl: '',
      region: 'US',
      language: 'EN',
      fives: 0,
      isVIP: false,
      vipSince: '',
      badges: [],
      customizations: { avatarFrame: 'default_frame', cardBack: 'classic_card', tableBackground: 'standard_table' },
      gifts: { received: 0, sent: 0 },
      loginStreak: 0,
      lastLoginAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      lastMatchId: '',
      deviceToken: '',
      platform: 'unknown',
      characters: { current: 'default_warrior', unlocked: ['default_warrior'], locked: [] },
      settings: { language: 'EN', vibration: false, matchingAnimation: false, isPrivateAccount: false,
        removeFromFantasy: true, removeFromLeaderboard: true, allowSpectators: true, hideGiftsReceived: true },
      firstName: 'Tester',
      lastName: '',
      avatar: null,
      isEmailVerified: true,
      preferences: { soundEnabled: true, notifications: true, language: 'en' },
    };

    // Configure the mocked validatePlayFabSessionTicket
    auth.validatePlayFabSessionTicket.mockResolvedValue({
      UserInfo: {
        PlayFabId: 'pf123',
        PrivateInfo: { Email: 'test@ex.com' },
        TitleInfo: { DisplayName: 'Tester' },
      },
      IsSessionTicketExpired: false,
    });

    jest.spyOn(db, 'queryItems').mockResolvedValue([existing]);
    jest.spyOn(db, 'updateItem').mockResolvedValue({ ...existing, status: 'online' });
    jest.spyOn(db, 'getItem').mockResolvedValue({
      level: 1, experience: 0, coins: 1000,
      gamesPlayed: 0, gamesWon: 0, gamesLost: 0,
      winStreak: 0, coinsWon: 0, biggestCoinWin: 0,
    });

    const event = { body: JSON.stringify({ playfabSessionTicket: 'valid-ticket-existing' }) };
    const res = await socialLogin.handler(event, {});
    const body = JSON.parse(res.body);

    expect(res.statusCode).toBe(200);
    expect(body.data.user.status).toBe('online');
    expect(body.data.isNewUser).toBe(false);
  });

  test('session ticket error returns 401', async () => {
    const auth = require('../shared/utils/auth');
    auth.validatePlayFabSessionTicket.mockRejectedValue(new Error('invalid ticket'));

    const event = { body: JSON.stringify({ playfabSessionTicket: 'bad-ticket' }) };
    const res = await socialLogin.handler(event, {});
    expect(res.statusCode).toBe(401);
  });

  test('new user registration flow creates account and returns isNewUser true', async () => {
    const auth = require('../shared/utils/auth');

    auth.validatePlayFabSessionTicket.mockResolvedValue({
      UserInfo: {
        PlayFabId: 'pf999',
        PrivateInfo: { Email: 'newuser@ex.com' },
        TitleInfo: { DisplayName: 'New User' },
        Username: 'newuser',
      },
      IsSessionTicketExpired: false,
    });

    // queryItems: first call = email lookup (returns []), subsequent = username collision check (returns [])
    jest.spyOn(db, 'queryItems').mockResolvedValue([]);
    jest.spyOn(db, 'putItem').mockResolvedValue({});
    jest.spyOn(db, 'updateItem').mockResolvedValue({});
    jest.spyOn(db, 'getItem').mockResolvedValue({
      level: 1, experience: 0, coins: 1000,
      gamesPlayed: 0, gamesWon: 0, gamesLost: 0,
      winStreak: 0, coinsWon: 0, biggestCoinWin: 0,
    });

    const event = { body: JSON.stringify({ playfabSessionTicket: 'new-user-ticket' }) };
    const res = await socialLogin.handler(event, {});
    const body = JSON.parse(res.body);

    expect(res.statusCode).toBe(200);
    expect(body.data.isNewUser).toBe(true);
    expect(body.data.user.status).toBe('online');
  });

  test('expired session ticket returns 401', async () => {
    const auth = require('../shared/utils/auth');

    auth.validatePlayFabSessionTicket.mockResolvedValue({
      UserInfo: { PlayFabId: 'pf1' },
      IsSessionTicketExpired: true,
    });

    const event = { body: JSON.stringify({ playfabSessionTicket: 'expired-ticket' }) };
    const res = await socialLogin.handler(event, {});
    expect(res.statusCode).toBe(401);
  });

  test('disabled user account returns 403', async () => {
    const auth = require('../shared/utils/auth');

    const disabledUser = {
      userId: 'u-disabled',
      email: 'disabled@ex.com',
      isActive: false,
      isDeleted: false,
      socialLogins: { playfab: { id: 'pf-disabled' } },
      username: 'disableduser',
    };

    auth.validatePlayFabSessionTicket.mockResolvedValue({
      UserInfo: {
        PlayFabId: 'pf-disabled',
        PrivateInfo: { Email: 'disabled@ex.com' },
        TitleInfo: { DisplayName: 'Disabled' },
      },
      IsSessionTicketExpired: false,
    });

    jest.spyOn(db, 'queryItems').mockResolvedValue([disabledUser]);

    const event = { body: JSON.stringify({ playfabSessionTicket: 'disabled-ticket' }) };
    const res = await socialLogin.handler(event, {});
    expect(res.statusCode).toBe(403);
  });

  test('missing email in playfab response returns 400', async () => {
    const auth = require('../shared/utils/auth');

    auth.validatePlayFabSessionTicket.mockResolvedValue({
      UserInfo: {
        PlayFabId: 'pf-noemail',
        PrivateInfo: {},           // no Email
        TitleInfo: { DisplayName: 'NoEmail' },
      },
      IsSessionTicketExpired: false,
    });

    // No clientEmail in body either
    const event = { body: JSON.stringify({ playfabSessionTicket: 'noemail-ticket' }) };
    const res = await socialLogin.handler(event, {});
    expect(res.statusCode).toBe(400);
  });
});

describe('Lambda Function Structure', () => {
  test('register function should be properly structured', () => {
    const registerHandler = require('../functions/auth/register');
    expect(typeof registerHandler.handler).toBe('function');
  });

  test('login function should be properly structured', () => {
    const loginHandler = require('../functions/auth/login');
    expect(typeof loginHandler.handler).toBe('function');
  });

  test('create game function should be properly structured', () => {
    const createGameHandler = require('../functions/game/createGame');
    expect(typeof createGameHandler.handler).toBe('function');
  });
});