# 🚀 CINQ Backend Deployment Guide

This guide explains how the backend is configured for deployment and how to deploy it to AWS.

---

## 📋 Deployment Architecture

The backend uses the **Serverless Framework** to deploy to AWS. Here's what gets deployed:

### AWS Services Created:
- ✅ **AWS Lambda** - 12 serverless functions
- ✅ **API Gateway** - REST API endpoints
- ✅ **DynamoDB** - 5 tables (Users, Games, Game Sessions, User Stats, Daily Rewards)
- ✅ **CloudWatch** - Logs and monitoring
- ✅ **IAM Roles** - Automatic role creation with proper permissions

### Deployment Stages:
- **dev** (development) - for testing
- **prod** (production) - for live environment

---

## 🛠️ Prerequisites for Deployment

### 1. Install AWS CLI
```bash
# macOS
brew install awscli

# Or using pip
pip install awscli

# Verify installation
aws --version
```

### 2. Configure AWS Credentials
```bash
aws configure
```

You'll need to provide:
- AWS Access Key ID
- AWS Secret Access Key
- Default region (e.g., `us-east-1`)
- Default output format (e.g., `json`)

**Alternative: Use Environment Variables**
```bash
export AWS_ACCESS_KEY_ID=your_access_key
export AWS_SECRET_ACCESS_KEY=your_secret_key
export AWS_REGION=us-east-1
```

### 3. Install Serverless Framework
```bash
# Global installation
npm install -g serverless

# Verify installation
serverless --version
```

### 4. Set Up Environment Variables for Deployment

Create environment variables for your JWT secrets:

```bash
# For bash/zsh (add to ~/.bashrc or ~/.zshrc)
export JWT_SECRET="your-production-jwt-secret-key-min-32-chars"
export JWT_REFRESH_SECRET="your-production-refresh-secret-key-min-32-chars"
```

⚠️ **IMPORTANT**: Use strong, unique secrets for production!

---

## 🚀 Deployment Commands

### Deploy to Development
```bash
npm run deploy:dev
# or
serverless deploy --stage dev
```

### Deploy to Production
```bash
npm run deploy:prod
# or
serverless deploy --stage prod
```

### Deploy All (default to dev)
```bash
npm run deploy
# or
serverless deploy
```

### Deploy Specific Function (faster)
```bash
# Deploy only one function (useful for quick updates)
serverless deploy function -f register --stage dev
serverless deploy function -f login --stage dev
```

### Remove/Delete Deployment
```bash
npm run remove
# or
serverless remove --stage dev
```

---

## 📊 What Happens During Deployment

### Step 1: Package
- Serverless Framework packages your code
- Creates a `.serverless` directory with deployment artifacts
- Bundles all dependencies

### Step 2: Upload
- Uploads code to S3
- Creates/updates CloudFormation stack

### Step 3: Create/Update Resources
```
Creating/Updating:
├── Lambda Functions (12 functions)
│   ├── register
│   ├── login
│   ├── refreshToken
│   ├── socialLogin
│   ├── getProfile
│   ├── updateProfile
│   ├── updateExtendedProfile
│   ├── getUserStats
│   ├── dailyReward
│   ├── createGame
│   ├── joinGame
│   └── gameLogic
│
├── API Gateway
│   └── REST API with CORS enabled
│
├── DynamoDB Tables
│   ├── cinq-backend-users-{stage}
│   ├── cinq-backend-games-{stage}
│   ├── cinq-backend-game-sessions-{stage}
│   ├── cinq-backend-user-stats-{stage}
│   └── cinq-backend-daily-rewards-{stage}
│
├── IAM Roles
│   └── Lambda execution role with DynamoDB permissions
│
└── CloudWatch Logs
    └── Log groups for each function
```

### Step 4: Output
After successful deployment, you'll see:
```
Service Information
service: cinq-backend
stage: dev
region: us-east-1
stack: cinq-backend-dev
api keys:
  None
endpoints:
  POST - https://xxxxxxxxxx.execute-api.us-east-1.amazonaws.com/dev/auth/register
  POST - https://xxxxxxxxxx.execute-api.us-east-1.amazonaws.com/dev/auth/login
  ... (all other endpoints)
functions:
  register: cinq-backend-dev-register
  login: cinq-backend-dev-login
  ... (all other functions)
```

---

## 🔧 Configuration Details

### serverless.yml Key Settings

#### Provider Configuration
```yaml
provider:
  name: aws
  runtime: nodejs18.x
  region: ${opt:region, 'us-east-1'}  # Default: us-east-1
  stage: ${opt:stage, 'dev'}           # Default: dev
  timeout: 30                          # 30 seconds timeout
  memorySize: 512                      # 512 MB memory
```

#### Environment Variables (Auto-injected)
```yaml
environment:
  STAGE: ${self:provider.stage}
  JWT_SECRET: ${env:JWT_SECRET}
  JWT_REFRESH_SECRET: ${env:JWT_REFRESH_SECRET}
  USERS_TABLE: cinq-backend-users-${stage}
  GAMES_TABLE: cinq-backend-games-${stage}
  # ... other tables
```

#### IAM Permissions
- DynamoDB: Query, Scan, GetItem, PutItem, UpdateItem, DeleteItem, BatchGetItem, BatchWriteItem
- Applied to all tables and their indexes

---

## 🌍 Multi-Stage Deployment

### Development Stage
```bash
serverless deploy --stage dev
```
- Creates: `cinq-backend-users-dev`, `cinq-backend-games-dev`, etc.
- API URL: `https://[api-id].execute-api.us-east-1.amazonaws.com/dev`

### Production Stage
```bash
serverless deploy --stage prod
```
- Creates: `cinq-backend-users-prod`, `cinq-backend-games-prod`, etc.
- API URL: `https://[api-id].execute-api.us-east-1.amazonaws.com/prod`

### Custom Region
```bash
serverless deploy --stage prod --region eu-west-1
```

---

## 📝 Deployment Checklist

Before deploying to production:

- [ ] ✅ Set strong JWT secrets in environment variables
- [ ] ✅ Configure AWS credentials with appropriate permissions
- [ ] ✅ Review `serverless.yml` configuration
- [ ] ✅ Test all functions locally (`npm run offline`)
- [ ] ✅ Run unit tests (`npm test`)
- [ ] ✅ Update API documentation if endpoints changed
- [ ] ✅ Check that all required npm packages are in `dependencies` (not `devDependencies`)
- [ ] ✅ Review DynamoDB table configurations and billing mode
- [ ] ✅ Ensure CORS settings match your frontend domain
- [ ] ✅ Set up monitoring/alerts in CloudWatch (optional)

---

## 📊 Monitoring & Logs

### View Logs
```bash
# View logs for a specific function
npm run logs -- register --stage dev
# or
serverless logs -f register --stage dev

# Tail logs in real-time
serverless logs -f register --stage dev --tail

# View logs with time range
serverless logs -f register --stage dev --startTime 1h
```

### AWS Console
1. Go to **CloudWatch** > **Log Groups**
2. Find `/aws/lambda/cinq-backend-{stage}-{functionName}`
3. View detailed execution logs

### Metrics to Monitor
- Function duration
- Error rates
- Invocation count
- DynamoDB read/write capacity
- API Gateway 4xx/5xx errors

---

## 💰 Cost Estimation

### AWS Free Tier (First 12 months)
- Lambda: 1M requests/month free
- DynamoDB: 25 GB storage, 25 read/write units free
- API Gateway: 1M API calls/month free

### After Free Tier (Estimated)
- Lambda: ~$0.20 per 1M requests + compute time
- DynamoDB: Pay per request (on-demand billing)
- API Gateway: ~$3.50 per 1M requests
- Data transfer: $0.09/GB outbound

**For typical usage: ~$5-50/month** depending on traffic

---

## 🔐 Security Best Practices

### 1. Environment Variables
- ✅ Never commit `.env` to git (already in `.gitignore`)
- ✅ Use AWS Secrets Manager for production secrets (optional upgrade)
- ✅ Rotate JWT secrets regularly

### 2. IAM Permissions
- ✅ Lambda functions have minimal required permissions
- ✅ Each function can only access its required DynamoDB tables
- ✅ No public access to DynamoDB tables

### 3. API Security
- ✅ CORS configured (update origins for production)
- ✅ JWT authentication on protected endpoints
- ✅ Input validation with Joi schemas

### 4. Production Recommendations
```yaml
# Update serverless.yml for production:
cors:
  origin: 'https://yourdomain.com'  # Specific domain instead of '*'
  credentials: true
```

---

## 🔄 CI/CD Setup (Optional)

### Using GitHub Actions

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to AWS

on:
  push:
    branches:
      - main  # Deploy on push to main

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run tests
        run: npm test
      
      - name: Deploy to AWS
        run: npm run deploy:prod
        env:
          AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
          AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          JWT_SECRET: ${{ secrets.JWT_SECRET }}
          JWT_REFRESH_SECRET: ${{ secrets.JWT_REFRESH_SECRET }}
```

**Note:** Add secrets in GitHub repository settings:
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `JWT_SECRET`
- `JWT_REFRESH_SECRET`

---

## 🐛 Troubleshooting Deployment

### Issue: "Missing credentials in config"
**Solution:**
```bash
aws configure
# Or set environment variables
export AWS_ACCESS_KEY_ID=xxx
export AWS_SECRET_ACCESS_KEY=xxx
```

### Issue: "JWT_SECRET is not defined"
**Solution:**
```bash
export JWT_SECRET="your-secret-key"
export JWT_REFRESH_SECRET="your-refresh-secret-key"
```

### Issue: "Rate exceeded" errors
**Solution:**
- Wait a few minutes between deployments
- Use `serverless deploy function -f functionName` for single function updates

### Issue: "CloudFormation stack rollback"
**Solution:**
1. Check CloudFormation console for specific error
2. Common causes:
   - DynamoDB table already exists
   - IAM permission issues
   - Invalid configuration

### Issue: Table already exists error
**Solution:**
```bash
# Remove the stack completely
serverless remove --stage dev
# Then redeploy
serverless deploy --stage dev
```

---

## 📈 Deployment Workflow

### Recommended Workflow

```mermaid
graph TD
    A[Make Code Changes] --> B[Test Locally]
    B --> C{Tests Pass?}
    C -->|No| A
    C -->|Yes| D[Deploy to Dev]
    D --> E[Test on Dev]
    E --> F{Working?}
    F -->|No| A
    F -->|Yes| G[Deploy to Prod]
    G --> H[Monitor Logs]
```

### Commands Flow
```bash
# 1. Develop locally
npm run offline

# 2. Run tests
npm test

# 3. Deploy to dev
npm run deploy:dev

# 4. Test dev endpoints
# Use Postman or curl with dev URL

# 5. Deploy to production
npm run deploy:prod

# 6. Monitor
serverless logs -f functionName --stage prod --tail
```

---

## 🔗 Post-Deployment Steps

### 1. Save API Endpoints
After deployment, save the API Gateway URL:
```
https://[your-api-id].execute-api.us-east-1.amazonaws.com/dev
```

### 2. Update Frontend Configuration
Update your Unity/frontend code with the new API URL

### 3. Test All Endpoints
Use the Postman collection:
- Update base_url to production URL
- Test all endpoints
- Verify authentication flow

### 4. Set Up Monitoring
- Enable CloudWatch alarms for errors
- Set up SNS notifications (optional)
- Configure API Gateway throttling if needed

### 5. Document Deployment
- Update `API_TESTING_GUIDE.md` with production URL
- Document any environment-specific configurations

---

## 📊 Deployment Comparison

| Feature | Local (Offline) | Dev (AWS) | Prod (AWS) |
|---------|-----------------|-----------|------------|
| URL | `localhost:3000` | `[api-id].../dev` | `[api-id].../prod` |
| Database | Mock/Local | DynamoDB (dev) | DynamoDB (prod) |
| Logs | Terminal | CloudWatch | CloudWatch |
| Cost | Free | ~$5-10/month | Variable |
| Speed | Fastest | Fast | Fast |
| Use Case | Development | Testing | Live Users |

---

## 🎯 Quick Commands Reference

```bash
# Deploy
serverless deploy --stage dev                    # Deploy all to dev
serverless deploy --stage prod                   # Deploy all to prod
serverless deploy function -f login --stage dev  # Deploy single function

# Monitor
serverless logs -f login --stage dev --tail      # Live logs
serverless info --stage dev                      # Get deployment info

# Remove
serverless remove --stage dev                    # Remove deployment

# Invoke (test a function directly)
serverless invoke -f register --stage dev --data '{"body":"{\"email\":\"test@test.com\"}"}'

# Local
npm run offline                                  # Run locally
```

---

## ✅ Deployment Success Indicators

After deployment, verify:

1. ✅ All functions listed in output
2. ✅ API endpoints accessible
3. ✅ DynamoDB tables created (check AWS Console)
4. ✅ CloudWatch log groups exist
5. ✅ Can register and login via API
6. ✅ Protected endpoints require authentication
7. ✅ No errors in CloudWatch logs

---

## 🆘 Support Resources

- **Serverless Framework Docs**: https://www.serverless.com/framework/docs
- **AWS Lambda Docs**: https://docs.aws.amazon.com/lambda/
- **AWS API Gateway Docs**: https://docs.aws.amazon.com/apigateway/
- **DynamoDB Docs**: https://docs.aws.amazon.com/dynamodb/

---

## 🎉 Deployment Summary

Your backend is configured with:
- ✅ **Zero infrastructure management** - fully serverless
- ✅ **Auto-scaling** - handles any load automatically  
- ✅ **Multi-stage** - separate dev/prod environments
- ✅ **Cost-effective** - pay only for usage
- ✅ **Simple deployment** - single command to deploy
- ✅ **Easy rollback** - just redeploy previous version

**To deploy right now:**
```bash
export JWT_SECRET="your-secret-key-min-32-chars"
export JWT_REFRESH_SECRET="your-refresh-secret-key-min-32-chars"
npm run deploy:dev
```

That's it! 🚀

