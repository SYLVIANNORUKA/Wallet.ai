# Pagra AI Solana Wallet

A comprehensive Solana wallet solution with AI integration, supporting SMS and Telegram interfaces.

## Features

- **Solana Wallet Creation**: Create deterministic wallets using phone number and PIN
- **Balance Checking**: Check SOL and SPL token balances
- **Fund Transfers**: Transfer SOL and SPL tokens between wallets
- **Transaction History**: Track all transactions with detailed status
- **Multi-channel Support**: SMS (Twilio) and Telegram integration
- **AI Chat**: MCP-based chat functionality for wallet operations
- **Security**: Argon2-based key derivation for secure wallet creation

## Tech Stack

- **Backend**: Node.js, Express.js
- **Blockchain**: Solana (Web3.js, SPL Token)
- **Database**: Supabase (PostgreSQL)
- **AI**: Anthropic Claude, Model Context Protocol (MCP)
- **Messaging**: Twilio SMS, Telegram Bot API
- **Security**: Argon2 for key derivation

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd pagra-ai-solana
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```

Configure the following environment variables:

### Required Variables
- `SUPABASE_URL` and `SUPABASE_ANON_KEY`: Supabase database credentials
- `SOLANA_RPC_URL`: Solana RPC endpoint (defaults to devnet)
- `MCP_PRIVATE_KEY`: Anthropic API key for AI features
- `TELEGRAM_BOT_TOKEN`: Telegram bot token
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`: Twilio credentials

### Optional Variables
- `SOLANA_MONITOR_INTERVAL_MS`: Monitoring interval in milliseconds (default: 60000 = 1 minute)

4. Set up the database:
```sql
-- Create Solana users table
CREATE TABLE public.users_solana (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  phone_number character varying NOT NULL UNIQUE,
  public_key character varying NOT NULL,
  wallet_address character varying NOT NULL,
  private_key_encrypted text NOT NULL,
  telegram_chat_id bigint,
  notifications_enabled boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT users_solana_pkey PRIMARY KEY (id)
);

-- Create Solana transactions table
CREATE TABLE public.transactions_solana (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  sender_phone_number character varying NOT NULL,
  receiver_phone_number character varying,
  receiver_address character varying,
  sender_address character varying NOT NULL,
  amount numeric NOT NULL,
  transaction_hash character varying UNIQUE,
  status character varying DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  error_message text,
  gas_used bigint,
  gas_price numeric,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT transactions_solana_pkey PRIMARY KEY (id),
  CONSTRAINT fk_sender_user_solana FOREIGN KEY (sender_phone_number) REFERENCES public.users_solana(phone_number),
  CONSTRAINT fk_receiver_user_solana FOREIGN KEY (receiver_phone_number) REFERENCES public.users_solana(phone_number)
);
```

5. Start the server:
```bash
npm run dev
```

## API Endpoints

### Wallet Management
- `POST /api/start` - Create a new Solana wallet
- `POST /api/get_wallet_address` - Get wallet address
- `POST /api/get_balance` - Get SOL balance

### Transactions
- `POST /api/transfer` - Transfer SOL or SPL tokens
- `POST /api/get_transactions` - Get transaction history

### AI Chat
- `POST /api/chat` - Process AI chat messages
- `POST /api/chat/clear` - Clear conversation history
- `GET /api/chat/history/:phone_number` - Get conversation history

### Messaging
- `POST /api/sms` - Twilio SMS webhook
- `POST /api/telegram/webhook` - Telegram webhook
- `POST /api/telegram/set-webhook` - Set Telegram webhook

### Blockchain Monitoring
- `POST /api/monitor/start` - Start Solana blockchain monitoring
- `POST /api/monitor/stop` - Stop Solana blockchain monitoring
- `GET /api/monitor/status` - Get monitoring status

## Usage Examples

### Create Wallet
```bash
curl -X POST http://localhost:3000/api/start \
  -H "Content-Type: application/json" \
  -d '{
    "phone_number": "+1234567890",
    "pin": "1234"
  }'
```

### Get Balance
```bash
curl -X POST http://localhost:3000/api/get_balance \
  -H "Content-Type: application/json" \
  -d '{
    "phone_number": "+1234567890"
  }'
```

### Transfer Funds
```bash
curl -X POST http://localhost:3000/api/transfer \
  -H "Content-Type: application/json" \
  -d '{
    "phone_number": "+1234567890",
    "pin": "1234",
    "amount": 0.1,
    "receiver_address": "receiver_wallet_address"
  }'
```

## Security Features

- **Deterministic Key Generation**: Uses Argon2 with phone number as salt
- **PIN-based Authentication**: Secure PIN verification for transactions
- **Encrypted Storage**: Private keys are encrypted before database storage
- **Rate Limiting**: API rate limiting to prevent abuse
- **Input Validation**: Comprehensive input validation and sanitization

## Development

### Running Tests
```bash
npm test
```

### Code Formatting
```bash
npm run fmt
```

### API Documentation
Visit `http://localhost:3000/api-docs` for interactive API documentation.

## License

ISC License
