// Jest setup file for CINQ Card Game tests

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.AWS_REGION = 'us-east-1';
process.env.JWT_SECRET = 'test-jwt-secret-key';
process.env.BCRYPT_ROUNDS = '4'; // Faster for testing
process.env.DYNAMODB_ENDPOINT = 'http://localhost:8000';

// Mock AWS SDK
jest.mock('aws-sdk', () => ({
  config: {
    update: jest.fn()
  },
  DynamoDB: {
    DocumentClient: jest.fn(() => ({
      get: jest.fn().mockReturnValue({
        promise: jest.fn().mockResolvedValue({
          Item: {
            userId: 'test-user-id',
            email: 'test@example.com',
            username: 'testuser'
          }
        })
      }),
      put: jest.fn().mockReturnValue({
        promise: jest.fn().mockResolvedValue({})
      }),
      update: jest.fn().mockReturnValue({
        promise: jest.fn().mockResolvedValue({})
      }),
      delete: jest.fn().mockReturnValue({
        promise: jest.fn().mockResolvedValue({})
      }),
      query: jest.fn().mockReturnValue({
        promise: jest.fn().mockResolvedValue({
          Items: []
        })
      }),
      scan: jest.fn().mockReturnValue({
        promise: jest.fn().mockResolvedValue({
          Items: []
        })
      })
    }))
  },
  ApiGatewayManagementApi: jest.fn(() => ({
    postToConnection: jest.fn().mockReturnValue({
      promise: jest.fn().mockResolvedValue({})
    })
  }))
}));

// Global test timeout
jest.setTimeout(30000);

// Console log suppression for cleaner test output
const originalConsoleLog = console.log;
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

beforeEach(() => {
  // Suppress console logs during tests unless explicitly needed
  console.log = jest.fn();
  console.error = jest.fn();
  console.warn = jest.fn();
});

afterEach(() => {
  // Restore console methods
  console.log = originalConsoleLog;
  console.error = originalConsoleError;
  console.warn = originalConsoleWarn;
});

// Helper function to create mock API Gateway event
global.createMockEvent = (body = {}, headers = {}, pathParameters = {}, queryStringParameters = {}) => ({
  body: JSON.stringify(body),
  headers: {
    'Content-Type': 'application/json',
    ...headers
  },
  pathParameters,
  queryStringParameters,
  requestContext: {
    requestId: 'test-request-id',
    stage: 'test',
    httpMethod: 'POST',
    path: '/test',
    identity: {
      sourceIp: '127.0.0.1'
    }
  },
  isBase64Encoded: false
});

// Helper function to create mock WebSocket event
global.createMockWebSocketEvent = (body = {}, connectionId = 'test-connection-id') => ({
  requestContext: {
    connectionId,
    routeKey: '$default',
    messageId: 'test-message-id',
    stage: 'test',
    domainName: 'test.execute-api.us-east-1.amazonaws.com',
    identity: {
      sourceIp: '127.0.0.1'
    }
  },
  body: JSON.stringify(body),
  isBase64Encoded: false
});

// Helper function to create mock context
global.createMockContext = () => ({
  callbackWaitsForEmptyEventLoop: false,
  functionName: 'test-function',
  functionVersion: '$LATEST',
  invokedFunctionArn: 'arn:aws:lambda:us-east-1:123456789012:function:test-function',
  memoryLimitInMB: '128',
  awsRequestId: 'test-request-id',
  getRemainingTimeInMillis: () => 30000
});

// Helper function for async testing
global.testAsync = async (handler, event, context) => {
  return new Promise((resolve, reject) => {
    const callback = (error, result) => {
      if (error) {
        reject(error);
      } else {
        resolve(result);
      }
    };
    
    handler(event, context, callback);
  });
}; 