const db = require('../../shared/database/dynamodb');
const { authenticateRequest } = require('../../shared/utils/auth');
const { validateSchema } = require('../../shared/utils/validation');
const { success, unauthorized, notFound, error, internalError } = require('../../shared/utils/response');
const { getPlayersWithUsername, getUsernameByUserId } = require('../../shared/utils/playerUtils');
const { gameActionSchema } = require('../../shared/database/schemas');
const { 
  TABLE_NAMES, 
  GAME_STATES, 
  GAME_ACTIONS,
  GAME_CONFIG,
  createDeck,
  shuffleDeck,
  dealCards,
  CARD_POINTS,
  VALID_COMBINATIONS,
  COMBINATION_REQUIREMENTS
} = require('../../shared/constants/gameConfig');
const { GAME_ERRORS, AUTH_ERRORS } = require('../../shared/constants/errorCodes');
const { withRateLimit } = require('../../shared/middleware/rateLimiter');
const { MESSAGE_KEYS } = require('../../shared/constants/messages');

/**
 * Validate card combination (set or sequence)
 * @param {array} cards - Array of cards
 * @param {string} type - Type of combination ('set' or 'sequence')
 * @returns {boolean} - True if valid combination
 */
const validateCardCombination = (cards, type) => {
  if (!cards || cards.length < COMBINATION_REQUIREMENTS[type.toUpperCase()]) {
    return false;
  }

  if (type === VALID_COMBINATIONS.SET) {
    // All cards must have the same value but different suits
    const value = cards[0].value;
    const suits = new Set();
    
    for (const card of cards) {
      if (card.value !== value) {
        return false;
      }
      if (suits.has(card.suit)) {
        return false; // Duplicate suit
      }
      suits.add(card.suit);
    }
    
    return true;
  }

  if (type === VALID_COMBINATIONS.SEQUENCE) {
    // All cards must be consecutive and same suit
    const suit = cards[0].suit;
    const values = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    
    // Sort cards by value
    const sortedCards = cards.sort((a, b) => {
      return values.indexOf(a.value) - values.indexOf(b.value);
    });
    
    for (let i = 0; i < sortedCards.length; i++) {
      const card = sortedCards[i];
      
      if (card.suit !== suit) {
        return false;
      }
      
      if (i > 0) {
        const prevValueIndex = values.indexOf(sortedCards[i - 1].value);
        const currentValueIndex = values.indexOf(card.value);
        
        if (currentValueIndex !== prevValueIndex + 1) {
          return false;
        }
      }
    }
    
    return true;
  }

  return false;
};

/**
 * Calculate score for a hand of cards
 * @param {array} cards - Array of cards
 * @returns {number} - Total score
 */
const calculateScore = (cards) => {
  return cards.reduce((total, card) => total + CARD_POINTS[card.value], 0);
};

/**
 * Start the game (deal cards, initialize game state)
 * @param {object} game - Game object
 * @returns {object} - Updated game object
 */
const startGame = (game) => {
  const deck = createDeck();
  const shuffledDeck = shuffleDeck(deck);
  
  // Deal cards to players
  const { hands, remainingDeck } = dealCards(shuffledDeck, game.players.length);
  
  // Update players with their cards
  const updatedPlayers = game.players.map((player, index) => ({
    ...player,
    cards: hands[index],
    isReady: true, // All players are ready when game starts
  }));
  
  return {
    ...game,
    players: updatedPlayers,
    status: GAME_STATES.IN_PROGRESS,
    currentTurn: 0, // First player's turn
    gameState: {
      ...game.gameState,
      deck: remainingDeck,
      discardPile: [],
    },
    startedAt: new Date().toISOString(),
  };
};

/**
 * Process game action
 * @param {object} event - Lambda event object
 * @param {object} context - Lambda context object
 * @returns {object} - Lambda response object
 */
const gameActionHandler = async (event, context) => {
  try {
    console.log('Game action request received:', JSON.stringify(event, null, 2));

    // Authenticate request
    const auth = await authenticateRequest(event);
    if (!auth.isAuthenticated) {
      return unauthorized(auth.error, event);
    }

    const { userId } = auth.user;

    // Parse and validate request body
    let requestBody;
    try {
      requestBody = JSON.parse(event.body);
    } catch (parseError) {
      return error(
        MESSAGE_KEYS.INVALID_JSON,
        AUTH_ERRORS.INVALID_JSON.statusCode,
        AUTH_ERRORS.INVALID_JSON.code,
        null,
        event
      );
    }

    const validation = validateSchema(requestBody, gameActionSchema);
    if (!validation.isValid) {
      return error(
        MESSAGE_KEYS.VALIDATION_FAILED,
        GAME_ERRORS.INVALID_GAME_ACTION.statusCode,
        GAME_ERRORS.INVALID_GAME_ACTION.code,
        null,
        event
      );
    }

    const { gameId, action, card, declaration } = validation.data;

    // Get game from database
    const game = await db.getItem(TABLE_NAMES.GAMES, { gameId });

    if (!game) {
      return notFound(MESSAGE_KEYS.GAME_NOT_FOUND, event);
    }

    // Check if user is in the game
    const playerIndex = game.players.findIndex(player => player.userId === userId);
    if (playerIndex === -1) {
      return error(
        MESSAGE_KEYS.PLAYER_NOT_IN_GAME,
        GAME_ERRORS.PLAYER_NOT_IN_GAME.statusCode,
        GAME_ERRORS.PLAYER_NOT_IN_GAME.code,
        null,
        event
      );
    }

    const player = game.players[playerIndex];
    let updatedGame = { ...game };

    // Handle different actions based on game state
    switch (game.status) {
      case GAME_STATES.WAITING:
        // Handle ready/start actions
        if (action === GAME_ACTIONS.READY_UP) {
          updatedGame.players[playerIndex].isReady = true;
          
          // Check if all players are ready and minimum players met
          const allReady = updatedGame.players.every(p => p.isReady);
          const enoughPlayers = updatedGame.players.length >= GAME_CONFIG.MIN_PLAYERS;
          
          if (allReady && enoughPlayers) {
            // Start the game
            updatedGame = startGame(updatedGame);
          }
        } else {
          return error(
            MESSAGE_KEYS.INVALID_GAME_ACTION,
            GAME_ERRORS.INVALID_GAME_ACTION.statusCode,
            GAME_ERRORS.INVALID_GAME_ACTION.code,
            null,
            event
          );
        }
        break;

      case GAME_STATES.IN_PROGRESS:
        // Check if it's the player's turn
        if (game.currentTurn !== playerIndex) {
          return error(
            MESSAGE_KEYS.NOT_PLAYER_TURN,
            GAME_ERRORS.NOT_PLAYER_TURN.statusCode,
            GAME_ERRORS.NOT_PLAYER_TURN.code,
            null,
            event
          );
        }

        // Handle game actions
        switch (action) {
          case GAME_ACTIONS.DRAW_CARD:
            if (updatedGame.gameState.deck.length === 0) {
              return error(
                MESSAGE_KEYS.DECK_EMPTY,
                GAME_ERRORS.DECK_EMPTY.statusCode,
                GAME_ERRORS.DECK_EMPTY.code,
                null,
                event
              );
            }
            
            const drawnCard = updatedGame.gameState.deck.shift();
            updatedGame.players[playerIndex].cards.push(drawnCard);
            break;

          case GAME_ACTIONS.DISCARD_CARD:
            if (!card) {
              return error(
                MESSAGE_KEYS.CARD_REQUIRED,
                GAME_ERRORS.CARD_REQUIRED.statusCode,
                GAME_ERRORS.CARD_REQUIRED.code,
                null,
                event
              );
            }
            
            // Check if player has the card
            const cardIndex = player.cards.findIndex(c => c.suit === card.suit && c.value === card.value);
            if (cardIndex === -1) {
              return error(
                MESSAGE_KEYS.INVALID_CARD,
                GAME_ERRORS.INVALID_CARD.statusCode,
                GAME_ERRORS.INVALID_CARD.code,
                null,
                event
              );
            }
            
            // Remove card from player's hand and add to discard pile
            const discardedCard = updatedGame.players[playerIndex].cards.splice(cardIndex, 1)[0];
            updatedGame.gameState.discardPile.push(discardedCard);
            
            // Move to next player's turn
            updatedGame.currentTurn = (updatedGame.currentTurn + 1) % updatedGame.players.length;
            break;

          case GAME_ACTIONS.DECLARE_HAND:
            if (!declaration) {
              return error(
                MESSAGE_KEYS.DECLARATION_REQUIRED,
                GAME_ERRORS.DECLARATION_REQUIRED.statusCode,
                GAME_ERRORS.DECLARATION_REQUIRED.code,
                null,
                event
              );
            }
            
            // Validate card combination
            const isValidCombination = validateCardCombination(declaration.cards, declaration.type);
            if (!isValidCombination) {
              return error(
                MESSAGE_KEYS.INVALID_CARD_COMBINATION,
                GAME_ERRORS.INVALID_CARD_COMBINATION.statusCode,
                GAME_ERRORS.INVALID_CARD_COMBINATION.code,
                null,
                event
              );
            }
            
            // Check if player has all the declared cards
            for (const declaredCard of declaration.cards) {
              const hasCard = player.cards.some(c => c.suit === declaredCard.suit && c.value === declaredCard.value);
              if (!hasCard) {
                return error(
                  MESSAGE_KEYS.INVALID_CARD,
                  GAME_ERRORS.INVALID_CARD.statusCode,
                  GAME_ERRORS.INVALID_CARD.code,
                  null,
                  event
                );
              }
            }
            
            // Calculate score for the combination
            const combinationScore = calculateScore(declaration.cards);
            updatedGame.players[playerIndex].score += combinationScore;
            
            // Remove declared cards from player's hand
            for (const declaredCard of declaration.cards) {
              const cardIndex = updatedGame.players[playerIndex].cards.findIndex(
                c => c.suit === declaredCard.suit && c.value === declaredCard.value
              );
              if (cardIndex !== -1) {
                updatedGame.players[playerIndex].cards.splice(cardIndex, 1);
              }
            }
            
            // Check if player has won (no cards left)
            if (updatedGame.players[playerIndex].cards.length === 0) {
              updatedGame.status = GAME_STATES.COMPLETED;
              // Get username for winner
              const winnerUsername = await getUsernameByUserId(player.userId);
              updatedGame.winner = {
                userId: player.userId,
                username: winnerUsername,
                finalScore: updatedGame.players[playerIndex].score,
              };
              updatedGame.completedAt = new Date().toISOString();
            } else {
              // Move to next player's turn
              updatedGame.currentTurn = (updatedGame.currentTurn + 1) % updatedGame.players.length;
            }
            break;

          case GAME_ACTIONS.PASS_TURN:
            // Simply move to next player's turn
            updatedGame.currentTurn = (updatedGame.currentTurn + 1) % updatedGame.players.length;
            break;

          default:
            return error(
              MESSAGE_KEYS.INVALID_GAME_ACTION,
              GAME_ERRORS.INVALID_GAME_ACTION.statusCode,
              GAME_ERRORS.INVALID_GAME_ACTION.code,
              null,
              event
            );
        }
        break;

      case GAME_STATES.COMPLETED:
        return error(
          MESSAGE_KEYS.GAME_ENDED,
          GAME_ERRORS.GAME_ENDED.statusCode,
          GAME_ERRORS.GAME_ENDED.code,
          null,
          event
        );

      default:
        return error(
          MESSAGE_KEYS.INVALID_GAME_STATE,
          GAME_ERRORS.INVALID_GAME_STATE.statusCode,
          GAME_ERRORS.INVALID_GAME_STATE.code,
          null,
          event
        );
    }

    // Update game in database
    const savedGame = await db.updateItem(
      TABLE_NAMES.GAMES,
      { gameId },
      'SET players = :players, #status = :status, currentTurn = :currentTurn, gameState = :gameState, startedAt = :startedAt, completedAt = :completedAt, winner = :winner, #updatedAt = :updatedAt',
      {
        ':players': updatedGame.players,
        ':status': updatedGame.status,
        ':currentTurn': updatedGame.currentTurn,
        ':gameState': updatedGame.gameState,
        ':startedAt': updatedGame.startedAt,
        ':completedAt': updatedGame.completedAt,
        ':winner': updatedGame.winner,
        ':updatedAt': new Date().toISOString(),
      },
      {
        '#status': 'status',
        '#updatedAt': 'updatedAt',
      }
    );

    // Get fresh usernames from Users table
    const playersWithUsername = await getPlayersWithUsername(savedGame.players);

    // Prepare response data (filter sensitive information)
    const currentPlayer = playersWithUsername[playerIndex];
    const responseData = {
      gameId: savedGame.gameId,
      status: savedGame.status,
      players: playersWithUsername.map((p, index) => ({
        userId: p.userId,
        username: p.username,
        isReady: p.isReady,
        score: p.score,
        cardCount: p.cards.length,
        cards: p.userId === userId ? p.cards : [], // Only show current player's cards
        isCurrentTurn: savedGame.currentTurn === index,
        isHost: p.userId === savedGame.hostUserId,
      })),
      currentTurn: savedGame.currentTurn,
      gameState: {
        deckCount: savedGame.gameState.deck.length,
        discardPile: savedGame.gameState.discardPile,
        currentRound: savedGame.gameState.currentRound,
        totalRounds: savedGame.gameState.totalRounds,
      },
      winner: savedGame.winner ? {
        ...savedGame.winner,
        username: playersWithUsername.find(p => p.userId === savedGame.winner?.userId)?.username || 'Unknown'
      } : null,
      actionPerformed: action,
      timestamp: new Date().toISOString(),
    };

    console.log(`Game action processed: ${action} by ${userId} in game ${gameId}`);
    return success(responseData, MESSAGE_KEYS.GAME_ACTION_PROCESSED, 200, event);

  } catch (err) {
    console.error('Game logic error:', err);
    return internalError('FAILED_TO_PROCESS_GAME_ACTION', err, null, event);
  }
};

// Export handler with rate limiting
exports.handler = withRateLimit(gameActionHandler);

