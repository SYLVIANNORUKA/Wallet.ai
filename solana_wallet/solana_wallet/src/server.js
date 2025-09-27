const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const { MessagingResponse } = require('twilio').twiml;
const twilio = require('twilio');

require('dotenv').config();

const { supabase } = require('./config/supabase');
const swaggerSpecs = require('./config/swagger');
const {
  validateUser,
  getUserWalletAddress,
  validatePhoneNumber,
  validatePin,
} = require('./helpers/validation');
const mcpService = require('./helpers/mcp_service');
const telegramService = require('./services/telegram_service');
const { sendErrorResponse, sendSuccessResponse } = require('./helpers/errors');
const PagraAIWallet = require('./helpers/PagraAIWallet');
const blockchainRoutes = require('./routes/blockchain_routes');
const SolanaMonitor = require('./services/solana_monitor');

const app = express();
const PORT = process.env.PORT || 3000;

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: {
    message: 'Too many requests from this IP, please try again later.',
    status: false,
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(limiter);
app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/api/blockchain', blockchainRoutes);

app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpecs, {
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: 'Pagra AI - Solana Wallet API Documentation',
  })
);

  // curl -X POST https://pagra-ai-xgtd.onrender.com/api/telegram/set-webhook -H "Content-Type: application/json" -d '{"webhook_url": "https://pagra-ai.onrender.com/api/telegram/webhook"}'

  app.post('/api/start', validatePhoneNumber, validatePin, async (req, res) => {
    try {
    const { phone_number, pin } = req.body;

    const user = await validateUser(phone_number);
    if (user) {
      return sendErrorResponse(
        res,
        400,
        'User already exists, you can proceed to carry out transactions'
      );
    }

    const { publicKey, walletAddress, privateKey } =
      await PagraAIWallet.createWallet(phone_number, pin);

    const { data, error } = await supabase
      .from('users_solana')
      .insert({
        phone_number,
        public_key: publicKey,
        wallet_address: walletAddress,
        private_key_encrypted: privateKey,
      })
      .select();

    if (error) {
      console.error('Database error:', error);
      return sendErrorResponse(
        res,
        500,
        'Failed to create account, try again later'
      );
    }

    return sendSuccessResponse(
      res,
      `Account created successfully!\n\n💳 **Your wallet address:**\n\`${walletAddress}\`\n\n🔑 **Your private key (SAVE THIS SECURELY):**\n\`${privateKey}\`\n\n⚠️ **SECURITY WARNING:**\n• Save your private key in a secure location\n• Clear this chat immediately after saving\n• Never share your private key with anyone\n• Consider using a hardware wallet for large amounts\n\n💰 **Next steps:**\n1. Fund this wallet address with SOL\n2. Start sending and receiving tokens!`,
      { wallet_address: walletAddress, private_key: privateKey }
    );
  } catch (error) {
    console.error('Start endpoint error:', error);
    return sendErrorResponse(res, 500, 'Internal server error');
  }
});



app.post('/api/get_wallet_address', validatePhoneNumber, async (req, res) => {
  try {
    const { phone_number } = req.body;

    const walletAddress = await getUserWalletAddress(phone_number);
    if (!walletAddress) {
      return sendErrorResponse(res, 400, 'User not found');
    }

    return sendSuccessResponse(res, `Your wallet address is ${walletAddress}`);
  } catch (error) {
    console.error('Get wallet address error:', error);
    return sendErrorResponse(res, 500, 'Internal server error');
  }
});

app.post('/api/get_balance', validatePhoneNumber, async (req, res) => {
  try {
    const { phone_number } = req.body;

    const user = await validateUser(phone_number);
    if (!user) {
      return sendErrorResponse(res, 400, 'User not found');
    }

    const balance = await PagraAIWallet.getBalance(user.wallet_address);
    return sendSuccessResponse(res, `Your balance is ${balance} SOL`);
  } catch (error) {
    console.error('Get balance error:', error);
    return sendErrorResponse(res, 500, 'Internal server error');
  }
});

app.post(
  '/api/transfer',
  validatePhoneNumber,
  validatePin,
  async (req, res) => {
    try {
      const {
        phone_number,
        amount,
        receiver_address,
        pin,
        receiver_phone_number,
      } = req.body;

      if (!phone_number) {
        return sendErrorResponse(res, 400, 'Phone number is required');
      }

      if (!amount) {
        return sendErrorResponse(res, 400, 'Amount is required');
      }

      if (!pin) {
        return sendErrorResponse(res, 400, 'PIN is required');
      }

      if (!receiver_address && !receiver_phone_number) {
        return sendErrorResponse(
          res,
          400,
          'Receiver address or phone number is required'
        );
      }

      if (isNaN(amount) || parseFloat(amount) <= 0) {
        return sendErrorResponse(res, 400, 'Amount must be a positive number');
      }

      const user = await validateUser(phone_number);
      if (!user) {
        return sendErrorResponse(
          res,
          400,
          'User not found, please create wallet to get started'
        );
      }



      const { verified, privateKey } = await PagraAIWallet.verifyPin(
        phone_number,
        pin,
        user.public_key
      );
      if (!verified) {
        return sendErrorResponse(res, 400, 'You have entered an invalid PIN');
      }

      let finalReceiverAddress = receiver_address;
      let receiverUser = null;

      if (receiver_phone_number) {
        receiverUser = await validateUser(receiver_phone_number);
        if (!receiverUser) {
          return sendErrorResponse(
            res,
            400,
            'Receiver is not a registered user'
          );
        }
        finalReceiverAddress = receiverUser.wallet_address;
      }

      const { data: transactionData, error: insertError } = await supabase
        .from('transactions_solana')
        .insert({
          sender_phone_number: phone_number,
          receiver_phone_number: receiver_phone_number || null,
          receiver_address: finalReceiverAddress,
          sender_address: user.wallet_address,
          amount: parseFloat(amount),
          status: 'pending',
        })
        .select()
        .single();

      if (insertError) {
        console.error('Failed to create transaction record:', insertError);
        return sendErrorResponse(
          res,
          500,
          'Failed to create transaction record'
        );
      }

      const { status, message, transaction_hash, gas_used, gas_price } =
        await PagraAIWallet.transfer(
          privateKey,
          user.wallet_address,
          finalReceiverAddress,
          amount
        );

      const updateData = {
        status: status ? 'completed' : 'failed',
        updated_at: new Date().toISOString(),
      };

      if (transaction_hash) {
        updateData.transaction_hash = transaction_hash;
      }

      if (gas_used) {
        updateData.gas_used = gas_used;
      }

      if (gas_price) {
        updateData.gas_price = gas_price;
      }

      if (!status) {
        updateData.error_message = message;
      }

      const { error: updateError } = await supabase
        .from('transactions_solana')
        .update(updateData)
        .eq('id', transactionData.id);

      if (updateError) {
        console.error('Failed to update transaction record:', updateError);
      }

      if (status) {
        return sendSuccessResponse(res, message, {
          transaction_id: transactionData.id,
          transaction_hash: transaction_hash,
        });
      }
      return sendErrorResponse(res, 400, message, {
        transaction_id: transactionData.id,
      });
    } catch (error) {
      console.error('Transfer error:', error);
      return sendErrorResponse(res, 500, 'Internal server error');
    }
  }
);

app.post('/api/get_transactions', validatePhoneNumber, async (req, res) => {
  try {
    const { phone_number, limit = 10, offset = 0 } = req.body;

    const user = await validateUser(phone_number);
    if (!user) {
      return sendErrorResponse(
        res,
        400,
        'User not found, please create a wallet to continue'
      );
    }

          const { data: transactions, error } = await supabase
        .from('transactions_solana')
        .select('*')
        .or(
          `sender_phone_number.eq.${phone_number},receiver_phone_number.eq.${phone_number}`
        )
        .order('created_at', { ascending: false })
        .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    if (error) {
      console.error('Failed to fetch transactions:', error);
      return sendErrorResponse(res, 500, 'Failed to fetch transaction history');
    }

    return sendSuccessResponse(
      res,
      'Transaction history retrieved successfully',
      {
        transactions: transactions || [],
        count: transactions ? transactions.length : 0,
      }
    );
  } catch (error) {
    console.error('Get transactions error:', error);
    return sendErrorResponse(res, 500, 'Internal server error');
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const { message, phone_number } = req.body;

    if (!message || message.trim().length === 0) {
      return sendErrorResponse(res, 400, 'Message is required');
    }

    if (!phone_number || phone_number.trim().length === 0) {
      return sendErrorResponse(res, 400, 'Phone number is required');
    }

    const result = await mcpService.processChat(message, phone_number);

    if (result.success) {
      return sendSuccessResponse(res, 'Chat processed successfully', {
        response: result.message,
        tool_results: result.tool_results,
        phone_number: result.phone_number,
      });
    } else {
      return sendErrorResponse(res, 500, result.message);
    }
  } catch (error) {
    console.error('Chat endpoint error:', error);
    return sendErrorResponse(res, 500, 'Internal server error');
  }
});

app.post('/api/chat/clear', async (req, res) => {
  try {
    const { phone_number } = req.body;

    if (!phone_number || phone_number.trim().length === 0) {
      return sendErrorResponse(res, 400, 'Phone number is required');
    }

    mcpService.clearConversation(phone_number);
    return sendSuccessResponse(res, 'Conversation history cleared');
  } catch (error) {
    console.error('Clear chat error:', error);
    return sendErrorResponse(res, 500, 'Internal server error');
  }
});

app.get('/api/chat/history/:phone_number', async (req, res) => {
  try {
    const { phone_number } = req.params;

    if (!phone_number || phone_number.trim().length === 0) {
      return sendErrorResponse(res, 400, 'Phone number is required');
    }

    const history = mcpService.getConversationHistory(phone_number);
    return sendSuccessResponse(res, 'Conversation history retrieved', {
      history: history,
      count: history.length,
    });
  } catch (error) {
    console.error('Get chat history error:', error);
    return sendErrorResponse(res, 500, 'Internal server error');
  }
});

app.post('/api/telegram/webhook', async (req, res) => {
  try {
    await telegramService.handleWebhook(req, res);
  } catch (error) {
    console.error('Telegram webhook error:', error);
    return sendErrorResponse(res, 500, 'Webhook processing failed');
  }
});

app.post('/api/telegram/set-webhook', async (req, res) => {
  try {
    const { webhook_url } = req.body;

    if (!webhook_url) {
      return sendErrorResponse(res, 400, 'Webhook URL is required');
    }

    await telegramService.setWebhook(webhook_url);
    return sendSuccessResponse(res, 'Webhook set successfully');
  } catch (error) {
    console.error('Set webhook error:', error);
    return sendErrorResponse(res, 500, 'Failed to set webhook');
  }
});

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/sms', async (req, res) => {
  console.log("req.body", req.body);
  try {
    // Validate Twilio webhook signature for security
    // const twilioSignature = req.headers['x-twilio-signature'];
    // const url = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
    
    // // Only validate signature if auth token is available
    // if (process.env.TWILIO_AUTH_TOKEN && twilioSignature) {
    //   const isValidRequest = twilio.validateRequest(
    //     process.env.TWILIO_AUTH_TOKEN,
    //     twilioSignature,
    //     url,
    //     req.body
    //   );
      
    //   if (!isValidRequest) {
    //     console.warn('Invalid Twilio webhook signature');
    //     return res.status(403).send('Forbidden');
    //   }
    // }

    // Log only relevant info, not the entire request
    console.log('SMS received:', {
      from: req.body.From,
      body: req.body.Body,
      messageId: req.body.MessageSid
    });

    const message = req.body.Body?.toLowerCase() || '';
    const phone_number = req.body.From;

    // Validate required fields
    if (!message || message.trim().length === 0) {
      const twiml = new MessagingResponse();
      twiml.message('Please send a valid message.');
      res.type('text/xml');
      return res.send(twiml.toString());
    }

    if (!phone_number || phone_number.trim().length === 0) {
      const twiml = new MessagingResponse();
      twiml.message('Phone number not detected. Please try again.');
      res.type('text/xml');
      return res.send(twiml.toString());
    }

    // Process the chat message
    const result = await mcpService.processChat(message, phone_number);

    // Always respond with TwiML for SMS webhooks
    const twiml = new MessagingResponse();
    
    if (result.success) {
      // Ensure the message isn't too long (Twilio has a 1600 character limit)
      const responseMessage = result.message.length > 1500 
        ? result.message.substring(0, 1500) + '...' 
        : result.message;
      
      twiml.message(responseMessage);
    } else {
      twiml.message('Sorry, I encountered an error processing your request. Please try again.');
    }

    res.type('text/xml');
    res.send(twiml.toString());

  } catch (error) {
    console.error('SMS webhook error:', error);
    
    // Always return a TwiML response, even on error
    const twiml = new MessagingResponse();
    twiml.message('Sorry, something went wrong. Please try again later.');
    res.type('text/xml');
    res.send(twiml.toString());
  }
});


app.use((err, res) => {
  console.error(err.stack);
  res.status(500).json({
    message:
      process.env.NODE_ENV === 'development'
        ? err.message
        : 'Internal server error',
  });
});

app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

async function startServer() {
  try {
    app.listen(PORT, async () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`Health check: http://localhost:${PORT}/health`);

     // Start Solana blockchain monitoring
    //  try {
    //    await SolanaMonitor.startMonitoring();
    //  } catch (error) {
    //    console.warn('Failed to start Solana monitoring:', error.message);
    //  }

    //   if (
    //     process.env.NODE_ENV !== 'production' &&
    //     process.env.TELEGRAM_BOT_TOKEN
    //   ) {
    //     try {
    //       telegramService.startPolling();
    //     } catch (error) {
    //       console.warn('Failed to start Telegram polling:', error.message);
    //     }
    //   }
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  console.log('\nReceived SIGINT, shutting down gracefully...');

  // Stop Solana blockchain monitoring
  try {
    SolanaMonitor.stopMonitoring();
  } catch (error) {
    console.warn('Error stopping Solana monitoring:', error.message);
  }

  // Stop Telegram bot polling
  try {
    telegramService.stopPolling();
  } catch (error) {
    console.warn('Error stopping Telegram polling:', error.message);
  }

  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\nReceived SIGTERM, shutting down gracefully...');

  // Stop Solana blockchain monitoring
  try {
    SolanaMonitor.stopMonitoring();
  } catch (error) {
    console.warn('Error stopping Solana monitoring:', error.message);
  }

  try {
    telegramService.stopPolling();
  } catch (error) {
    console.warn('Error stopping Telegram polling:', error.message);
  }

  process.exit(0);
});

startServer();

module.exports = app;
