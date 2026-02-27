# User Properties API Guide

This guide covers the enhanced user properties system and the new API endpoints for managing extended user profiles.

## User Properties Structure

The user object now includes comprehensive properties for gaming, customization, and user preferences:

### Core Properties
- **userId**: Unique identifier for the user
- **email**: User's email address
- **provider**: Authentication provider (email, google, facebook)
- **displayName**: User's display name
- **gender**: Gender (0: not specified, 1: male, 2: female)
- **avatarUrl**: URL to user's avatar image
- **region**: User's region/country code
- **language**: User's preferred language

### Gaming Properties
- **level**: User's current level
- **xp**: Experience points
- **coins**: Available coins
- **fives**: Fives currency
- **isVIP**: VIP status
- **vipSince**: When VIP status was granted
- **badges**: Array of earned badges
- **loginStreak**: Consecutive login days

### Customization Properties
- **customizations.avatarFrame**: Current avatar frame
- **customizations.cardBack**: Current card back design
- **customizations.tableBackground**: Current table background

### Match Statistics
- **matchStats.gamesPlayed**: Total games played
- **matchStats.gamesWon**: Total games won
- **matchStats.winStreak**: Current win streak
- **matchStats.gamesLost**: Total games lost
- **matchStats.coinsWon**: Total coins won
- **matchStats.biggestCoinWin**: Largest single coin win

### Character System
- **characters.current**: Currently selected character
- **characters.unlocked**: Array of unlocked characters
- **characters.locked**: Array of locked characters

### User Settings
- **settings.language**: Interface language
- **settings.vibration**: Vibration enabled
- **settings.matchingAnimation**: Matching animation enabled
- **settings.isPrivateAccount**: Account privacy setting
- **settings.removeFromFantasy**: Remove from fantasy leagues
- **settings.removeFromLeaderboard**: Remove from leaderboards
- **settings.allowSpectators**: Allow spectators in games
- **settings.hideGiftsReceived**: Hide received gifts

### Gift System
- **gifts.received**: Total gifts received
- **gifts.sent**: Total gifts sent

### Status & Platform
- **status**: Online status (online, offline, away, busy)
- **deviceToken**: Push notification device token
- **platform**: User's platform (ios, android, web, etc.)
- **lastMatchId**: ID of last played match
- **lastLoginAt**: Last login timestamp
- **createdAt**: Account creation timestamp

## API Endpoints

### 1. User Registration
**POST** `/auth/register`

Creates a new user with all default properties.

**Request Body:**
```json
{
  "email": "user@example.com",
  "username": "username",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe"
}
```

**Response:**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "userId": "uuid",
      "email": "user@example.com",
      "provider": "email",
      "displayName": "John",
      "gender": 1,
      "avatarUrl": "https://randomuser.me/api/portraits/men/1.jpg",
      "region": "US",
      "language": "EN",
      "level": 1,
      "xp": 0,
      "coins": 500,
      "fives": 0.0,
      "isVIP": false,
      "vipSince": "",
      "badges": [],
      "customizations": {
        "avatarFrame": "default_frame",
        "cardBack": "classic_card",
        "tableBackground": "standard_table"
      },
      "gifts": {
        "received": 0,
        "sent": 0
      },
      "matchStats": {
        "gamesPlayed": 0,
        "gamesWon": 0,
        "winStreak": 0,
        "gamesLost": 0,
        "coinsWon": 0,
        "biggestCoinWin": 0
      },
      "loginStreak": 0,
      "lastLoginAt": "2025-09-02T14:15:06.908Z",
      "createdAt": "2025-09-02T14:15:06.908Z",
      "lastMatchId": "",
      "status": "offline",
      "deviceToken": "",
      "platform": "unknown",
      "characters": {
        "current": "default_warrior",
        "unlocked": ["default_warrior"],
        "locked": [
          "shadow_rogue",
          "flame_archer",
          "desert_raider",
          "ice_mage",
          "forest_guardian"
        ]
      },
      "settings": {
        "language": "EN",
        "vibration": false,
        "matchingAnimation": false,
        "isPrivateAccount": false,
        "removeFromFantasy": true,
        "removeFromLeaderboard": true,
        "allowSpectators": true,
        "hideGiftsReceived": true
      }
    },
    "tokens": {
      "accessToken": "jwt_token",
      "refreshToken": "refresh_token"
    }
  }
}
```

### 2. User Login
**POST** `/auth/login`

Authenticates user and returns complete profile with all properties.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:** Same structure as registration response, but includes `lastLoginAt` updated.

### 3. Get User Profile
**GET** `/user/profile`

**Headers:** `Authorization: Bearer <access_token>`

Returns complete user profile with all properties.

### 4. Update Basic Profile (Legacy)
**PUT** `/user/profile`

**Headers:** `Authorization: Bearer <access_token>`

Updates basic profile fields (username, firstName, lastName, avatar, preferences).

**Request Body:**
```json
{
  "username": "newusername",
  "firstName": "Jane",
  "lastName": "Smith",
  "avatar": "https://example.com/avatar.jpg",
  "preferences": {
    "soundEnabled": false,
    "notifications": true,
    "language": "es"
  }
}
```

### 5. Update Extended Profile (New)
**PUT** `/user/extended-profile`

**Headers:** `Authorization: Bearer <access_token>`

Updates extended profile properties including gaming, customization, and settings.

**Request Body Examples:**

#### Update Gaming Properties
```json
{
  "level": 5,
  "xp": 1250,
  "coins": 750,
  "isVIP": true,
  "vipSince": "2025-09-02T14:15:06.908Z",
  "badges": ["first_win", "login_streak", "vip_member"]
}
```

#### Update Customizations
```json
{
  "customizations": {
    "avatarFrame": "golden_frame",
    "cardBack": "premium_card",
    "tableBackground": "luxury_table"
  }
}
```

#### Update Match Statistics
```json
{
  "matchStats": {
    "gamesPlayed": 25,
    "gamesWon": 18,
    "winStreak": 5,
    "gamesLost": 7,
    "coinsWon": 1250,
    "biggestCoinWin": 200
  }
}
```

#### Update Character Selection
```json
{
  "characters": {
    "current": "flame_archer",
    "unlocked": ["default_warrior", "flame_archer", "shadow_rogue"]
  }
}
```

#### Update User Settings
```json
{
  "settings": {
    "language": "FR",
    "vibration": true,
    "matchingAnimation": true,
    "isPrivateAccount": true,
    "removeFromFantasy": false,
    "removeFromLeaderboard": false,
    "allowSpectators": false,
    "hideGiftsReceived": false
  }
}
```

#### Update Multiple Properties
```json
{
  "displayName": "Gaming Master",
  "region": "CA",
  "language": "FR",
  "status": "online",
  "platform": "ios",
  "deviceToken": "ios_device_token_123",
  "loginStreak": 7
}
```

## Data Validation

All user properties are validated using Joi schemas:

- **displayName**: 1-50 characters
- **gender**: 0, 1, or 2
- **region**: Max 10 characters
- **language**: Max 5 characters
- **level**: Minimum 1
- **xp, coins, fives**: Non-negative numbers
- **badges**: Array of strings
- **status**: online, offline, away, busy

## Default Values

New users are created with sensible defaults:

- **coins**: 500 starting coins
- **level**: 1 starting level
- **character**: default_warrior unlocked
- **customizations**: Default frame, card back, and table
- **settings**: English language, standard privacy settings
- **region**: US (configurable)
- **language**: EN (configurable)

## Backward Compatibility

The system maintains backward compatibility with existing user data:

- Legacy fields (username, firstName, lastName, avatar, preferences) are preserved
- New properties have sensible defaults for existing users
- All existing API endpoints continue to work
- New properties are automatically populated with defaults when missing

## Error Handling

The API returns appropriate HTTP status codes and error messages:

- **400**: Validation errors or invalid data
- **401**: Unauthorized (invalid/missing token)
- **404**: User not found
- **500**: Internal server errors

## Testing

Use the provided test script to verify the user properties:

```bash
node scripts/test-user-properties.js
```

This will demonstrate the complete user structure and update functionality.

## Deployment

After updating the code:

1. Deploy the updated functions:
   ```bash
   serverless deploy
   ```

2. The new endpoint `/user/extended-profile` will be available
3. Existing users will automatically get default values for new properties
4. All login/registration responses will include the complete user structure

## Notes

- All timestamps are in ISO 8601 format
- Gender values: 0 = not specified, 1 = male, 2 = female
- Character system supports unlocking new characters through gameplay
- VIP status can be managed through the extended profile endpoint
- Badges are earned through achievements and can be updated
- Platform detection can be enhanced to automatically detect user's device
