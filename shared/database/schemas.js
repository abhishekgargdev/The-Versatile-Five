const Joi = require('joi');

// User Schema (Profile only - no game stats)
const userSchema = Joi.object({
  userId: Joi.string().required(),
  email: Joi.string().email().required(),
  provider: Joi.string().valid('email', 'google', 'facebook').default('email'),
  displayName: Joi.string().min(1).max(50).required(),
  gender: Joi.number().valid(0, 1, 2).default(1), // 0: not specified, 1: male, 2: female
  avatarUrl: Joi.string().uri().allow(''),
  region: Joi.string().max(10).default('US'),
  language: Joi.string().max(5).default('EN'),
  fives: Joi.number().min(0).default(0.0),
  isVIP: Joi.boolean().default(false),
  vipSince: Joi.string().isoDate().allow(''),
  badges: Joi.array().items(Joi.string()).default([]),
  customizations: Joi.object({
    avatarFrame: Joi.string().default('default_frame'),
    cardBack: Joi.string().default('classic_card'),
    tableBackground: Joi.string().default('standard_table'),
  }).default({
    avatarFrame: 'default_frame',
    cardBack: 'classic_card',
    tableBackground: 'standard_table',
  }),
  gifts: Joi.object({
    received: Joi.number().min(0).default(0),
    sent: Joi.number().min(0).default(0),
  }).default({
    received: 0,
    sent: 0,
  }),
  loginStreak: Joi.number().min(0).default(0),
  lastLoginAt: Joi.string().isoDate(),
  createdAt: Joi.string().isoDate(),
  lastMatchId: Joi.string().allow(''),
  status: Joi.string().valid('online', 'offline', 'away', 'busy').default('offline'),
  deviceToken: Joi.string().allow(''),
  platform: Joi.string().default('unknown'),
  characters: Joi.object({
    current: Joi.string().default('default_warrior'),
    unlocked: Joi.array().items(Joi.string()).default(['default_warrior']),
    locked: Joi.array().items(Joi.string()).default([
      'shadow_rogue',
      'flame_archer',
      'desert_raider',
      'ice_mage',
      'forest_guardian'
    ]),
  }).default({
    current: 'default_warrior',
    unlocked: ['default_warrior'],
    locked: [
      'shadow_rogue',
      'flame_archer',
      'desert_raider',
      'ice_mage',
      'forest_guardian'
    ],
  }),
  settings: Joi.object({
    language: Joi.string().max(5).default('EN'),
    vibration: Joi.boolean().default(false),
    matchingAnimation: Joi.boolean().default(false),
    isPrivateAccount: Joi.boolean().default(false),
    removeFromFantasy: Joi.boolean().default(true),
    removeFromLeaderboard: Joi.boolean().default(true),
    allowSpectators: Joi.boolean().default(true),
    hideGiftsReceived: Joi.boolean().default(true),
  }).default({
    language: 'EN',
    vibration: false,
    matchingAnimation: false,
    isPrivateAccount: false,
    removeFromFantasy: true,
    removeFromLeaderboard: true,
    allowSpectators: true,
    hideGiftsReceived: true,
  }),
  // Legacy fields for backward compatibility
  username: Joi.string().min(3).max(20),
  passwordHash: Joi.string().allow(null),
  firstName: Joi.string().min(1).max(50),
  lastName: Joi.string().min(1).max(50),
  avatar: Joi.string().uri(),
  isEmailVerified: Joi.boolean().default(false),
  isActive: Joi.boolean().default(true),
  socialLogins: Joi.object({
    playfab: Joi.object({ id: Joi.string(), linkedAt: Joi.string().isoDate() }),
    google: Joi.object({ playfabId: Joi.string(), linkedAt: Joi.string().isoDate() }),
    facebook: Joi.object({ playfabId: Joi.string(), linkedAt: Joi.string().isoDate() }),
    apple: Joi.object({ playfabId: Joi.string(), linkedAt: Joi.string().isoDate() }),
  }).default({}),
  preferences: Joi.object({
    soundEnabled: Joi.boolean().default(true),
    notifications: Joi.boolean().default(true),
    language: Joi.string().default('en'),
  }),
  updatedAt: Joi.string().isoDate(),
});

// Game Schema
const gameSchema = Joi.object({
  gameId: Joi.string().required(),
  hostUserId: Joi.string().required(),
  players: Joi.array().items(Joi.object({
    userId: Joi.string().required(),
    username: Joi.string().required(),
    connectionId: Joi.string(),
    isReady: Joi.boolean().default(false),
    score: Joi.number().default(0),
    cards: Joi.array().items(Joi.object({
      suit: Joi.string().valid('hearts', 'diamonds', 'clubs', 'spades').required(),
      value: Joi.string().valid('A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K').required(),
    })),
  })).min(2).max(5),
  status: Joi.string().valid('waiting', 'starting', 'in-progress', 'completed', 'cancelled').default('waiting'),
  currentTurn: Joi.number().default(0),
  gameSettings: Joi.object({
    maxPlayers: Joi.number().min(2).max(5).default(5),
    isPrivate: Joi.boolean().default(false),
    password: Joi.string().optional(),
    timeLimit: Joi.number().default(30), // seconds per turn
    betAmount: Joi.number().min(0).default(0), // Coin bet amount (0 = no bet)
  }),
  gameState: Joi.object({
    deck: Joi.array().items(Joi.object({
      suit: Joi.string().valid('hearts', 'diamonds', 'clubs', 'spades').required(),
      value: Joi.string().valid('A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K').required(),
    })),
    discardPile: Joi.array().items(Joi.object({
      suit: Joi.string().valid('hearts', 'diamonds', 'clubs', 'spades').required(),
      value: Joi.string().valid('A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K').required(),
    })),
    currentRound: Joi.number().default(1),
    totalRounds: Joi.number().default(5),
  }),
  winner: Joi.object({
    userId: Joi.string(),
    username: Joi.string(),
    finalScore: Joi.number(),
  }),
  startedAt: Joi.string().isoDate(),
  completedAt: Joi.string().isoDate(),
  createdAt: Joi.string().isoDate(),
  updatedAt: Joi.string().isoDate(),
});

// Game Session Schema (for WebSocket connections)
const gameSessionSchema = Joi.object({
  connectionId: Joi.string().required(),
  userId: Joi.string().required(),
  gameId: Joi.string().required(),
  username: Joi.string().required(),
  status: Joi.string().valid('connected', 'disconnected').default('connected'),
  lastActivity: Joi.string().isoDate(),
  createdAt: Joi.string().isoDate(),
  updatedAt: Joi.string().isoDate(),
});

// User Stats Schema (single source of truth for all game statistics)
const userStatsSchema = Joi.object({
  userId: Joi.string().required(),
  gamesPlayed: Joi.number().default(0),
  gamesWon: Joi.number().default(0),
  gamesLost: Joi.number().default(0),
  totalScore: Joi.number().default(0),
  bestScore: Joi.number().default(0),
  winStreak: Joi.number().default(0),
  longestWinStreak: Joi.number().default(0),
  averageGameTime: Joi.number().default(0),
  totalPlayTime: Joi.number().default(0),
  // Coin-related stats
  coins: Joi.number().default(1000), // Starting coins
  coinsWon: Joi.number().default(0), // Total coins won from games
  biggestCoinWin: Joi.number().default(0), // Biggest single win
  achievements: Joi.array().items(Joi.object({
    id: Joi.string().required(),
    name: Joi.string().required(),
    description: Joi.string(),
    unlockedAt: Joi.string().isoDate(),
  })),
  level: Joi.number().default(1),
  experience: Joi.number().default(0),
  createdAt: Joi.string().isoDate(),
  updatedAt: Joi.string().isoDate(),
});

// Daily Reward Schema
const dailyRewardSchema = Joi.object({
  userId: Joi.string().required(),
  lastClaimedDate: Joi.string().isoDate(),
  currentStreak: Joi.number().default(0),
  totalRewardsClaimed: Joi.number().default(0),
  createdAt: Joi.string().isoDate(),
  updatedAt: Joi.string().isoDate(),
});

// Guest Data Schema (for guest registration payload)
const guestDataSchema = Joi.object({
  username: Joi.string().min(3).max(20),
  firstName: Joi.string().min(1).max(50),
  lastName: Joi.string().min(1).max(50),
  displayName: Joi.string().min(1).max(50).default('Guest'),
  gender: Joi.number().valid(0, 1, 2).default(0),
  avatarUrl: Joi.string().uri().allow('').default(''),
  region: Joi.string().max(20).default('Unknown'),
  language: Joi.string().max(20).default('EN'),

  stats: Joi.object({
    gamesPlayed: Joi.number().min(0).default(0),
    gamesWon: Joi.number().min(0).default(0),
    gamesLost: Joi.number().min(0).default(0),
    totalScore: Joi.number().min(0).default(0),
    bestScore: Joi.number().min(0).default(0),
    winStreak: Joi.number().min(0).default(0),
    longestWinStreak: Joi.number().min(0).default(0),
    averageGameTime: Joi.number().min(0).default(0),
    totalPlayTime: Joi.number().min(0).default(0),
    coins: Joi.number().min(0).default(1000),
    coinsWon: Joi.number().min(0).default(0),
    biggestCoinWin: Joi.number().min(0).default(0),
    level: Joi.number().min(1).default(1),
    experience: Joi.number().min(0).default(0),
  }).default({}),

  customizations: Joi.object({
    avatarFrame: Joi.string().allow('').default('default_frame'),
    cardBack: Joi.string().allow('').default('classic_card'),
    tableBackground: Joi.string().allow('').default('standard_table'),
  }).default({}),

  characters: Joi.object({
    current: Joi.string().default('default_warrior'),
    unlocked: Joi.array().items(Joi.string()).default(['default_warrior']),
    locked: Joi.array().items(Joi.string()).default([
      'shadow_rogue', 'flame_archer', 'desert_raider', 'ice_mage', 'forest_guardian',
    ]),
  }).default({}),

  dailyRewards: Joi.object({
    currentStreak: Joi.number().min(0).default(0),
    lastClaimedDate: Joi.string().allow('', null).default(null),
    totalRewardsClaimed: Joi.number().min(0).default(0),
  }).default({}),

  settings: Joi.object({
    soundEnabled: Joi.boolean().default(true),
    notifications: Joi.boolean().default(true),
    language: Joi.string().default('EN'),
    vibration: Joi.boolean().default(false),
    matchingAnimation: Joi.boolean().default(false),
    isPrivateAccount: Joi.boolean().default(false),
    removeFromFantasy: Joi.boolean().default(true),
    removeFromLeaderboard: Joi.boolean().default(true),
    allowSpectators: Joi.boolean().default(true),
    hideGiftsReceived: Joi.boolean().default(true),
  }).default({}),

  matchStats: Joi.object({
    gamesPlayed: Joi.number().min(0).default(0),
    gamesWon: Joi.number().min(0).default(0),
    winStreak: Joi.number().min(0).default(0),
    gamesLost: Joi.number().min(0).default(0),
    coinsWon: Joi.number().min(0).default(0),
    biggestCoinWin: Joi.number().min(0).default(0),
  }).default({}),
});

// Guest Register Schema
const guestRegisterSchema = Joi.object({
  checksum: Joi.string().required(),
  guestData: guestDataSchema.default({}),
});

// Registration Schema
const registrationSchema = Joi.object({
  email: Joi.string().email().required(),
  username: Joi.string().min(3).max(20).required(),
  password: Joi.string().min(6).max(128).required(),
  firstName: Joi.string().min(1).max(50),
  lastName: Joi.string().min(1).max(50),
});

// Login Schema
const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

// Change Password Schema
const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().optional(),
  newPassword: Joi.string().min(6).max(128).required(),
});

// Social Login Schema
const socialLoginSchema = Joi.object({
  // PlayFab SessionTicket — used to verify account AND extract email from PlayFab
  playfabSessionTicket: Joi.string().required(),

  // Which OAuth provider the user authenticated with inside PlayFab
  provider: Joi.string()
    .valid('google', 'facebook', 'apple', 'email', 'playfab')
    .default('playfab'),

  // Optional client fallback if PlayFab doesn't return email (rare edge case)
  email: Joi.string().email().allow('', null),

  // Optional username — if not provided, derived from email prefix
  username: Joi.string().min(3).max(20).allow('', null),

  // Profile fields — client is source of truth for these
  firstName:      Joi.string().min(1).max(50).allow('', null),
  lastName:       Joi.string().min(1).max(50).allow('', null),
  displayName:    Joi.string().min(1).max(50).allow('', null),
  profilePicture: Joi.string().uri().allow('', null),
  gender:         Joi.number().valid(0, 1, 2).default(1),
  region:         Joi.string().max(10).default('US'),
  language:       Joi.string().max(20).default('EN'),
});

// Profile Update Schema
const profileUpdateSchema = Joi.object({

  // ── Core identity (legacy) ───────────────────────────────────────────────
  username:  Joi.string().min(3).max(20),
  firstName: Joi.string().min(1).max(50).allow(''),
  lastName:  Joi.string().min(1).max(50).allow(''),
  avatar:    Joi.string().uri().allow('', null),

  // ── Extended profile ─────────────────────────────────────────────────────
  displayName: Joi.string().min(1).max(50),
  gender:      Joi.number().valid(0, 1, 2),
  avatarUrl:   Joi.string().uri().allow('', null),
  region:      Joi.string().max(10),
  language:    Joi.string().max(20),     // accepts "EN" or "English" — normalized server-side
  deviceToken: Joi.string().allow(''),
  platform:    Joi.string().allow(''),

  // ── Customizations ───────────────────────────────────────────────────────
  customizations: Joi.object({
    avatarFrame:     Joi.string().allow(''),
    cardBack:        Joi.string().allow(''),
    tableBackground: Joi.string().allow(''),
  }),

  // ── Characters ───────────────────────────────────────────────────────────
  characters: Joi.object({
    current:  Joi.string(),
    unlocked: Joi.array().items(Joi.string()),
    locked:   Joi.array().items(Joi.string()),
  }),

  // ── Settings ─────────────────────────────────────────────────────────────
  settings: Joi.object({
    language:              Joi.string().max(20),
    vibration:             Joi.boolean(),
    matchingAnimation:     Joi.boolean(),
    isPrivateAccount:      Joi.boolean(),
    removeFromFantasy:     Joi.boolean(),
    removeFromLeaderboard: Joi.boolean(),
    allowSpectators:       Joi.boolean(),
    hideGiftsReceived:     Joi.boolean(),
  }),

  // ── Preferences (legacy) ─────────────────────────────────────────────────
  preferences: Joi.object({
    soundEnabled:  Joi.boolean(),
    notifications: Joi.boolean(),
    language:      Joi.string(),
  }),
});

// Extended Profile Update Schema for new properties
// Note: coins, level, xp, matchStats are managed in User Stats table, not here
const extendedProfileUpdateSchema = Joi.object({
  displayName: Joi.string().min(1).max(50),
  gender: Joi.number().valid(0, 1, 2),
  avatarUrl: Joi.string().uri().allow(''),
  region: Joi.string().max(10),
  language: Joi.string().max(5),
  isVIP: Joi.boolean(),
  vipSince: Joi.string().isoDate().allow(''),
  badges: Joi.array().items(Joi.string()),
  customizations: Joi.object({
    avatarFrame: Joi.string(),
    cardBack: Joi.string(),
    tableBackground: Joi.string(),
  }),
  gifts: Joi.object({
    received: Joi.number().min(0),
    sent: Joi.number().min(0),
  }),
  loginStreak: Joi.number().min(0),
  lastMatchId: Joi.string().allow(''),
  status: Joi.string().valid('online', 'offline', 'away', 'busy'),
  deviceToken: Joi.string().allow(''),
  platform: Joi.string(),
  characters: Joi.object({
    current: Joi.string(),
    unlocked: Joi.array().items(Joi.string()),
    locked: Joi.array().items(Joi.string()),
  }),
  settings: Joi.object({
    language: Joi.string().max(5),
    vibration: Joi.boolean(),
    matchingAnimation: Joi.boolean(),
    isPrivateAccount: Joi.boolean(),
    removeFromFantasy: Joi.boolean(),
    removeFromLeaderboard: Joi.boolean(),
    allowSpectators: Joi.boolean(),
    hideGiftsReceived: Joi.boolean(),
  }),
  // Legacy fields
  username: Joi.string().min(3).max(20),
  firstName: Joi.string().min(1).max(50),
  lastName: Joi.string().min(1).max(50),
  avatar: Joi.string().uri(),
  preferences: Joi.object({
    soundEnabled: Joi.boolean(),
    notifications: Joi.boolean(),
    language: Joi.string(),
  }),
});

// Game Action Schema
const gameActionSchema = Joi.object({
  gameId: Joi.string().required(),
  action: Joi.string().valid('draw', 'discard', 'declare', 'pass', 'ready').required(),
  card: Joi.object({
    suit: Joi.string().valid('hearts', 'diamonds', 'clubs', 'spades'),
    value: Joi.string().valid('A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'),
  }),
  declaration: Joi.object({
    type: Joi.string().valid('set', 'sequence'),
    cards: Joi.array().items(Joi.object({
      suit: Joi.string().valid('hearts', 'diamonds', 'clubs', 'spades').required(),
      value: Joi.string().valid('A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K').required(),
    })),
  }),
});

// WebSocket Message Schema
const websocketMessageSchema = Joi.object({
  action: Joi.string().valid('join-game', 'leave-game', 'ready', 'game-action', 'chat').required(),
  gameId: Joi.string(),
  data: Joi.object(),
});

module.exports = {
  userSchema,
  gameSchema,
  gameSessionSchema,
  userStatsSchema,
  dailyRewardSchema,
  registrationSchema,
  loginSchema,
  changePasswordSchema,
  socialLoginSchema,
  profileUpdateSchema,
  extendedProfileUpdateSchema,
  gameActionSchema,
  websocketMessageSchema,
  guestRegisterSchema,
  guestDataSchema,
};
