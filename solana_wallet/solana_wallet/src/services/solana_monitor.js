const { Connection, PublicKey } = require('@solana/web3.js');
const { supabase } = require('../config/supabase');
const NotificationService = require('./notification_service');

class SolanaMonitor {
  constructor() {
    this.connection = new Connection(process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com');
    this.notificationService = new NotificationService();
    this.isMonitoring = false;
    this.lastSignature = null;
    this.monitoringInterval = null;
    this.userAddresses = new Set();
    
    // Configurable monitoring interval (default: 1 minute)
    this.monitoringIntervalMs = parseInt(process.env.SOLANA_MONITOR_INTERVAL_MS) || 60000;
    console.log(`⏰ Solana monitor configured with ${this.monitoringIntervalMs/1000}s interval`);
  }

  /**
   * Start monitoring Solana blockchain for SOL transfers
   */
  async startMonitoring() {
    if (this.isMonitoring) {
      console.log('Solana monitoring already running');
      return;
    }

    try {
      console.log('🚀 Starting Solana blockchain monitoring...');
      
      // Load user addresses from database
      await this.loadUserAddresses();
      
      this.isMonitoring = true;
      
      // Monitor at configured interval
      this.monitoringInterval = setInterval(async () => {
        await this.checkNewTransactions();
      }, this.monitoringIntervalMs);
      
      console.log('✅ Solana blockchain monitoring started successfully');
    } catch (error) {
      console.error('❌ Failed to start Solana monitoring:', error);
      throw error;
    }
  }

  /**
   * Stop monitoring Solana blockchain
   */
  stopMonitoring() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    this.isMonitoring = false;
    console.log('🛑 Solana blockchain monitoring stopped');
  }

  /**
   * Load user addresses from database
   */
  async loadUserAddresses() {
    try {
      const { data: users, error } = await supabase
        .from('users_solana')
        .select('wallet_address');

      if (error) {
        console.error('Error loading user addresses:', error);
        return;
      }

      this.userAddresses.clear();
      users.forEach(user => {
        if (user.wallet_address) {
          this.userAddresses.add(user.wallet_address);
        }
      });

      console.log(`📋 Loaded ${this.userAddresses.size} user addresses for monitoring`);
    } catch (error) {
      console.error('Error loading user addresses:', error);
    }
  }

  /**
   * Check for new transactions
   */
  async checkNewTransactions() {
    try {
      console.log('🔍 Checking for new SOL transactions...');
      
      // Get recent signatures with rate limiting
      const signatures = await this.connection.getSignaturesForAddress(
        new PublicKey('11111111111111111111111111111111'), // System Program
        { limit: 5 } // Reduced limit to avoid rate limiting
      );

      console.log(`📊 Found ${signatures.length} recent transactions`);

      for (const sigInfo of signatures) {
        if (this.lastSignature && sigInfo.signature === this.lastSignature) {
          console.log('⏭️ Already processed, stopping...');
          break; // Already processed
        }

        // Add small delay between processing transactions to avoid rate limiting
        await this.processTransaction(sigInfo.signature);
        await new Promise(resolve => setTimeout(resolve, 100)); // 100ms delay
      }

      if (signatures.length > 0) {
        this.lastSignature = signatures[0].signature;
        console.log(`📝 Updated last signature: ${this.lastSignature.slice(0, 8)}...`);
      }
    } catch (error) {
      console.error('Error checking new transactions:', error);
      
      // If we get rate limited, wait longer before next check
      if (error.message.includes('429') || error.message.includes('Too Many Requests')) {
        console.log('⏳ Rate limited, waiting 2 minutes before next check...');
        await new Promise(resolve => setTimeout(resolve, 120000)); // 2 minutes
      }
    }
  }

  /**
   * Process a specific transaction
   */
  async processTransaction(signature) {
    try {
      console.log(`🔍 Processing transaction: ${signature.slice(0, 8)}...`);
      
      const transaction = await this.connection.getTransaction(signature, {
        commitment: 'confirmed',
        maxSupportedTransactionVersion: 0
      });

      if (!transaction || !transaction.meta) {
        console.log(`⏭️ Skipping transaction ${signature.slice(0, 8)}... (no metadata)`);
        return;
      }

      // Check if this is a SOL transfer
      if (this.isSOLTransfer(transaction)) {
        console.log(`💰 SOL transfer detected in transaction ${signature.slice(0, 8)}...`);
        await this.handleSOLTransfer(transaction, signature);
      } else {
        console.log(`⏭️ Skipping transaction ${signature.slice(0, 8)}... (not a SOL transfer)`);
      }
    } catch (error) {
      console.error(`Error processing transaction ${signature.slice(0, 8)}...:`, error.message);
      
      // If rate limited, wait before processing next transaction
      if (error.message.includes('429') || error.message.includes('Too Many Requests')) {
        console.log('⏳ Rate limited during transaction processing, waiting 30 seconds...');
        await new Promise(resolve => setTimeout(resolve, 30000)); // 30 seconds
      }
    }
  }

  /**
   * Check if transaction is a SOL transfer
   */
  isSOLTransfer(transaction) {
    try {
      // Check if transaction involves System Program (SOL transfers)
      const systemProgramId = '11111111111111111111111111111111';
      
      for (const instruction of transaction.transaction.message.instructions) {
        const programId = transaction.transaction.message.accountKeys[instruction.programIdIndex];
        if (programId === systemProgramId) {
          return true;
        }
      }
      
      return false;
    } catch (error) {
      console.error('Error checking if transaction is SOL transfer:', error);
      return false;
    }
  }

  /**
   * Handle SOL transfer and send notifications
   */
  async handleSOLTransfer(transaction, signature) {
    try {
      const transferDetails = this.extractSOLTransferDetails(transaction);
      
      if (!transferDetails) {
        return;
      }

      // Check if recipient is one of our users
      if (this.userAddresses.has(transferDetails.to)) {
        console.log(`💰 SOL transfer detected to user: ${transferDetails.to}`);
        
        // Find user by address
        const user = await this.findUserByAddress(transferDetails.to);
        
        if (user) {
          // Send notification
          await this.notificationService.sendTokenReceivedNotification(
            user.phone_number,
            transferDetails,
            signature
          );

          // Log transfer to database
          await this.logTransfer(transferDetails, signature);
        }
      }
    } catch (error) {
      console.error('Error handling SOL transfer:', error);
    }
  }

  /**
   * Extract SOL transfer details from transaction
   */
  extractSOLTransferDetails(transaction) {
    try {
      const preBalances = transaction.meta.preBalances;
      const postBalances = transaction.meta.postBalances;
      const accountKeys = transaction.transaction.message.accountKeys;

      // Find accounts with balance changes
      const balanceChanges = [];
      for (let i = 0; i < accountKeys.length; i++) {
        const change = postBalances[i] - preBalances[i];
        if (change !== 0) {
          balanceChanges.push({
            address: accountKeys[i],
            change: change
          });
        }
      }

      // Find sender (negative change) and receiver (positive change)
      const sender = balanceChanges.find(change => change.change < 0);
      const receiver = balanceChanges.find(change => change.change > 0);

      if (sender && receiver) {
        return {
          from: sender.address,
          to: receiver.address,
          amount: receiver.change.toString(),
          tokenContract: 'So11111111111111111111111111111111111111112', // SOL mint address
          type: 'SOL'
        };
      }

      return null;
    } catch (error) {
      console.error('Error extracting SOL transfer details:', error);
      return null;
    }
  }

  /**
   * Find user by wallet address
   */
  async findUserByAddress(address) {
    try {
      const { data: users, error } = await supabase
        .from('users_solana')
        .select('phone_number, wallet_address')
        .eq('wallet_address', address)
        .single();

      if (error) {
        console.error('Error finding user by address:', error);
        return null;
      }

      return users;
    } catch (error) {
      console.error('Error finding user by address:', error);
      return null;
    }
  }

  /**
   * Log transfer to database
   */
  async logTransfer(transferDetails, signature) {
    try {
      const { error } = await supabase
        .from('transactions_solana')
        .insert({
          sender_address: transferDetails.from,
          receiver_address: transferDetails.to,
          amount: transferDetails.amount,
          token_contract: transferDetails.tokenContract,
          transaction_hash: signature,
          status: 'completed',
          created_at: new Date().toISOString()
        });

      if (error) {
        console.error('Error logging transfer:', error);
      } else {
        console.log(`📝 Transfer logged to database: ${signature}`);
      }
    } catch (error) {
      console.error('Error logging transfer:', error);
    }
  }

  /**
   * Get monitoring status
   */
  getStatus() {
    return {
      isMonitoring: this.isMonitoring,
      userAddressesCount: this.userAddresses.size,
      lastSignature: this.lastSignature
    };
  }

  /**
   * Refresh user addresses from database
   */
  async refreshUserAddresses() {
    await this.loadUserAddresses();
  }
}

module.exports = new SolanaMonitor(); 