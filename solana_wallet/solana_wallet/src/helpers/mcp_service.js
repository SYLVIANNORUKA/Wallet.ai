const { anthropic, WALLET_TOOLS, SYSTEM_PROMPT } = require('../config/mcp');
const { validateUser, getUserWalletAddress } = require('./validation');
const { supabase } = require('../config/supabase');
const PagraAIWallet = require('./PagraAIWallet');
const telegramService = require('../services/telegram_service');

class MCPService {
  constructor() {
    this.conversationHistory = new Map();
  }

  async executeWalletTool(toolName, parameters, userPhoneNumber) {
    try {
      const enhancedParams = {
        ...parameters,
        phone_number: parameters.phone_number || userPhoneNumber,
      };

      switch (toolName) {
        case 'create_wallet':
          return await this.createWallet(enhancedParams);
        case 'deploy_account':
          return await this.deployAccount(enhancedParams);
        case 'get_wallet_address':
          return await this.getWalletAddress(enhancedParams);
        case 'get_balance':
          return await this.getBalance(enhancedParams);
        case 'transfer_funds':
          return await this.transferFunds(enhancedParams);
        case 'get_transactions':
          return await this.getTransactions(enhancedParams);
        case 'clear_chat':
          return await this.clearChat(enhancedParams);
        default:
          return {
            success: false,
            message: `Unknown tool: ${toolName}`,
          };
      }
    } catch (error) {
      console.error(`Error executing tool ${toolName}:`, error);
      return {
        success: false,
        message: `Error executing ${toolName}: ${error.message}`,
      };
    }
  }

  async createWallet({ phone_number, pin }) {
    try {
      if (!phone_number || phone_number.trim().length === 0) {
        return { success: false, message: 'Phone number is required' };
      }

      if (!pin || pin.length !== 6 || !/^\d{6}$/.test(pin)) {
        return { success: false, message: 'PIN must be exactly 6 digits' };
      }

      const existingUser = await validateUser(phone_number);
      if (existingUser) {
        return {
          success: false,
          message:
            'User already exists, you can proceed to carry out transactions',
        };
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
        return {
          success: false,
          message: 'Failed to create account, try again later',
        };
      }

      // Send welcome notification via Telegram
      await telegramService.sendWelcomeNotification(phone_number, walletAddress, privateKey);

      return {
        success: true,
        message: `✅ Solana wallet created successfully!\n\n💳 **Your wallet address:**\n\`${walletAddress}\`\n\n🔑 **Your private key (SAVE THIS SECURELY):**\n\`${privateKey}\`\n\n⚠️ **SECURITY WARNING:**\n• Save your private key in a secure location\n• Clear this chat immediately after saving\n• Never share your private key with anyone\n• Consider using a hardware wallet for large amounts\n\n💰 **Next steps:**\n1. Fund this wallet address with SOL\n2. Start sending and receiving tokens!\n\n🔔 *You'll receive notifications when you receive tokens!*`,
        data: { wallet_address: walletAddress, private_key: privateKey },
      };
    } catch (error) {
      return {
        success: false,
        message: `Error creating wallet: ${error.message}`,
      };
    }
  }

  async deployAccount({ phone_number, pin }) {
    try {
      if (!pin || pin.length !== 6 || !/^\d{6}$/.test(pin)) {
        return { success: false, message: 'PIN must be exactly 6 digits' };
      }

      const user = await validateUser(phone_number);
      if (!user) {
        return { success: false, message: 'User not found' };
      }

      // For Solana, accounts are created immediately - no deployment needed
      return {
        success: true,
        message: `✅ Your Solana wallet is already ready to use!\n\n💳 **Your wallet address:**\n\`${user.wallet_address}\`\n\n💰 **Next steps:**\n1. Fund this wallet address with SOL\n2. Start sending and receiving tokens!\n\n💡 *Solana accounts are created instantly - no deployment needed!*`,
        data: { wallet_address: user.wallet_address },
      };
    } catch (error) {
      return {
        success: false,
        message: `Error checking account: ${error.message}`,
      };
    }
  }

  async getWalletAddress({ phone_number }) {
    try {
      const walletAddress = await getUserWalletAddress(phone_number);
      if (!walletAddress) {
        return { success: false, message: 'User not found' };
      }

      return {
        success: true,
        message: `💳 **Your wallet address:**\n\`${walletAddress}\`\n\n💡 *Tap to copy the address above*`,
        data: { wallet_address: walletAddress },
      };
    } catch (error) {
      return {
        success: false,
        message: `Error getting wallet address: ${error.message}`,
      };
    }
  }

  async getBalance({ phone_number }) {
    try {
      const user = await validateUser(phone_number);
      if (!user) {
        return { success: false, message: 'User not found' };
      }

      const balance = await PagraAIWallet.getBalance(user.wallet_address);
      return {
        success: true,
        message: `💰 **Your balance:**\n\`${balance} SOL\``,
        data: { balance, currency: 'SOL' },
      };
    } catch (error) {
      return {
        success: false,
        message: `Error getting balance: ${error.message}`,
      };
    }
  }

  async transferFunds({
    phone_number,
    pin,
    amount,
    receiver_address,
    receiver_phone_number,
  }) {
    try {
      if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
        return { success: false, message: 'Amount must be a positive number' };
      }

      if (!receiver_address && !receiver_phone_number) {
        return {
          success: false,
          message: 'Receiver address or phone number is required',
        };
      }

      const user = await validateUser(phone_number);
      if (!user) {
        return { success: false, message: 'User not found' };
      }



      const { verified, privateKey } = await PagraAIWallet.verifyPin(
        phone_number,
        pin,
        user.public_key
      );
      if (!verified) {
        return { success: false, message: 'You have entered an invalid PIN' };
      }

      let finalReceiverAddress = receiver_address;
      let receiverUser = null;

      if (receiver_phone_number) {
        receiverUser = await validateUser(receiver_phone_number);
        if (!receiverUser) {
          return {
            success: false,
            message: 'Receiver is not a registered user',
          };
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
        return {
          success: false,
          message: 'Failed to create transaction record',
        };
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

      if (transaction_hash) updateData.transaction_hash = transaction_hash;
      if (gas_used) updateData.gas_used = gas_used;
      if (gas_price) updateData.gas_price = gas_price;
      if (!status) updateData.error_message = message;

      await supabase
        .from('transactions_solana')
        .update(updateData)
        .eq('id', transactionData.id);

      if (status) {
        return {
          success: true,
          message: message,
          data: {
            transaction_id: transactionData.id,
            transaction_hash: transaction_hash,
            amount: amount,
            receiver: finalReceiverAddress,
          },
        };
      }

      return { success: false, message: message };
    } catch (error) {
      return {
        success: false,
        message: `Error transferring funds: ${error.message}`,
      };
    }
  }

  async getTransactions({ phone_number, limit = 10, offset = 0 }) {
    try {
      const user = await validateUser(phone_number);
      if (!user) {
        return { success: false, message: 'User not found' };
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
        return {
          success: false,
          message: 'Failed to fetch transaction history',
        };
      }

      if (!transactions || transactions.length === 0) {
        return {
          success: true,
          message:
            '📋 **Transaction History**\n\nNo transactions found for your account.',
          data: {
            transactions: [],
            count: 0,
          },
        };
      }

      let formattedMessage = `📋 **Transaction History** (${transactions.length} transactions)\n\n`;

      transactions.forEach((tx, index) => {
        const date = new Date(tx.created_at).toLocaleDateString();
        const time = new Date(tx.created_at).toLocaleTimeString();
        const isSender = tx.sender_phone_number === phone_number;
        const direction = isSender ? '📤 Sent' : '📥 Received';
        const amount = parseFloat(tx.amount).toFixed(4);
        const status =
          tx.status === 'completed'
            ? '✅'
            : tx.status === 'failed'
              ? '❌'
              : '⏳';

        formattedMessage += `**${
          index + 1
        }. ${direction} ${amount} SOL** ${status}\n`;
        formattedMessage += `📅 ${date} at ${time}\n`;

        if (isSender) {
          formattedMessage += `👤 To: \`${tx.receiver_address}\`\n`;
          if (tx.receiver_phone_number) {
            formattedMessage += `📱 Phone: ${tx.receiver_phone_number}\n`;
          }
        } else {
          formattedMessage += `👤 From: \`${tx.sender_address}\`\n`;
          if (tx.sender_phone_number) {
            formattedMessage += `📱 Phone: ${tx.sender_phone_number}\n`;
          }
        }

        if (tx.transaction_hash) {
          formattedMessage += `🔗 [View Transaction](https://sepolia.voyager.online/tx/${tx.transaction_hash})\n`;
        }

        if (tx.status === 'failed' && tx.error_message) {
          formattedMessage += `❌ Error: ${tx.error_message}\n`;
        }

        formattedMessage += '\n';
      });

      return {
        success: true,
        message: formattedMessage.trim(),
        data: {
          transactions: transactions || [],
          count: transactions ? transactions.length : 0,
        },
      };
    } catch (error) {
      return {
        success: false,
        message: `Error getting transactions: ${error.message}`,
      };
    }
  }

  async processChat(userMessage, phoneNumber) {
    try {
      if (!this.conversationHistory.has(phoneNumber)) {
        this.conversationHistory.set(phoneNumber, []);
      }

      const history = this.conversationHistory.get(phoneNumber);

      // Check if this is likely a response to the welcome message
      const isWelcomeResponse = this.isWelcomeResponse(userMessage, history);
      
      history.push({
        role: 'user',
        content: userMessage,
      });

      if (history.length > 10) {
        history.splice(0, history.length - 10);
      }

      const contextualSystemPrompt = `${SYSTEM_PROMPT}

IMPORTANT: The user's phone number is ${phoneNumber}. When they ask about wallet operations without specifying a phone number, automatically use ${phoneNumber}. Only ask for a phone number if they're asking about operations for someone else.

${isWelcomeResponse ? 'CONTEXT: The user just responded to the welcome message asking if they want to create an account. Treat their response as a request to create an account and ask for their 6-digit PIN.' : ''}

For example:
- "What's my balance?" → Use phone number ${phoneNumber}
- "Deploy my account with PIN 123456" → Use phone number ${phoneNumber} as sender
- "Send 5 STRK to +1234567890" → Use phone number ${phoneNumber} as sender
- "yes" or "okay" (after welcome) → Ask for PIN to create account for ${phoneNumber}`;

      const messages = [];

      const recentHistory = history.slice(-6);
      recentHistory.forEach(msg => {
        messages.push({
          role: msg.role,
          content: msg.content,
        });
      });

      if (
        messages.length === 0 ||
        messages[messages.length - 1].content !== userMessage
      ) {
        messages.push({
          role: 'user',
          content: userMessage,
        });
      }

      const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1000,
        system: contextualSystemPrompt,
        messages: messages,
        tools: WALLET_TOOLS,
        tool_choice: { type: 'auto' },
      });

      let finalResponse = '';
      let toolResults = [];

      if (response.content) {
        for (const content of response.content) {
          if (content.type === 'text') {
            if (response.content.length === 1) {
              finalResponse += content.text;
            }
          } else if (content.type === 'tool_use') {
            const toolResult = await this.executeWalletTool(
              content.name,
              content.input,
              phoneNumber
            );
            toolResults.push({
              tool_name: content.name,
              result: toolResult,
            });

            if (toolResult.success) {
              finalResponse = toolResult.message;
            } else {
              finalResponse = `An error occured: ${toolResult.message}`;
            }
          }
        }
      }

      if (!finalResponse.trim()) {
        finalResponse =
          "I understand you want to use wallet services. Please provide more specific details about what you'd like to do (create wallet, check balance, transfer funds, etc.) along with your phone number and any other required information.";
      }

      history.push({
        role: 'assistant',
        content: finalResponse,
      });

      return {
        success: true,
        message: finalResponse,
        tool_results: toolResults,
        phone_number: phoneNumber,
      };
    } catch (error) {
      console.error('MCP processing error:', error);
      return {
        success: false,
        message:
          "I'm having trouble processing your request right now. Please try again later or contact support if the issue persists.",
        error: error.message,
      };
    }
  }

  /**
   * Check if the user message is likely a response to the welcome message
   */
  isWelcomeResponse(userMessage, history) {
    if (!history || history.length === 0) {
      return false;
    }

    // Check if the last assistant message was the welcome message
    const lastAssistantMessage = history
      .slice()
      .reverse()
      .find(msg => msg.role === 'assistant');

    if (!lastAssistantMessage) {
      return false;
    }

    const isWelcomeMessage = lastAssistantMessage.content.includes('Welcome to Pagra AI Wallet') ||
                            lastAssistantMessage.content.includes('Do you want me to create an account');

    if (!isWelcomeMessage) {
      return false;
    }

    // Check if user response is affirmative
    const affirmativeResponses = [
      'yes', 'yeah', 'yep', 'sure', 'okay', 'ok', 'alright', 'fine',
      'create', 'create account', 'make account', 'start', 'begin',
      'i want to', 'i\'d like to', 'please', 'go ahead',
      '👍', '✅', 'sounds good', 'let\'s do it', 'good', 'great'
    ];

    const userMessageLower = userMessage.toLowerCase().trim();
    
    return affirmativeResponses.some(response => 
      userMessageLower.includes(response) || 
      userMessageLower === response
    );
  }

  clearConversation(phoneNumber) {
    this.conversationHistory.delete(phoneNumber);
  }

  getConversationHistory(phoneNumber) {
    return this.conversationHistory.get(phoneNumber) || [];
  }

  async clearChat({ phone_number }) {
    try {
      this.clearConversation(phone_number);
      return {
        success: true,
        message: `🗑️ **Chat History Cleared!**\n\n✅ Your conversation history has been cleared.\n\n🔒 **Security Reminder:**\n• Make sure you've saved your private key securely\n• Consider clearing your device's chat history as well\n• Never share your private key with anyone\n\n💡 *You can continue using the wallet normally.*`,
      };
    } catch (error) {
      return {
        success: false,
        message: `Error clearing chat: ${error.message}`,
      };
    }
  }
}

module.exports = new MCPService();
