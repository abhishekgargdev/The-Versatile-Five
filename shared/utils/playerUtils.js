const db = require('../database/dynamodb');
const { TABLE_NAMES } = require('../constants/gameConfig');

/**
 * Get player info with username from Users table
 * @param {array} players - Array of player objects with userId
 * @returns {Promise array} - Array of players with username added
 */
const getPlayersWithUsername = async (players) => {
  if (!players || players.length === 0) {
    return [];
  }
  
  const userIds = players.map(p => p.userId);
  const uniqueUserIds = [...new Set(userIds)];
  
  // Batch fetch users
  const usersPromises = uniqueUserIds.map(userId => 
    db.getItem(TABLE_NAMES.USERS, { userId })
  );
  const users = await Promise.all(usersPromises);
  
  // Create userId to username map
  const usernameMap = {};
  users.forEach(user => {
    if (user) {
      usernameMap[user.userId] = user.username;
    }
  });
  
  // Add username to each player
  return players.map(player => ({
    ...player,
    username: usernameMap[player.userId] || 'Unknown'
  }));
};

/**
 * Get username for a single userId
 * @param {string} userId - User ID
 * @returns {Promise string} - Username or 'Unknown'
 */
const getUsernameByUserId = async (userId) => {
  if (!userId) {
    return 'Unknown';
  }
  
  const user = await db.getItem(TABLE_NAMES.USERS, { userId });
  return user?.username || 'Unknown';
};

module.exports = {
  getPlayersWithUsername,
  getUsernameByUserId
};

