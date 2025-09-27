const {
  bot,
  formatMessage,
  extractPhoneNumber,
  validatePhoneNumber,
} = require('../config/telegram');
const { supabase } = require('../config/supabase');
const NotificationService = require('./notification_service');

class TelegramService {
  constructor() {
    this.notificationService = new NotificationService();
    this.setupBot();
  }

  setupBot() {
    if (!bot) {
      console.warn('Telegram bot not initialized - missing TELEGRAM_BOT_TOKEN');
      return;
    }

    console.log('Setting up Telegram bot...');

    bot.on('message', this.handleMessage.bind(this));
    bot.on('callback_query', this.handleCallbackQuery.bind(this));

    bot.on('error', error => {
      console.error('Telegram bot error:', error);
    });

    console.log('Telegram bot setup complete');
  }

  async handleMessage(msg) {
    try {
      const chatId = msg.chat.id;
      const userId = msg.from.id;
      const username = msg.from.username || msg.from.first_name || 'User';
      const messageText = msg.text;

      console.log(`📨 Message from ${username} (${userId}): ${messageText}`);
      const phoneNumber = extractPhoneNumber(msg.from);
      
      // Store chat ID for notifications
      await this.storeChatId(phoneNumber, chatId);
      
      if (messageText === '/start') {
        return this.sendDefaultMessage(chatId, phoneNumber, username);
      }

      await this.processWithMCP(chatId, messageText, phoneNumber, username);
    } catch (error) {
      console.error('Error handling message:', error);
      await this.sendErrorMessage(
        msg.chat.id,
        'Sorry, something went wrong. Please try again.'
      );
    }
  }

  async handleCallbackQuery(callbackQuery) {
    try {
      const chatId = callbackQuery.message.chat.id;
      const data = callbackQuery.data;
      const userId = callbackQuery.from.id;
      const username =
        callbackQuery.from.username || callbackQuery.from.first_name || 'User';

      console.log(`Callback from ${username} (${userId}): ${data}`);

      await bot.answerCallbackQuery(callbackQuery.id);

      const phoneNumber = extractPhoneNumber(callbackQuery.from);
      
      // Store chat ID for notifications
      await this.storeChatId(phoneNumber, chatId);

      if (data === 'create_account') {
        await this.sendDefaultMessage(chatId, phoneNumber, username);
      } else {
        await this.processWithMCP(
          chatId,
          data.replace('_', ' '),
          phoneNumber,
          username
        );
      }
    } catch (error) {
      console.error('Error handling callback query:', error);
      await this.sendErrorMessage(
        callbackQuery.message.chat.id,
        'Sorry, something went wrong. Please try again.'
      );
    }
  }

  /**
   * Store chat ID for notifications
   */
  async storeChatId(phoneNumber, chatId) {
    try {
      if (!phoneNumber) {
        console.log('No phone number available, skipping chat ID storage');
        return;
      }

      const { data, error } = await supabase
        .from('users')
        .select('telegram_chat_id')
        .eq('phone_number', phoneNumber)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Error checking existing chat ID:', error);
        return;
      }

      // If user exists and chat ID is different or missing, update it
      if (data && data.telegram_chat_id !== chatId) {
        const { error: updateError } = await supabase
          .from('users')
          .update({ telegram_chat_id: chatId })
          .eq('phone_number', phoneNumber);

        if (updateError) {
          console.error('Error updating chat ID:', updateError);
        } else {
          console.log(`✅ Updated chat ID for user ${phoneNumber}: ${chatId}`);
        }
      } else if (!data) {
        // User doesn't exist yet, we'll store chat ID when they create account
        console.log(`User ${phoneNumber} not found, chat ID will be stored when account is created`);
      }
    } catch (error) {
      console.error('Error storing chat ID:', error);
    }
  }

  /**
   * Send welcome notification when user creates account
   */
  async sendWelcomeNotification(phoneNumber, walletAddress) {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('telegram_chat_id')
        .eq('phone_number', phoneNumber)
        .single();

      if (error) {
        console.error('Error fetching user for welcome notification:', error);
        return;
      }

      if (data && data.telegram_chat_id) {
        await this.notificationService.sendWelcomeNotification(data.telegram_chat_id, walletAddress);
      }
    } catch (error) {
      console.error('Error sending welcome notification:', error);
    }
  }

  async processWithMCP(chatId, message, phoneNumber, username) {
    try {
      await bot.sendChatAction(chatId, 'typing');

      // Import mcpService dynamically to avoid circular dependency
      const mcpService = require('../helpers/mcp_service');
      const result = await mcpService.processChat(message, phoneNumber);

      if (result.success) {
        await bot.sendMessage(chatId, result.message, {
          parse_mode: 'Markdown',
          disable_web_page_preview: true,
        });
      } else {
        await bot.sendMessage(chatId, `${result.message}`);
      }
    } catch (error) {
      console.error('Error processing with MCP:', error);
      await bot.sendMessage(
        chatId,
        'Sorry, I encountered an error processing your request.'
      );
    }
  }

  async sendDefaultMessage(chatId, phoneNumber, username) {
    try {
      const prefilledText =
        'Hello Solana AI wallet, help me create an account my pin is ______';

      // Create inline keyboard with pre-filled message button
      // const keyboard = {
      //   reply_markup: {
      //     inline_keyboard: [
      //       [
      //         {
      //           text: '💳 Create Account',
      //           switch_inline_query_current_chat: prefilledText
      //         }
      //       ],
      //       [
      //         {
      //           text: '💰 Check Balance',
      //           switch_inline_query_current_chat: 'What is my balance?'
      //         }
      //       ],
      //       [
      //         {
      //           text: '📍 Get Address',
      //           switch_inline_query_current_chat: 'What is my wallet address?'
      //         }
      //       ],
      //       [
      //         {
      //           text: '🚀 Deploy Account',
      //           switch_inline_query_current_chat: 'Deploy my account, my pin is ______'
      //         }
      //       ]
      //     ]
      //   }
      // };

      await bot.sendMessage(
        chatId,
        `👋 Welcome to Pagra AI Wallet!\n\n` +
          `Do you want me to create an account for you?\n\n`,
        {
          parse_mode: 'Markdown',
          // ...keyboard
        }
      );
    } catch (error) {
      console.error('Error sending default message:', error);
    }
  }

  async sendErrorMessage(chatId, message) {
    try {
      await bot.sendMessage(chatId, `${message}`);
    } catch (error) {
      console.error('Error sending error message:', error);
    }
  }

  async clearConversation(chatId, phoneNumber) {
    try {
      // Import mcpService dynamically to avoid circular dependency
      const mcpService = require('../helpers/mcp_service');
      mcpService.clearConversation(phoneNumber);
      await bot.sendMessage(
        chatId,
        formatMessage.success('Conversation history cleared!')
      );
    } catch (error) {
      console.error('Error clearing conversation:', error);
      await this.sendErrorMessage(
        chatId,
        'Failed to clear conversation history.'
      );
    }
  }

  async handleWebhook(req, res) {
    try {
      if (!bot) {
        return res.status(500).json({ error: 'Bot not initialized' });
      }

      await bot.processUpdate(req.body);
      res.status(200).json({ status: 'ok' });
    } catch (error) {
      console.error('Webhook error:', error);
      res.status(500).json({ error: 'Webhook processing failed' });
    }
  }

  async setWebhook(webhookUrl) {
    try {
      if (!bot) {
        throw new Error('Bot not initialized');
      }

      await bot.setWebHook(webhookUrl);
      console.log(`Webhook set to: ${webhookUrl}`);
    } catch (error) {
      console.error('Error setting webhook:', error);
      throw error;
    }
  }

  startPolling() {
    try {
      if (!bot) {
        throw new Error('Bot not initialized');
      }

      bot.startPolling();
      console.log('Telegram bot polling started');
    } catch (error) {
      console.error('Error starting polling:', error);
      throw error;
    }
  }

  stopPolling() {
    try {
      if (bot) {
        bot.stopPolling();
        console.log('Telegram bot polling stopped');
      }
    } catch (error) {
      console.error('Error stopping polling:', error);
    }
  }
}

module.exports = new TelegramService();
