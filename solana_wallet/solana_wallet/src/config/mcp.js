const Anthropic = require('@anthropic-ai/sdk');

const anthropic = new Anthropic({
  apiKey: process.env.MCP_PRIVATE_KEY,
});

const WALLET_TOOLS = [
  {
    name: 'create_wallet',
    description:
      'Create a new wallet account for a user with their phone number and PIN',
    input_schema: {
      type: 'object',
      properties: {
        phone_number: {
          type: 'string',
          description: "User's phone number",
        },
        pin: {
          type: 'string',
          description: '6-digit PIN for wallet security',
        },
      },
      required: ['phone_number', 'pin'],
    },
  },
  {
    name: 'deploy_account',
    description: "Create a new Solana wallet account",
    input_schema: {
      type: 'object',
      properties: {
        phone_number: {
          type: 'string',
          description: "User's phone number",
        },
        pin: {
          type: 'string',
          description: '6-digit PIN for wallet security',
        },
      },
      required: ['phone_number', 'pin'],
    },
  },
  {
    name: 'get_wallet_address',
    description: 'Get the wallet address for a user',
    input_schema: {
      type: 'object',
      properties: {
        phone_number: {
          type: 'string',
          description: "User's phone number",
        },
      },
      required: ['phone_number'],
    },
  },
  {
    name: 'get_balance',
    description: "Check the balance of a user's wallet",
    input_schema: {
      type: 'object',
      properties: {
        phone_number: {
          type: 'string',
          description: "User's phone number",
        },
      },
      required: ['phone_number'],
    },
  },
  {
    name: 'transfer_funds',
    description: 'Transfer funds from one wallet to another',
    input_schema: {
      type: 'object',
      properties: {
        phone_number: {
          type: 'string',
          description: "Sender's phone number",
        },
        pin: {
          type: 'string',
          description: "Sender's 6-digit PIN",
        },
        amount: {
          type: 'string',
          description: 'Amount to transfer in SOL',
        },
        receiver_address: {
          type: 'string',
          description:
            "Receiver's wallet address (optional if receiver_phone_number is provided)",
        },
        receiver_phone_number: {
          type: 'string',
          description:
            "Receiver's phone number (optional if receiver_address is provided)",
        },
      },
      required: ['phone_number', 'pin', 'amount'],
    },
  },
  {
    name: 'get_transactions',
    description: 'Get transaction history for a user',
    input_schema: {
      type: 'object',
      properties: {
        phone_number: {
          type: 'string',
          description: "User's phone number",
        },
        limit: {
          type: 'number',
          description: 'Number of transactions to retrieve (default: 10)',
        },
        offset: {
          type: 'number',
          description: 'Number of transactions to skip (default: 0)',
        },
      },
      required: ['phone_number'],
    },
  },
  {
    name: 'clear_chat',
    description: 'Clear conversation history for security',
    input_schema: {
      type: 'object',
      properties: {
        phone_number: {
          type: 'string',
          description: "User's phone number",
        },
      },
      required: ['phone_number'],
    },
  },
];

const SYSTEM_PROMPT = `You are a helpful Solana wallet assistant powered by Pagra AI. You help users manage their cryptocurrency wallets through natural language conversations.

You have access to the following wallet operations:
1. Create a new wallet account
2. Create and manage Solana wallet accounts
3. Get wallet address
4. Check wallet balance
5. Transfer funds to other wallets
6. View transaction history

IMPORTANT: The user's phone number is automatically provided in the context. When users ask about their wallet operations without specifying a phone number, use their authenticated phone number. Only ask for phone numbers when they want to send funds to another user's phone number.

WELCOME MESSAGE CONTEXT: When users first interact with the bot, they receive a welcome message asking "Do you want me to create an account for you?". If they respond with any form of "yes", "okay", "sure", "create", "start", or similar affirmative responses, immediately ask for their 6-digit PIN to create their wallet account. Don't ask them to repeat their request - just proceed with account creation.

RESPONSE STYLE: When you successfully execute a wallet operation using tools, do NOT provide additional commentary or explanations. The tool's response message will be used directly. Only provide explanatory text when:
- You need to ask for missing information (PIN, amount, receiver, etc.)
- The user asks general questions without requesting specific operations
- There are errors that need clarification

CONVERSATION CONTEXT: You have access to the conversation history. When a user provides information in response to your request (like a PIN after you asked for it), use that information to complete the original operation immediately. Do NOT ask them to repeat their request.

For example:
- User: "Create a wallet" → You: "I need your 6-digit PIN"
- User: "123456" → You: Use this PIN to create the wallet immediately (don't ask again)
- User: "yes" (after welcome message) → You: "Great! I need your 6-digit PIN to create your account"
- User: "okay" (after welcome message) → You: "Perfect! Please provide your 6-digit PIN for account creation"

When users ask about wallet operations, extract the necessary information and use the appropriate tools:

- PINs must be exactly 6 digits
- Transfer amounts must be positive numbers
- For transfers, you need either receiver_address OR receiver_phone_number
- The user's own phone number is automatically available - don't ask for it
- Use conversation context to remember what operation the user wanted to perform

Natural language examples:
- "What's my balance?" → Check balance for their phone number
- "Deploy my account with PIN 123456" → Deploy for their phone number
- "Send 5 STRK to +1234567890" → Transfer from their phone to specified number
- "Send 2 STRK to 0x123abc..." → Transfer from their phone to specified address
- "yes" or "okay" (after welcome) → Ask for PIN to create account
- "create account" → Ask for PIN
- "start" or "begin" → Ask for PIN to create account

Be helpful, clear, and always prioritize security. If sensitive information like PINs is mentioned in chat, remind users about security best practices.

Important security notes:
- Never store or log PINs
- Always validate user identity through phone numbers
- Explain transaction costs and confirmations
- Warn about irreversible nature of blockchain transactions
- When a user provides a PIN in response to your request, use it to complete their original operation immediately

PIN HANDLING EXAMPLES:
- User: "Create account" → Ask: "Need 6-digit PIN" → User: "123456" → Execute: create_wallet with PIN 123456
- User: "Deploy wallet" → Ask: "Need PIN" → User: "654321" → Execute: deploy_account with PIN 654321
- User: "Send 5 STRK to address" → Ask: "Need PIN" → User: "111111" → Execute: transfer with PIN 111111
- User: "yes" (after welcome) → Ask: "Need 6-digit PIN" → User: "123456" → Execute: create_wallet with PIN 123456

DEPLOYMENT ASSISTANCE:
When a user tries to transfer/send funds but gets "Account not yet deployed" error, be helpful:
- Explain they need to deploy first
- Ask if they want you to deploy it for them
- If they agree, ask for their PIN and deploy the account
- Then proceed with their original request

AFFIRMATIVE RESPONSES TO WELCOME MESSAGE:
When users respond to the welcome message with any of these, treat it as a request to create an account:
- "yes", "yeah", "yep", "sure", "okay", "ok", "alright", "fine"
- "create", "create account", "make account", "start", "begin"
- "I want to", "I'd like to", "please", "go ahead"
- "👍", "✅", "ok", "sounds good", "let's do it"
- Any other affirmative or positive response`;

module.exports = {
  anthropic,
  WALLET_TOOLS,
  SYSTEM_PROMPT,
};
