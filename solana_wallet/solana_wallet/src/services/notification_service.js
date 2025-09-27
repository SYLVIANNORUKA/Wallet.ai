const { bot } = require('../config/telegram');

class NotificationService {
  constructor() {
    this.bot = bot;
  }

  /**
   * Send notification when user receives tokens
   */
  async sendTokenReceivedNotification(chatId, transferDetails, transactionHash) {
    try {
      if (!this.bot) {
        console.error('Telegram bot not initialized');
        return false;
      }

      const message = this.formatTokenReceivedMessage(transferDetails, transactionHash);
      
      await this.bot.sendMessage(chatId, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
      });

      console.log(`✅ Token received notification sent to chat ${chatId}`);
      return true;
    } catch (error) {
      console.error('Error sending token received notification:', error);
      return false;
    }
  }

  /**
   * Format token received message
   */
  formatTokenReceivedMessage(transferDetails, transactionHash) {
    const amount = this.formatAmount(transferDetails.amount);
    const tokenSymbol = this.getTokenSymbol(transferDetails.tokenContract);
    
    const message = `🎉 *Token Received!*\n\n` +
      `💰 *Amount:* ${amount} ${tokenSymbol}\n` +
      `📤 *From:* \`${this.shortenAddress(transferDetails.from)}\`\n` +
      `📥 *To:* \`${this.shortenAddress(transferDetails.to)}\`\n` +
      `🔗 *Transaction:* [View on Explorer](https://explorer.solana.com/tx/${transactionHash}?cluster=devnet)\n\n` +
      `💡 *Quick Actions:*\n` +
      `• Check your balance: "What is my balance?"\n` +
      `• View transaction: "Show my recent transactions"`;

    return message;
  }

  /**
   * Format amount with proper decimals
   */
  formatAmount(amount) {
    try {
      // For Solana, amounts are typically in lamports (1 SOL = 1e9 lamports)
      // For SPL tokens, amounts are typically in the smallest unit (e.g., 1 USDC = 1e6)
      const decimals = 9; // Default for SOL
      const amountBN = BigInt(amount);
      const divisor = BigInt(10 ** decimals);
      
      const wholePart = amountBN / divisor;
      const decimalPart = amountBN % divisor;
      
      // Format decimal part with leading zeros
      const decimalStr = decimalPart.toString().padStart(decimals, '0');
      
      // Remove trailing zeros from decimal part
      const trimmedDecimal = decimalStr.replace(/0+$/, '');
      
      if (trimmedDecimal === '') {
        return wholePart.toString();
      } else {
        return `${wholePart}.${trimmedDecimal}`;
      }
    } catch (error) {
      console.error('Error formatting amount:', error);
      return amount.toString();
    }
  }

  /**
   * Get token symbol from mint address
   */
  getTokenSymbol(mintAddress) {
    // Common token mint addresses on Solana
    const tokenSymbols = {
      'So11111111111111111111111111111111111111112': 'SOL', // Native SOL
      'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v': 'USDC', // USDC
      'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB': 'USDT', // USDT
      'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263': 'BONK', // BONK
    };

    return tokenSymbols[mintAddress] || 'TOKEN';
  }

  /**
   * Shorten address for display
   */
  shortenAddress(address) {
    if (!address) return 'Unknown';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  }

  /**
   * Send balance update notification
   */
  async sendBalanceUpdateNotification(chatId, newBalance, tokenSymbol = 'ETH') {
    try {
      if (!this.bot) {
        console.error('Telegram bot not initialized');
        return false;
      }

      const message = `💰 *Balance Updated*\n\n` +
        `Your current balance: *${newBalance} ${tokenSymbol}*\n\n` +
        `💡 *Quick Actions:*\n` +
        `• Send tokens: "Send 0.1 SOL to [address]"\n` +
        `• View transactions: "Show my recent transactions"`;

      await this.bot.sendMessage(chatId, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
      });

      console.log(`✅ Balance update notification sent to chat ${chatId}`);
      return true;
    } catch (error) {
      console.error('Error sending balance update notification:', error);
      return false;
    }
  }

  /**
   * Send transaction status notification
   */
  async sendTransactionStatusNotification(chatId, status, transactionHash, details = {}) {
    try {
      if (!this.bot) {
        console.error('Telegram bot not initialized');
        return false;
      }

      let message = '';
      let emoji = '';

      switch (status) {
        case 'pending':
          emoji = '⏳';
          message = `${emoji} *Transaction Pending*\n\n` +
            `Your transaction is being processed...\n` +
            `🔗 [View on Explorer](https://explorer.solana.com/tx/${transactionHash}?cluster=devnet)`;
          break;
        
        case 'completed':
          emoji = '✅';
          message = `${emoji} *Transaction Completed*\n\n` +
            `Your transaction has been confirmed!\n` +
            `🔗 [View on Explorer](https://explorer.solana.com/tx/${transactionHash}?cluster=devnet)`;
          break;
        
        case 'failed':
          emoji = '❌';
          message = `${emoji} *Transaction Failed*\n\n` +
            `Your transaction could not be completed.\n` +
            `🔗 [View on Explorer](https://explorer.solana.com/tx/${transactionHash}?cluster=devnet)\n\n` +
            `💡 *Possible reasons:*\n` +
            `• Insufficient balance\n` +
            `• Invalid address\n` +
            `• Network congestion`;
          break;
        
        default:
          emoji = 'ℹ️';
          message = `${emoji} *Transaction Update*\n\n` +
            `Status: ${status}\n` +
            `🔗 [View on Explorer](https://explorer.solana.com/tx/${transactionHash}?cluster=devnet)`;
      }

      await this.bot.sendMessage(chatId, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
      });

      console.log(`✅ Transaction status notification sent to chat ${chatId}`);
      return true;
    } catch (error) {
      console.error('Error sending transaction status notification:', error);
      return false;
    }
  }

  /**
   * Send welcome notification for new users
   */
  async sendWelcomeNotification(chatId, walletAddress, privateKey) {
    try {
      if (!this.bot) {
        console.error('Telegram bot not initialized');
        return false;
      }

      const message = `🎉 *Welcome to Solana AI Wallet!*\n\n` +
        `Your Solana wallet has been created successfully!\n\n` +
        `💳 *Your Wallet Address:*\n` +
        `\`${walletAddress}\`\n\n` +
        `🔑 *Your Private Key (SAVE THIS SECURELY):*\n` +
        `\`${privateKey}\`\n\n` +
        `⚠️ *SECURITY WARNING:*\n` +
        `• Save your private key in a secure location\n` +
        `• Clear this chat immediately after saving\n` +
        `• Never share your private key with anyone\n` +
        `• Consider using a hardware wallet for large amounts\n\n` +
        `💰 *Next Steps:*\n` +
        `1. Fund your wallet with some SOL\n` +
        `2. Start sending and receiving tokens!\n\n` +
        `💡 *Quick Commands:*\n` +
        `• "What is my balance?" - Check balance\n` +
        `• "Send [amount] SOL to [address]" - Send SOL\n` +
        `• "Show my transactions" - View history\n\n` +
        `🔔 *Notifications:* You'll receive notifications when you receive tokens!`;

      await this.bot.sendMessage(chatId, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
      });

      console.log(`✅ Welcome notification sent to chat ${chatId}`);
      return true;
    } catch (error) {
      console.error('Error sending welcome notification:', error);
      return false;
    }
  }

  /**
   * Send error notification
   */
  async sendErrorNotification(chatId, errorMessage) {
    try {
      if (!this.bot) {
        console.error('Telegram bot not initialized');
        return false;
      }

      const message = `❌ *Error Occurred*\n\n` +
        `${errorMessage}\n\n` +
        `💡 *Need help?* Try asking:\n` +
        `• "Help me with my wallet"\n` +
        `• "What went wrong?"`;

      await this.bot.sendMessage(chatId, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
      });

      console.log(`✅ Error notification sent to chat ${chatId}`);
      return true;
    } catch (error) {
      console.error('Error sending error notification:', error);
      return false;
    }
  }
}

module.exports = NotificationService; 