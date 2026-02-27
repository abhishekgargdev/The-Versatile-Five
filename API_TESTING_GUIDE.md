# CINQ Backend API Testing Guide

## Base URL
```
https://1zlxdbcpak.execute-api.us-east-1.amazonaws.com/dev
```

## WebSocket URL
```
wss://kzwjl5axw0.execute-api.us-east-1.amazonaws.com/dev
```

---

## 🔐 Authentication Endpoints

### 1. Register User
**Method:** `POST`
**URL:** `{{base_url}}/auth/register`
**Headers:**
```
Content-Type: application/json
```
**Body (raw JSON):**
```json
{
  "email": "test@example.com",
  "password": "password123",
  "username": "testuser"
}
```

### 2. Login User
**Method:** `POST`
**URL:** `{{base_url}}/auth/login`
**Headers:**
```
Content-Type: application/json
```
**Body (raw JSON):**
```json
{
  "email": "test@example.com",
  "password": "password123"
}
```

### 3. Refresh Token
**Method:** `POST`
**URL:** `{{base_url}}/auth/refresh`
**Headers:**
```
Content-Type: application/json
```
**Body (raw JSON):**
```json
{
  "refreshToken": "your_refresh_token_here"
}
```

### 4. Social Login
**Method:** `POST`
**URL:** `{{base_url}}/auth/social`
**Headers:**
```
Content-Type: application/json
```
**Body (raw JSON):**
```json
{
  "provider": "google",
  "accessToken": "social_access_token",
  "email": "user@example.com",
  "name": "John Doe"
}
```

---

## 👤 User Management Endpoints

### 5. Get User Profile
**Method:** `GET`
**URL:** `{{base_url}}/user/profile`
**Headers:**
```
Content-Type: application/json
Authorization: Bearer {{jwt_token}}
```

### 6. Update User Profile
**Method:** `PUT`
**URL:** `{{base_url}}/user/profile`
**Headers:**
```
Content-Type: application/json
Authorization: Bearer {{jwt_token}}
```
**Body (raw JSON):**
```json
{
  "username": "newusername",
  "avatar": "avatar_url",
  "preferences": {
    "theme": "dark",
    "notifications": true
  }
}
```

### 7. Get User Stats
**Method:** `GET`
**URL:** `{{base_url}}/user/stats`
**Headers:**
```
Content-Type: application/json
Authorization: Bearer {{jwt_token}}
```

### 8. Claim Daily Reward
**Method:** `POST`
**URL:** `{{base_url}}/user/daily-reward`
**Headers:**
```
Content-Type: application/json
Authorization: Bearer {{jwt_token}}
```

---

## 🎮 Game Endpoints

### 9. Create Game
**Method:** `POST`
**URL:** `{{base_url}}/game/create`
**Headers:**
```
Content-Type: application/json
Authorization: Bearer {{jwt_token}}
```
**Body (raw JSON):**
```json
{
  "gameType": "multiplayer",
  "maxPlayers": 4,
  "isPrivate": false,
  "settings": {
    "turnTime": 30,
    "difficulty": "medium"
  }
}
```

### 10. Join Game
**Method:** `POST`
**URL:** `{{base_url}}/game/join`
**Headers:**
```
Content-Type: application/json
Authorization: Bearer {{jwt_token}}
```
**Body (raw JSON):**
```json
{
  "gameId": "game_id_here",
  "password": "optional_password"
}
```

### 11. Game Action
**Method:** `POST`
**URL:** `{{base_url}}/game/action`
**Headers:**
```
Content-Type: application/json
Authorization: Bearer {{jwt_token}}
```
**Body (raw JSON):**
```json
{
  "gameId": "game_id_here",
  "action": "play_card",
  "data": {
    "cardId": "card_123",
    "targetPlayer": "player_id"
  }
}
```

---

## 📝 Postman Setup Instructions

### Step 1: Create Environment Variables
1. Open Postman
2. Click on "Environments" in the left sidebar
3. Click "Create Environment"
4. Add these variables:
   - `base_url`: `https://1zlxdbcpak.execute-api.us-east-1.amazonaws.com/dev`
   - `jwt_token`: (leave empty, will be filled after login)
   - `refresh_token`: (leave empty, will be filled after login)

### Step 2: Test Flow
1. **Start with Registration/Login**
   - Use the register endpoint first
   - Then use login endpoint
   - Copy the JWT token from the response
   - Set it in your environment variable `jwt_token`

2. **Test Protected Endpoints**
   - Now you can test user profile, stats, and game endpoints
   - The `{{jwt_token}}` will be automatically replaced

### Step 3: Expected Response Format
Most endpoints return JSON in this format:
```json
{
  "success": true,
  "data": {
    // Response data here
  },
  "message": "Success message"
}
```

Error responses:
```json
{
  "success": false,
  "error": "Error message",
  "code": "ERROR_CODE"
}
```

---

## 🔗 Testing Order Recommendation

1. **POST** `/auth/register` - Create a user
2. **POST** `/auth/login` - Login and get JWT token
3. **GET** `/user/profile` - Test authenticated endpoint
4. **GET** `/user/stats` - Check user statistics
5. **POST** `/game/create` - Create a game
6. **POST** `/game/join` - Join the created game
7. **POST** `/user/daily-reward` - Test reward system

---

## 🚨 Common Issues & Solutions

### 401 Unauthorized
- Check if JWT token is included in Authorization header
- Verify token format: `Bearer your_jwt_token_here`
- Token might be expired, try logging in again

### 400 Bad Request
- Check request body format (must be valid JSON)
- Verify required fields are included
- Check Content-Type header

### 500 Internal Server Error
- Check CloudWatch logs for detailed error info
- Verify environment variables are set correctly

---

## 📊 WebSocket Testing

For WebSocket testing, you can use:
- **Postman WebSocket feature** (newer versions)
- **Browser console**
- **wscat tool**: `npm install -g wscat`

WebSocket URL: `wss://kzwjl5axw0.execute-api.us-east-1.amazonaws.com/dev` 