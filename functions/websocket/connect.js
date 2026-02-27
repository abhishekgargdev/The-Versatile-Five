const AWS = require('aws-sdk');
const db = require('../../shared/database/dynamodb');
const { createWebSocketAuthContext } = require('../../shared/utils/auth');
const { websocket } = require('../../shared/utils/response');
const { TABLE_NAMES } = require('../../shared/constants/gameConfig');
const { WEBSOCKET_ERRORS } = require('../../shared/constants/errorCodes');

/**
 * Handle WebSocket connection
 * @param {object} event - Lambda event object
 * @param {object} context - Lambda context object
 * @returns {object} - Lambda response object
 */
exports.handler = async (event, context) => {
  try {
    console.log('WebSocket connect request received:', JSON.stringify(event, null, 2));

    const { connectionId } = event.requestContext;
    const { Authorization, authorization } = event.headers || {};
    
    // Extract token from query parameters or headers
    const token = event.queryStringParameters?.token || 
                  Authorization?.replace('Bearer ', '') || 
                  authorization?.replace('Bearer ', '');

    // Authenticate WebSocket connection
    const auth = createWebSocketAuthContext(token);
    
    if (!auth.isAuthenticated) {
      console.log('Unauthorized WebSocket connection attempt:', connectionId);
      return websocket(401, { message: 'Unauthorized' });
    }

    const { userId } = auth.user;

    // Get latest user data from database to ensure we have the current username
    const user = await db.getItem(TABLE_NAMES.USERS, { userId });
    
    if (!user) {
      console.log('User not found for WebSocket connection:', userId);
      return websocket(401, { message: 'User not found' });
    }

    const username = user.username;

    // Store connection information
    const connectionData = {
      connectionId,
      userId,
      username,
      status: 'connected',
      connectedAt: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
    };

    // Save connection to database
    await db.putItem(TABLE_NAMES.GAME_SESSIONS, connectionData);

    console.log(`WebSocket connection established for user ${userId} (${username}) with connectionId: ${connectionId}`);
    
    // Return successful connection response
    return websocket(200);

  } catch (error) {
    console.error('WebSocket connect error:', error);
    return websocket(500, { message: 'Internal server error' });
  }
}; 