# 🏠 Localhost Testing Guide for CINQ Backend

This guide will help you run and test all Lambda functions locally on your machine.

---

## 📋 Prerequisites

Before you start, make sure you have:

- ✅ Node.js 18.x or higher installed
- ✅ npm or yarn package manager
- ✅ All dependencies installed (`npm install`)

---

## 🚀 Quick Start

### 1. Install Dependencies (if not already done)

```bash
npm install
```

### 2. Configure Environment Variables

The `.env` file has been created for you with default values. For production, you should change the JWT secrets:

```bash
# The .env file is already set up with default values
# You can edit it if needed:
# - JWT_SECRET
# - JWT_REFRESH_SECRET
```

### 3. Start Local Server

```bash
npm run offline
```

This will start the serverless-offline server, which emulates AWS Lambda and API Gateway locally.

**Expected Output:**
```
Starting Offline: dev/us-east-1.

Offline [http for lambda] listening on http://localhost:3002
Function names exposed for local invocation by aws-sdk:
           * register: cinq-backend-dev-register
           * login: cinq-backend-dev-login
           * refreshToken: cinq-backend-dev-refreshToken
           ...

   ┌─────────────────────────────────────────────────────────────────────────┐
   │                                                                         │
   │   POST | http://localhost:3000/dev/auth/register                       │
   │   POST | http://localhost:3000/dev/auth/login                          │
   │   POST | http://localhost:3000/dev/auth/refresh                        │
   │   POST | http://localhost:3000/dev/auth/social                         │
   │   GET  | http://localhost:3000/dev/user/profile                        │
   │   PUT  | http://localhost:3000/dev/user/profile                        │
   │   PUT  | http://localhost:3000/dev/user/extended-profile               │
   │   GET  | http://localhost:3000/dev/user/stats                          │
   │   POST | http://localhost:3000/dev/user/daily-reward                   │
   │   POST | http://localhost:3000/dev/game/create                         │
   │   POST | http://localhost:3000/dev/game/join                           │
   │   POST | http://localhost:3000/dev/game/action                         │
   │                                                                         │
   └─────────────────────────────────────────────────────────────────────────┘

Server ready: http://localhost:3000 🚀
```

---

## 🔧 Testing Options

### Option 1: Using cURL (Command Line)

#### Test Registration
```bash
curl -X POST http://localhost:3000/dev/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "username": "testuser"
  }'
```

#### Test Login
```bash
curl -X POST http://localhost:3000/dev/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

#### Test Protected Endpoint (after getting JWT token or PlayFab session ticket)
```bash
# Option A: JWT
curl -X GET http://localhost:3000/dev/user/profile \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Option B: PlayFab session ticket (new headers)
curl -X GET http://localhost:3000/dev/user/profile \
  -H "Content-Type: application/json" \
  -H "SessionTicket: YOUR_PLAYFAB_SESSION_TICKET" \
  # or use X-Session-Ticket header depending on client
```

### Option 2: Using Postman

1. **Import the Postman Collection**
   - File: `CINQ_Backend_Collection.postman_collection.json`
   - Import it into Postman

2. **Update Environment**
   - Create a new environment in Postman
   - Set `base_url` to: `http://localhost:3000/dev`
   - Set `jwt_token` variable (will be filled after login)

3. **Test Endpoints**
   - Start with `/auth/register`
   - Then `/auth/login` (copy the JWT token from response)
   - Test other endpoints with the JWT token

### Option 3: Using the Manual Test Script

The project includes a test script for quick testing:

```bash
# Run all tests
npm run test:manual

# Run quick tests only
npm run test:manual:quick
```

### Option 4: Using HTTPie (Alternative to cURL)

If you have HTTPie installed:

```bash
# Install HTTPie (optional)
brew install httpie  # macOS
# or: pip install httpie

# Test registration
http POST http://localhost:3000/dev/auth/register \
  email=test@example.com \
  password=password123 \
  username=testuser

# Test login
http POST http://localhost:3000/dev/auth/login \
  email=test@example.com \
  password=password123
```

---

## 🎯 Complete Testing Workflow

Here's a step-by-step workflow to test all major features:

### Step 1: Start the Server
```bash
npm run offline
```

### Step 2: Register a User
```bash
curl -X POST http://localhost:3000/dev/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "player1@test.com",
    "password": "pass123",
    "username": "player1"
  }'
```

### Step 3: Login
```bash
curl -X POST http://localhost:3000/dev/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "player1@test.com",
    "password": "pass123"
  }'
```

**Save the JWT token from the response!**

### Step 4: Get User Profile
```bash
# Replace TOKEN with your actual JWT token
export TOKEN="your_jwt_token_here"

curl -X GET http://localhost:3000/dev/user/profile \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN"
```

### Step 5: Get User Stats
```bash
curl -X GET http://localhost:3000/dev/user/stats \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN"
```

### Step 6: Create a Game
```bash
curl -X POST http://localhost:3000/dev/game/create \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "gameType": "multiplayer",
    "maxPlayers": 4,
    "isPrivate": false
  }'
```

**Save the gameId from the response!**

### Step 7: Join a Game
```bash
# Replace GAME_ID with the actual game ID
export GAME_ID="your_game_id_here"

curl -X POST http://localhost:3000/dev/game/join \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "gameId": "'$GAME_ID'"
  }'
```

### Step 8: Claim Daily Reward
```bash
curl -X POST http://localhost:3000/dev/user/daily-reward \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN"
```

---

## 🐛 Troubleshooting

### Issue: "Cannot find module" errors
**Solution:**
```bash
npm install
```

### Issue: Port 3000 already in use
**Solution:**
```bash
# Find and kill the process using port 3000
lsof -ti:3000 | xargs kill -9

# Or specify a different port in serverless.yml under custom:
# custom:
#   serverless-offline:
#     httpPort: 3001
```

### Issue: DynamoDB connection errors
**Note:** When running locally without a local DynamoDB instance, you might get DynamoDB connection errors. This is expected. You have two options:

1. **Mock the responses** (for quick testing)
2. **Install DynamoDB Local**:
```bash
# Install DynamoDB Local
npm install -g dynamodb-local

# Start DynamoDB Local
dynamodb-local -port 8000
```

### Issue: JWT token expired
**Solution:**
Simply login again to get a new token:
```bash
curl -X POST http://localhost:3000/dev/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "your@email.com",
    "password": "yourpassword"
  }'
```

---

## 📊 Monitoring Logs

When you run `npm run offline`, you'll see live logs in the terminal:

- Request details (method, path, headers)
- Response status codes
- Function execution logs
- Error messages and stack traces

Example log output:
```
Offline [http for lambda] listening on http://localhost:3002
POST /dev/auth/register (λ: register)
✓ handler: functions/auth/register.handler (4.2s)
```

---

## 🧪 Running Unit Tests

To run the Jest unit tests:

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

---

## 🔥 Hot Reload

The serverless-offline plugin supports hot reload, so you can:

1. Make changes to your function code
2. Save the file
3. Test immediately without restarting the server

**Note:** Sometimes you might need to restart if you change:
- `serverless.yml` configuration
- Environment variables in `.env`
- Shared modules structure

---

## 📝 Quick Reference: Local API Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/dev/auth/register` | Register new user | ❌ |
| POST | `/dev/auth/login` | Login user | ❌ |
| POST | `/dev/auth/refresh` | Refresh token | ❌ |
| POST | `/dev/auth/social` | Social login | ❌ |
| GET | `/dev/user/profile` | Get user profile | ✅ |
| PUT | `/dev/user/profile` | Update profile | ✅ |
| PUT | `/dev/user/extended-profile` | Update extended profile | ✅ |
| GET | `/dev/user/stats` | Get user stats | ✅ |
| POST | `/dev/user/daily-reward` | Claim daily reward | ✅ |
| POST | `/dev/game/create` | Create new game | ✅ |
| POST | `/dev/game/join` | Join game | ✅ |
| POST | `/dev/game/action` | Perform game action | ✅ |

**Base URL for localhost:** `http://localhost:3000/dev`

---

## 🎮 Testing Game Flow

To test a complete game flow:

1. **Create 2+ test users** (register and login for each)
2. **Player 1**: Create a game
3. **Player 2**: Join the game using gameId
4. **Both players**: Send game actions
5. **Check game state** after each action

---

## 💡 Pro Tips

1. **Use environment variables** for tokens to avoid copying/pasting:
   ```bash
   export TOKEN=$(curl -s -X POST http://localhost:3000/dev/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"test@test.com","password":"pass123"}' \
     | jq -r '.data.accessToken')
   
   # Now use $TOKEN in subsequent requests
   curl -X GET http://localhost:3000/dev/user/profile \
     -H "Authorization: Bearer $TOKEN"
   ```

2. **Use jq for JSON parsing** (makes responses readable):
   ```bash
   brew install jq  # Install jq
   curl http://localhost:3000/dev/user/profile -H "Authorization: Bearer $TOKEN" | jq
   ```

3. **Create a test script** with your most common requests for quick testing

4. **Check the terminal logs** when debugging - they show detailed error messages

---

## 🔄 Comparison: Local vs Production

| Feature | Local (serverless-offline) | Production (AWS) |
|---------|---------------------------|------------------|
| Base URL | `http://localhost:3000/dev` | `https://[api-id].execute-api.us-east-1.amazonaws.com/dev` |
| Database | Local DynamoDB or AWS | AWS DynamoDB |
| Cold Starts | ❌ None | ✅ Yes |
| Speed | ⚡ Instant | 🐢 Network latency |
| Cost | 💰 Free | 💰 Pay per request |
| Debugging | 🔍 Easy (terminal logs) | 🔍 CloudWatch Logs |

---

## 📚 Additional Resources

- **Serverless Offline Documentation**: https://github.com/dherault/serverless-offline
- **DynamoDB Local**: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.html
- **Postman Documentation**: https://learning.postman.com/docs/getting-started/introduction/

---

## ✅ Checklist for First-Time Setup

- [ ] Run `npm install`
- [ ] Check `.env` file exists with JWT secrets
- [ ] Run `npm run offline`
- [ ] Verify server starts on port 3000
- [ ] Test registration endpoint
- [ ] Test login endpoint
- [ ] Copy JWT token from login response
- [ ] Test a protected endpoint with the JWT token
- [ ] Success! 🎉

---

**Happy Testing! 🚀**

If you encounter any issues, check the troubleshooting section or review the error logs in your terminal.

