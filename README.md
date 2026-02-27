# CINQ Multiplayer Card Game - Backend

A serverless Node.js backend for the CINQ multiplayer card game built with AWS Lambda, API Gateway, DynamoDB, and WebSocket API.

## 🚀 Features

- **Authentication System**: User registration, login, social login, JWT tokens
- **User Management**: Profile management, user statistics, daily rewards
- **Game Engine**: Real-time multiplayer card game logic
- **WebSocket Support**: Real-time game updates and chat
- **Scalable Architecture**: Serverless AWS infrastructure
- **Security**: JWT authentication, input validation, rate limiting
- **Database**: DynamoDB for scalable data storage

## 📁 Project Structure

```
cinq-backend/
├── functions/
│   ├── auth/                 # Authentication functions
│   │   ├── register.js       # User registration
│   │   ├── login.js          # User login
│   │   ├── refreshToken.js   # Token refresh
│   │   └── socialLogin.js    # Social media login
│   ├── user/                 # User management functions
│   │   ├── getProfile.js     # Get user profile
│   │   ├── updateProfile.js  # Update user profile
│   │   ├── getUserStats.js   # Get user statistics
│   │   └── dailyReward.js    # Daily reward system
│   ├── game/                 # Game logic functions
│   │   ├── createGame.js     # Create new game
│   │   ├── joinGame.js       # Join existing game
│   │   └── gameLogic.js      # Process game actions
│   └── websocket/            # WebSocket handlers
│       ├── connect.js        # Handle connections
│       ├── disconnect.js     # Handle disconnections
│       └── message.js        # Handle messages
├── shared/                   # Shared utilities
│   ├── database/             # Database layer
│   │   ├── dynamodb.js       # DynamoDB utilities
│   │   └── schemas.js        # Data validation schemas
│   ├── utils/                # Utility functions
│   │   ├── response.js       # API response helpers
│   │   ├── validation.js     # Input validation
│   │   └── auth.js           # Authentication utilities
│   └── constants/            # Application constants
│       ├── gameConfig.js     # Game configuration
│       └── errorCodes.js     # Error code definitions
├── serverless.yml            # Serverless configuration
├── package.json              # Node.js dependencies
└── .env.example              # Environment variables template
```

## 🛠️ Technology Stack

- **Runtime**: Node.js 18.x
- **Framework**: Serverless Framework
- **Cloud Provider**: AWS
- **Services**:
  - AWS Lambda (Compute)
  - API Gateway (REST API)
  - WebSocket API (Real-time communication)
  - DynamoDB (Database)
- **Libraries**:
  - `aws-sdk` - AWS SDK for JavaScript
  - `uuid` - UUID generation
  - `joi` - Data validation
  - `bcryptjs` - Password hashing
  - `jsonwebtoken` - JWT tokens
  - `lodash` - Utility functions

## 🚀 Getting Started

### Prerequisites

- Node.js 18.x or higher
- npm or yarn
- AWS CLI configured
- Serverless Framework CLI

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd cinq-backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Install Serverless Framework globally**
   ```bash
   npm install -g serverless
   ```

4. **Configure environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your actual values
   ```

5. **Set up AWS credentials**
   ```bash
   aws configure
   # Or set environment variables:
   export AWS_ACCESS_KEY_ID=your-access-key
   export AWS_SECRET_ACCESS_KEY=your-secret-key
   export AWS_REGION=us-east-1
   ```

### Environment Variables

Create a `.env` file based on `.env.example`:

```env
JWT_SECRET=your-super-secret-jwt-key-here
JWT_REFRESH_SECRET=your-super-secret-refresh-jwt-key-here
AWS_REGION=us-east-1
STAGE=dev
```

### Deployment

1. **Deploy to development**
   ```bash
   npm run deploy:dev
   ```

2. **Deploy to production**
   ```bash
   npm run deploy:prod
   ```

3. **Run locally**
   ```bash
   npm run offline
   ```

## 📚 API Documentation

### Authentication Endpoints

#### POST /auth/register
Register a new user account.

**Request Body:**
```json
{
  "email": "user@example.com",
  "username": "player123",
  "password": "securePassword123",
  "firstName": "John",
  "lastName": "Doe"
}
```

#### POST /auth/login
Login with email and password.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

#### POST /auth/refresh
Refresh access token using refresh token.

**Request Body:**
```json
{
  "refreshToken": "your-refresh-token"
}
```

### User Endpoints

#### GET /user/profile
Get user profile information. Requires authentication.

#### PUT /user/profile
Update user profile. Requires authentication.

#### GET /user/stats
Get detailed user statistics. Requires authentication.

#### POST /user/daily-reward
Claim daily reward. Requires authentication.

### Game Endpoints

#### POST /game/create
Create a new game. Requires authentication.

**Request Body:**
```json
{
  "maxPlayers": 4,
  "isPrivate": false,
  "password": null,
  "timeLimit": 30
}
```

#### POST /game/join
Join an existing game. Requires authentication.

**Request Body:**
```json
{
  "gameId": "game-uuid",
  "password": "game-password" // Only for private games
}
```

#### POST /game/action
Perform a game action. Requires authentication.

**Request Body:**
```json
{
  "gameId": "game-uuid",
  "action": "draw|discard|declare|pass|ready",
  "card": { "suit": "hearts", "value": "A" }, // For discard action
  "declaration": { // For declare action
    "type": "set|sequence",
    "cards": [
      { "suit": "hearts", "value": "A" },
      { "suit": "diamonds", "value": "A" }
    ]
  }
}
```

## 🎮 Game Rules - CINQ

CINQ is a multiplayer card game where players try to form sets and sequences with their cards.

### Basic Rules:
- 2-5 players per game
- Each player starts with 13 cards
- Players take turns drawing and discarding cards
- Valid combinations:
  - **Set**: 3+ cards of the same rank (different suits)
  - **Sequence**: 3+ consecutive cards of the same suit
- First player to use all their cards wins

### Card Values:
- A = 1, 2-10 = face value, J = 11, Q = 12, K = 13

## 🔌 WebSocket API

Connect to WebSocket API for real-time game updates.

### Connection
```javascript
const ws = new WebSocket('wss://your-websocket-api-url?token=your-jwt-token');
```

### Message Format
```json
{
  "action": "join-game|leave-game|ready|chat",
  "gameId": "game-uuid",
  "data": { /* action-specific data */ }
}
```

### Example Messages

**Join Game:**
```json
{
  "action": "join-game",
  "gameId": "game-uuid"
}
```

**Send Chat:**
```json
{
  "action": "chat",
  "gameId": "game-uuid",
  "data": {
    "message": "Hello everyone!"
  }
}
```

## 🗄️ Database Schema

### Tables

#### Users Table
- `userId` (String, Primary Key)
- `email` (String, GSI)
- `username` (String)
- `passwordHash` (String)
- User profile data, preferences, etc.

#### Games Table
- `gameId` (String, Primary Key)
- `status` (String, GSI)
- `hostUserId` (String)
- `players` (List)
- Game state and configuration

#### User Stats Table
- `userId` (String, Primary Key)
- Statistics: games played, wins, scores, etc.

#### Game Sessions Table (WebSocket)
- `connectionId` (String, Primary Key)
- `gameId` (String, GSI)
- `userId` (String)
- Connection metadata

#### Daily Rewards Table
- `userId` (String, Primary Key)
- Reward tracking and streaks

## 🔒 Security

- **Authentication**: JWT tokens with refresh mechanism
- **Authorization**: Route-level and resource-level permissions
- **Input Validation**: Joi schemas for all inputs
- **Rate Limiting**: Built-in rate limiting for API endpoints
- **Password Security**: bcrypt hashing with salt rounds
- **CORS**: Configured for web frontend access

## 🚀 Performance & Scaling

- **Serverless Architecture**: Auto-scaling with AWS Lambda
- **Database**: DynamoDB with on-demand billing
- **Connection Management**: Efficient WebSocket connection handling
- **Caching**: Built-in response caching where appropriate
- **Error Handling**: Comprehensive error handling and logging

## 🧪 Testing

```bash
# Run tests
npm test

# Run tests in watch mode
npm run test:watch

# Run linting
npm run lint

# Fix linting issues
npm run lint:fix
```

## 📝 Scripts

- `npm run deploy` - Deploy to default stage
- `npm run deploy:dev` - Deploy to development
- `npm run deploy:prod` - Deploy to production
- `npm run remove` - Remove deployed stack
- `npm run offline` - Run serverless offline
- `npm test` - Run tests
- `npm run lint` - Run ESLint

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Run linting and tests
6. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the documentation
- Review the error codes in `shared/constants/errorCodes.js`

## 🔄 API Response Format

All API responses follow a consistent format:

**Success Response:**
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": { /* response data */ },
  "timestamp": "2023-12-01T12:00:00.000Z"
}
```

**Error Response:**
```json
{
  "success": false,
  "message": "Error description",
  "errorCode": "ERROR_001",
  "timestamp": "2023-12-01T12:00:00.000Z"
}
```

## 🏗️ Architecture Diagram

```
[Web Frontend] 
       ↓
[API Gateway] ←→ [WebSocket API]
       ↓                ↓
[Lambda Functions] ←→ [WebSocket Handlers]
       ↓                ↓
[DynamoDB Tables] ←→ [Game Sessions]
```

---

Built with ❤️ for multiplayer gaming 