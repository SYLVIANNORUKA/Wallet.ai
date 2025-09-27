const { RpcProvider, constants } = require('starknet');
const { supabase } = require('../config/supabase');
const NotificationService = require('./notification_service');

class BlockchainMonitor {
  constructor() {
    this.provider = new RpcProvider({
      nodeUrl: process.env.RPC_URL,
    });
    this.notificationService = new NotificationService();
    this.isMonitoring = false;
    this.lastBlockNumber = null;
    this.monitoringInterval = null;
  }

  /**
   * Start monitoring blockchain for token transfers
   */
  async startMonitoring() {
    if (this.isMonitoring) {
      console.log('Blockchain monitoring already running');
      return;
    }

    try {
      console.log('🚀 Starting blockchain monitoring...');
      
      // Get current block number
      const currentBlock = await this.provider.getBlockNumber();
      this.lastBlockNumber = currentBlock;
      
      console.log(`📦 Starting from block: ${currentBlock}`);
      
      this.isMonitoring = true;
      
      // Monitor every 10 seconds
      this.monitoringInterval = setInterval(async () => {
        await this.checkNewBlocks();
      }, 10000);
      
      console.log('✅ Blockchain monitoring started successfully');
    } catch (error) {
      console.error('❌ Failed to start blockchain monitoring:', error);
      throw error;
    }
  }

  /**
   * Stop monitoring blockchain
   */
  stopMonitoring() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    this.isMonitoring = false;
    console.log('🛑 Blockchain monitoring stopped');
  }

  /**
   * Check for new blocks and process transactions
   */
  async checkNewBlocks() {
    try {
      const currentBlock = await this.provider.getBlockNumber();
      
      if (this.lastBlockNumber === null) {
        this.lastBlockNumber = currentBlock;
        return;
      }

      for (let blockNumber = this.lastBlockNumber + 1; blockNumber <= currentBlock; blockNumber++) {
        await this.processBlock(blockNumber);
      }
      
      this.lastBlockNumber = currentBlock;
    } catch (error) {
      console.error('Error checking new blocks:', error);
    }
  }

  /**
   * Process a specific block for token transfers
   */
  async processBlock(blockNumber) {
    try {
      console.log(`🔍 Processing block ${blockNumber}`);
      
      const block = await this.provider.getBlockWithTxs(blockNumber);
      
      if (!block.transactions || block.transactions.length === 0) {
        return;
      }

      for (const tx of block.transactions) {
        await this.processTransaction(tx, blockNumber);
      }
    } catch (error) {
      console.error(`Error processing block ${blockNumber}:`, error);
    }
  }

  /**
   * Process a transaction to check for token transfers
   */
  async processTransaction(transaction, blockNumber) {
    try {
      // Check if this is a token transfer transaction
      if (this.isTokenTransfer(transaction)) {
        console.log(`💰 Token transfer detected!`);
        await this.handleTokenTransfer(transaction, blockNumber);
      }
    } catch (error) {
      console.error('Error processing transaction:', error);
    }
  }

  /**
   * Check if transaction is a token transfer
   */
  isTokenTransfer(transaction) {
    if (transaction.type === 'INVOKE' && transaction.calls) {
      for (const call of transaction.calls) {
        if (call.entrypoint === 'transfer' || call.entrypoint === 'transferFrom') {
          return true;
        }
        if (call.entrypoint === '__execute__' && call.calls) {
          for (const subCall of call.calls) {
            if (subCall.entrypoint === 'transfer' || subCall.entrypoint === 'transferFrom') {
              return true;
            }
          }
        }
      }
    }
    
    // Check for direct INVOKE transactions without calls array
    if (transaction.type === 'INVOKE' && !transaction.calls && transaction.calldata) {
      const calldata = transaction.calldata || [];
      
      // Check if this is a multi-call format with transfer
      if (calldata.length >= 4) {
        const functionSelector = calldata[2];
        
        const transferSelectors = [
          '0x83afd3f4caedc6eebf44246fe54e38c95e3179a5ec9ea81740eca5b482d12e',
          '0x23b872dd',
          '0x83afd3f4',
        ];
        
        if (transferSelectors.includes(functionSelector)) {
          return true;
        }
      }
    }
    
    if (transaction.type === 'INVOKE') {
      console.log(`ℹ️ INVOKE transaction but no transfer calls found`);
    }
    
    return false;
  }

  /**
   * Handle token transfer and send notifications
   */
  async handleTokenTransfer(transaction, blockNumber) {
    try {
      
      const transferDetails = await this.extractTransferDetails(transaction);
      
      if (!transferDetails) {
        console.log(`❌ Could not extract transfer details`);
        return;
      }

      const recipientUser = await this.findUserByAddress(transferDetails.to);
      
      console.log(`👤 Recipient user found:`, recipientUser ? 'Yes' : 'No');
      if (recipientUser) {
        console.log(`   Phone: ${recipientUser.phone_number}`);
        console.log(`   Chat ID: ${recipientUser.telegram_chat_id}`);
        console.log(`   Notifications enabled: ${recipientUser.notifications_enabled}`);
      }
      
      if (recipientUser && recipientUser.telegram_chat_id && recipientUser.notifications_enabled) {
        console.log(`📱 Sending notification to chat ${recipientUser.telegram_chat_id}`);
        const success = await this.notificationService.sendTokenReceivedNotification(
          recipientUser.telegram_chat_id,
          transferDetails,
          transaction.transaction_hash
        );
        
        if (success) {
          console.log(`✅ Notification sent to user ${recipientUser.phone_number}`);
        } else {
          console.log(`❌ Failed to send notification to user ${recipientUser.phone_number}`);
        }
      } else {
        console.log(`⚠️ No notification sent - missing chat ID or notifications disabled`);
      }
      
      // Log the transfer for audit purposes
      await this.logTransfer(transferDetails, transaction, blockNumber);
      
    } catch (error) {
      console.error('Error handling token transfer:', error);
    }
  }

  /**
   * Extract transfer details from transaction
   */
  async extractTransferDetails(transaction) {
    try {
      if (transaction.type === 'INVOKE' && transaction.calls) {
        for (const call of transaction.calls) {
          if (call.entrypoint === 'transfer' || call.entrypoint === 'transferFrom') {
            // Parse calldata to extract amount and recipient
            const calldata = call.calldata || [];
            
            console.log(`📊 Calldata:`, calldata);
            
            if (calldata.length >= 2) {
              const amount = calldata[1]; 
              const recipient = calldata[0];
              
              console.log(`   Recipient: ${recipient}`);
              console.log(`   Amount: ${amount}`);
              console.log(`   Contract: ${call.contract_address}`);
              
              return {
                from: transaction.sender_address,
                to: recipient,
                amount: amount,
                tokenContract: call.contract_address,
                type: 'ERC20'
              };
            }
          }
          
          // Handle multi_call transactions
          if (call.entrypoint === '__execute__' && call.calls) {
            for (const subCall of call.calls) {
              if (subCall.entrypoint === 'transfer' || subCall.entrypoint === 'transferFrom') {
                const calldata = subCall.calldata || [];
                
                console.log(`📊 Multi-call calldata:`, calldata);
                
                if (calldata.length >= 2) {
                  const amount = calldata[1];
                  const recipient = calldata[0];
                  
                  console.log(`   Recipient: ${recipient}`);
                  console.log(`   Amount: ${amount}`);
                  console.log(`   Contract: ${subCall.contract_address}`);
                  
                  return {
                    from: transaction.sender_address,
                    to: recipient,
                    amount: amount,
                    tokenContract: subCall.contract_address,
                    type: 'ERC20'
                  };
                }
              }
            }
          }
        }
      }
      
      if (transaction.type === 'INVOKE' && !transaction.calls && transaction.calldata) {
        const calldata = transaction.calldata || [];
        
        console.log(`📊 Direct INVOKE calldata:`, calldata);
        
        if (calldata.length >= 6) {
          const contractAddress = calldata[1];
          const functionSelector = calldata[2];
          const recipient = calldata[4];
          const amount = calldata[5];
          
          console.log(`   Multi-call format detected:`);
          console.log(`   Contract: ${contractAddress}`);
          console.log(`   Function: ${functionSelector}`);
          console.log(`   Recipient: ${recipient}`);
          console.log(`   Amount: ${amount}`);
          
          return {
            from: transaction.sender_address,
            to: recipient,
            amount: amount,
            tokenContract: contractAddress,
            type: 'ERC20'
          };
        }
      }
      
      return null;
    } catch (error) {
      console.error('Error extracting transfer details:', error);
      return null;
    }
  }

  /**
   * Find user by wallet address
   */
  async findUserByAddress(address) {
    try {
      console.log(`🔍 Looking for user with address: ${address}`);
      
      // Try exact match first
      let { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('ozcontractaddress', address)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Database error finding user:', error);
        return null;
      }

      if (data) {
        console.log(`✅ Found user with exact address match`);
        return data;
      }

      // If no exact match, try with and without leading zeros
      console.log(`🔍 Trying address variations...`);
      
      // Try adding leading zero if address is 65 characters
      if (address.length === 65) {
        const paddedAddress = '0x0' + address.slice(2);
        console.log(`   Trying padded address: ${paddedAddress}`);
        
        const { data: paddedData, error: paddedError } = await supabase
          .from('users')
          .select('*')
          .eq('ozcontractaddress', paddedAddress)
          .single();

        if (!paddedError && paddedData) {
          console.log(`✅ Found user with padded address match`);
          return paddedData;
        }
      }

      // Try removing leading zero if address is 66 characters
      if (address.length === 66 && address.startsWith('0x0')) {
        const unpaddedAddress = '0x' + address.slice(3);
        console.log(`   Trying unpadded address: ${unpaddedAddress}`);
        
        const { data: unpaddedData, error: unpaddedError } = await supabase
          .from('users')
          .select('*')
          .eq('ozcontractaddress', unpaddedAddress)
          .single();

        if (!unpaddedError && unpaddedData) {
          console.log(`✅ Found user with unpadded address match`);
          return unpaddedData;
        }
      }

      console.log(`❌ No user found for address: ${address}`);
      return null;
    } catch (error) {
      console.error('Error finding user by address:', error);
      return null;
    }
  }

  /**
   * Log transfer for audit purposes
   */
  async logTransfer(transferDetails, transaction, blockNumber) {
    try {
      const { data, error } = await supabase
        .from('transactions')
        .insert({
          sender_address: transferDetails.from,
          receiver_address: transferDetails.to,
          amount: transferDetails.amount,
          transaction_hash: transaction.transaction_hash,
          status: 'completed',
          gas_used: transaction.gas_consumed,
          gas_price: transaction.gas_price
        });

      if (error) {
        console.error('Error logging transfer:', error);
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
      lastBlockNumber: this.lastBlockNumber,
      currentTime: new Date().toISOString()
    };
  }
}

module.exports = new BlockchainMonitor(); 