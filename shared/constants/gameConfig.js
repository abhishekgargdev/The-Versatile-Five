/**
 * Game Configuration Constants
 * Contains all game-related constants and configurations
 */

// Game settings
const GAME_CONFIG = {
  // Player limits
  MIN_PLAYERS: 2,
  MAX_PLAYERS: 5,
  
  // Game timing
  TURN_TIMEOUT_SECONDS: 30,
  GAME_START_DELAY_SECONDS: 5,
  RECONNECTION_TIMEOUT_SECONDS: 60,
  
  // Card deck configuration
  TOTAL_CARDS: 52,
  CARDS_PER_PLAYER: 13,
  JOKERS_COUNT: 0, // CINQ doesn't use jokers
  
  // Scoring
  WINNING_SCORE: 100,
  PENALTY_SCORE: 10,
  BONUS_SCORE: 20,
  
  // Rounds
  MAX_ROUNDS: 5,
  DEFAULT_ROUNDS: 3,
};

// Card suits and values
const CARD_SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];
const CARD_VALUES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

// Card point values for scoring
const CARD_POINTS = {
  'A': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  'J': 11,
  'Q': 12,
  'K': 13,
};

// Game states
const GAME_STATES = {
  WAITING: 'waiting',
  STARTING: 'starting',
  IN_PROGRESS: 'in-progress',
  PAUSED: 'paused',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

// Player states
const PLAYER_STATES = {
  WAITING: 'waiting',
  READY: 'ready',
  PLAYING: 'playing',
  DISCONNECTED: 'disconnected',
  ELIMINATED: 'eliminated',
};

// Game actions
const GAME_ACTIONS = {
  DRAW_CARD: 'draw',
  DISCARD_CARD: 'discard',
  DECLARE_HAND: 'declare',
  PASS_TURN: 'pass',
  READY_UP: 'ready',
  LEAVE_GAME: 'leave',
};

// Valid card combinations for CINQ
const VALID_COMBINATIONS = {
  SET: 'set', // Same rank, different suits
  SEQUENCE: 'sequence', // Consecutive ranks, same suit
  CINQ: 'cinq', // Special CINQ combination
};

// Minimum cards required for valid combinations
const COMBINATION_REQUIREMENTS = {
  SET: 3, // Minimum 3 cards of same rank
  SEQUENCE: 3, // Minimum 3 consecutive cards
  CINQ: 5, // Exactly 5 cards for CINQ
};

// WebSocket message types
const WS_MESSAGE_TYPES = {
  // Connection
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  
  // Game management
  JOIN_GAME: 'join-game',
  LEAVE_GAME: 'leave-game',
  READY: 'ready',
  START_GAME: 'start-game',
  
  // Game actions
  GAME_ACTION: 'game-action',
  TURN_UPDATE: 'turn-update',
  GAME_UPDATE: 'game-update',
  GAME_END: 'game-end',
  
  // Communication
  CHAT: 'chat',
  NOTIFICATION: 'notification',
  ERROR: 'error',
};

// Achievement types
const ACHIEVEMENTS = {
  FIRST_WIN: {
    id: 'first_win',
    name: 'First Victory',
    description: 'Win your first game',
    points: 100,
  },
  WIN_STREAK_5: {
    id: 'win_streak_5',
    name: 'On Fire',
    description: 'Win 5 games in a row',
    points: 500,
  },
  WIN_STREAK_10: {
    id: 'win_streak_10',
    name: 'Unstoppable',
    description: 'Win 10 games in a row',
    points: 1000,
  },
  GAMES_PLAYED_10: {
    id: 'games_played_10',
    name: 'Getting Started',
    description: 'Play 10 games',
    points: 200,
  },
  GAMES_PLAYED_50: {
    id: 'games_played_50',
    name: 'Regular Player',
    description: 'Play 50 games',
    points: 500,
  },
  GAMES_PLAYED_100: {
    id: 'games_played_100',
    name: 'Veteran',
    description: 'Play 100 games',
    points: 1000,
  },
  PERFECT_GAME: {
    id: 'perfect_game',
    name: 'Flawless Victory',
    description: 'Win a game without any penalties',
    points: 300,
  },
  QUICK_WIN: {
    id: 'quick_win',
    name: 'Speed Demon',
    description: 'Win a game in under 5 minutes',
    points: 200,
  },
};

// Daily reward configuration
const DAILY_REWARDS = {
  BASE_REWARD: 100,
  STREAK_MULTIPLIER: 1.2,
  MAX_STREAK_BONUS: 500,
  REWARDS_BY_DAY: {
    1: 100,
    2: 120,
    3: 150,
    4: 180,
    5: 220,
    6: 250,
    7: 300, // Weekly bonus
  },
};

// User levels and experience
const LEVEL_CONFIG = {
  BASE_EXP: 1000,
  EXP_MULTIPLIER: 1.5,
  MAX_LEVEL: 100,
  EXP_REWARDS: {
    WIN: 100,
    LOSS: 25,
    DRAW: 50,
    PERFECT_GAME: 200,
    FIRST_PLACE: 150,
  },
};

// Rate limiting
const RATE_LIMITS = {
  AUTH: {
    LOGIN: { requests: 5, window: 300000 },
    REGISTER: { requests: 3, window: 300000 },
    REFRESH: { requests: 10, window: 300000 },
  },
  USER: {
    DELETE_ACCOUNT: { requests: 3, window: 60000 },
    DELETE_ACCOUNT_HOURLY: { requests: 5, window: 3600000 },
  },
  GAME: {
    CREATE: { requests: 10, window: 60000 },
    JOIN: { requests: 20, window: 60000 },
    ACTION: { requests: 60, window: 60000 },
  },
  GENERAL: {
    API: { requests: 100, window: 60000 },
  },
};

// Error retry configuration
const RETRY_CONFIG = {
  MAX_RETRIES: 3,
  RETRY_DELAY: 1000, // milliseconds
  EXPONENTIAL_BACKOFF: true,
};

// Database table names (will be overridden by environment variables)
const TABLE_NAMES = {
  USERS: process.env.USERS_TABLE || 'cinq-backend-users-dev',
  GAMES: process.env.GAMES_TABLE || 'cinq-backend-games-dev',
  GAME_SESSIONS: process.env.GAME_SESSIONS_TABLE || 'cinq-backend-game-sessions-dev',
  USER_STATS: process.env.USER_STATS_TABLE || 'cinq-backend-user-stats-dev',
  DAILY_REWARDS: process.env.DAILY_REWARDS_TABLE || 'cinq-backend-daily-rewards-dev',
  RATE_LIMITS: process.env.RATE_LIMITS_TABLE || 'cinq-backend-rate-limits-dev',
};

// Helper function to create a full deck of cards
const createDeck = () => {
  const deck = [];
  CARD_SUITS.forEach(suit => {
    CARD_VALUES.forEach(value => {
      deck.push({ suit, value });
    });
  });
  return deck;
};

// Helper function to shuffle deck
const shuffleDeck = (deck) => {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

// Helper function to deal cards to players
const dealCards = (deck, playerCount) => {
  const hands = Array(playerCount).fill().map(() => []);
  const shuffledDeck = shuffleDeck(deck);
  
  // Deal cards round-robin style
  for (let cardIndex = 0; cardIndex < GAME_CONFIG.CARDS_PER_PLAYER * playerCount; cardIndex++) {
    const playerIndex = cardIndex % playerCount;
    hands[playerIndex].push(shuffledDeck[cardIndex]);
  }
  
  return {
    hands,
    remainingDeck: shuffledDeck.slice(GAME_CONFIG.CARDS_PER_PLAYER * playerCount),
  };
};

module.exports = {
  GAME_CONFIG,
  CARD_SUITS,
  CARD_VALUES,
  CARD_POINTS,
  GAME_STATES,
  PLAYER_STATES,
  GAME_ACTIONS,
  VALID_COMBINATIONS,
  COMBINATION_REQUIREMENTS,
  WS_MESSAGE_TYPES,
  ACHIEVEMENTS,
  DAILY_REWARDS,
  LEVEL_CONFIG,
  RATE_LIMITS,
  RETRY_CONFIG,
  TABLE_NAMES,
  createDeck,
  shuffleDeck,
  dealCards,
}; 