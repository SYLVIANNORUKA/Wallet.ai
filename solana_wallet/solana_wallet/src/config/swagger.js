const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Pagra AI - Solana Wallet API',
      version: '1.0.0',
      description:
        'API for managing Solana wallets, transfers, and transactions',
      contact: {
        name: 'Pagra AI',
        email: 'support@pagra.ai',
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT',
      },
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Development server',
      },
      {
        url: 'https://api.pagra.ai',
        description: 'Production server',
      },
    ],
    components: {
      schemas: {
        User: {
          type: 'object',
          properties: {
            phone_number: {
              type: 'string',
              description: 'User phone number',
              example: '1234567890',
            },
            ozcontractaddress: {
              type: 'string',
              description: 'Solana wallet address',
              example:
                '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
            },
            isdeployed: {
              type: 'boolean',
              description: 'Whether the account is deployed',
              example: true,
            },
          },
        },
        Transaction: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              description: 'Transaction ID',
            },
            sender_phone_number: {
              type: 'string',
              description: 'Sender phone number',
            },
            receiver_phone_number: {
              type: 'string',
              description: 'Receiver phone number (optional)',
            },
            receiver_address: {
              type: 'string',
              description: 'Receiver wallet address',
            },
            sender_address: {
              type: 'string',
              description: 'Sender wallet address',
            },
            amount: {
              type: 'number',
              description: 'Transfer amount in STRK',
            },
            transaction_hash: {
              type: 'string',
              description: 'Blockchain transaction hash',
            },
            status: {
              type: 'string',
              enum: ['pending', 'completed', 'failed'],
              description: 'Transaction status',
            },
            created_at: {
              type: 'string',
              format: 'date-time',
              description: 'Transaction creation timestamp',
            },
          },
        },
        Error: {
          type: 'object',
          properties: {
            message: {
              type: 'string',
              description: 'Error message',
            },
            status: {
              type: 'boolean',
              example: false,
            },
          },
        },
        Success: {
          type: 'object',
          properties: {
            message: {
              type: 'string',
              description: 'Success message',
            },
            status: {
              type: 'boolean',
              example: true,
            },
            data: {
              type: 'object',
              description: 'Response data (optional)',
            },
          },
        },
      },
      securitySchemes: {
        phoneNumber: {
          type: 'apiKey',
          in: 'body',
          name: 'phone_number',
          description: 'User phone number for authentication',
        },
        pin: {
          type: 'apiKey',
          in: 'body',
          name: 'pin',
          description: '6-digit PIN for authentication',
        },
      },
    },
  },
  apis: ['./src/server.js', './src/docs/api-docs.js'], // Include both files
};

const specs = swaggerJsdoc(options);

module.exports = specs;
