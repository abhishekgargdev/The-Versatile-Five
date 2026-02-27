const AWS = require('aws-sdk');

// Configure AWS SDK
// Support for local DynamoDB development
const dynamodbConfig = {
  region: process.env.AWS_REGION || 'us-east-1',
};

// Add endpoint for local development (DynamoDB Local)
if (process.env.DYNAMODB_ENDPOINT) {
  dynamodbConfig.endpoint = process.env.DYNAMODB_ENDPOINT;
  dynamodbConfig.accessKeyId = process.env.AWS_ACCESS_KEY_ID || 'fakeAccessKeyId';
  dynamodbConfig.secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY || 'fakeSecretAccessKey';
}

const dynamodb = new AWS.DynamoDB.DocumentClient(dynamodbConfig);

class DatabaseService {
  constructor() {
    this.dynamodb = dynamodb;
  }

  // Generic get item
  async getItem(tableName, key) {
    try {
      const params = {
        TableName: tableName,
        Key: key,
      };
      
      const result = await this.dynamodb.get(params).promise();
      return result.Item;
    } catch (error) {
      console.error('Error getting item:', error);
      throw error;
    }
  }

  // Generic put item
  async putItem(tableName, item) {
    try {
      const params = {
        TableName: tableName,
        Item: {
          ...item,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      };
      
      await this.dynamodb.put(params).promise();
      return item;
    } catch (error) {
      console.error('Error putting item:', error);
      throw error;
    }
  }

  // Generic update item
  async updateItem(tableName, key, updateExpression, expressionAttributeValues, expressionAttributeNames = {}) {
    try {
      const params = {
        TableName: tableName,
        Key: key,
        UpdateExpression: updateExpression,
        ReturnValues: 'ALL_NEW',
      };
      
      // Build expression attribute values
      const values = {};
      
      // Only add updatedAt if the expression uses it
      if (updateExpression.includes('#updatedAt')) {
        values[':updatedAt'] = new Date().toISOString();
      }
      
      // Merge with provided values
      params.ExpressionAttributeValues = {
        ...values,
        ...expressionAttributeValues,
      };
      
      // Only add ExpressionAttributeNames if it's not empty
      if (Object.keys(expressionAttributeNames).length > 0) {
        params.ExpressionAttributeNames = expressionAttributeNames;
      }
      
      const result = await this.dynamodb.update(params).promise();
      return result.Attributes;
    } catch (error) {
      console.error('Error updating item:', error);
      throw error;
    }
  }

  // Generic delete item
  async deleteItem(tableName, key) {
    try {
      const params = {
        TableName: tableName,
        Key: key,
      };
      
      await this.dynamodb.delete(params).promise();
      return true;
    } catch (error) {
      console.error('Error deleting item:', error);
      throw error;
    }
  }

  // Query items
  async queryItems(tableName, keyConditionExpression, expressionAttributeValues, indexName = null) {
    try {
      const params = {
        TableName: tableName,
        KeyConditionExpression: keyConditionExpression,
        ExpressionAttributeValues: expressionAttributeValues,
      };

      if (indexName) {
        params.IndexName = indexName;
      }
      
      const result = await this.dynamodb.query(params).promise();
      return result.Items;
    } catch (error) {
      console.error('Error querying items:', error);
      throw error;
    }
  }

  // Scan items
  async scanItems(tableName, filterExpression = null, expressionAttributeValues = {}) {
    try {
      const params = {
        TableName: tableName,
      };

      if (filterExpression) {
        params.FilterExpression = filterExpression;
        params.ExpressionAttributeValues = expressionAttributeValues;
      }
      
      const result = await this.dynamodb.scan(params).promise();
      return result.Items;
    } catch (error) {
      console.error('Error scanning items:', error);
      throw error;
    }
  }

  // Batch write items
  async batchWriteItems(tableName, items, operation = 'PutRequest') {
    try {
      const chunks = this.chunkArray(items, 25); // DynamoDB batch limit
      const promises = chunks.map(chunk => {
        const requestItems = {};
        requestItems[tableName] = chunk.map(item => ({
          [operation]: operation === 'PutRequest' ? { Item: item } : { Key: item }
        }));

        return this.dynamodb.batchWrite({ RequestItems: requestItems }).promise();
      });

      await Promise.all(promises);
      return true;
    } catch (error) {
      console.error('Error batch writing items:', error);
      throw error;
    }
  }

  // Helper method to chunk arrays
  chunkArray(array, size) {
    const chunks = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  // Transaction write
  async transactWrite(transactItems) {
    try {
      const params = {
        TransactItems: transactItems,
      };
      
      await this.dynamodb.transactWrite(params).promise();
      return true;
    } catch (error) {
      console.error('Error in transaction write:', error);
      throw error;
    }
  }
}

module.exports = new DatabaseService(); 