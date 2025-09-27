const {
  Connection,
  PublicKey,
  Keypair,
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} = require('@solana/web3.js');
const { Token, TOKEN_PROGRAM_ID } = require('@solana/spl-token');
const crypto = require('crypto');
const argon2 = require('argon2');
const { supabase } = require('../config/supabase');

require('dotenv').config();

class PagraAIWallet {
  constructor() {
    this.connection = new Connection(process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com', 'confirmed');
    this.tokenMint = process.env.SOL_TOKEN_MINT ? new PublicKey(process.env.SOL_TOKEN_MINT) : null;
  }

  /**
   * Generate a deterministic salt from phone number
   */
  generateSalt(phone_number) {
    const salt = crypto.pbkdf2Sync(
      phone_number,
      'salt-base',
      1000,
      32,
      'sha256'
    );
    const saltB64 = salt.toString('base64');
    return saltB64;
  }

  /**
   * Derive private key using Argon2
   */
  async derivePrivateKeyArgon2(pin, salt) {
    try {
      const saltBuffer = Buffer.from(salt, 'base64');

      const hash = await argon2.hash(pin, {
        type: argon2.argon2id,
        memoryCost: 2 ** 16,
        timeCost: 3,
        parallelism: 1,
        salt: saltBuffer,
        hashLength: 32,
      });

      const hashBuffer = Buffer.from(hash.split('$').pop(), 'base64');
      
      // For Solana, we need to ensure the key is valid
      // We'll use the hash as a seed to generate a proper Solana keypair
      const seed = hashBuffer;
      
      // Create a deterministic keypair using the seed
      const keypair = Keypair.fromSeed(seed);
      
      return keypair.secretKey;
    } catch (error) {
      throw new Error(`Argon2 key derivation failed: ${error.message}`);
    }
  }

  /**
   * Create a new Solana wallet
   */
  async createWallet(phone_number, pin) {
    try {
      const salt = this.generateSalt(phone_number);
      const privateKeyBytes = await this.derivePrivateKeyArgon2(pin, salt);

      if (!privateKeyBytes) {
        throw new Error('Failed to generate private key');
      }

      // Create Solana keypair from derived private key
      const keypair = Keypair.fromSecretKey(privateKeyBytes);
      const publicKey = keypair.publicKey.toString();
      const privateKeyBase58 = Buffer.from(keypair.secretKey).toString('base64');

      return {
        privateKey: privateKeyBase58,
        publicKey: publicKey,
        walletAddress: publicKey,
        keypair: keypair,
      };
    } catch (error) {
      console.error('Create wallet error:', error);
      return null;
    }
  }

  /**
   * Verify PIN and return private key if valid
   */
  async verifyPin(phone_number, pin, storedPublicKey) {
    try {
      const salt = this.generateSalt(phone_number);
      const privateKeyBytes = await this.derivePrivateKeyArgon2(pin, salt);
      const keypair = Keypair.fromSecretKey(privateKeyBytes);
      const derivedPublicKey = keypair.publicKey.toString();
      
      if (derivedPublicKey === storedPublicKey) {
        return {
          verified: true,
          privateKey: Buffer.from(keypair.secretKey).toString('base64'),
          keypair: keypair,
        };
      }
      return {
        verified: false,
        privateKey: null,
        keypair: null,
      };
    } catch (error) {
      console.log(error);
      return {
        verified: false,
        privateKey: null,
        keypair: null,
      };
    }
  }

  /**
   * Get wallet balance (SOL)
   */
  async getBalance(wallet_address) {
    try {
      const publicKey = new PublicKey(wallet_address);
      const balance = await this.connection.getBalance(publicKey);
      const balanceInSOL = balance / LAMPORTS_PER_SOL;
      
      console.log('Balance in lamports:', balance);
      console.log('Balance in SOL:', balanceInSOL);

      return balanceInSOL;
    } catch (error) {
      console.error('Get balance error:', error);
      throw new Error('Failed to fetch balance');
    }
  }

  /**
   * Get token balance (SPL tokens)
   */
  async getTokenBalance(wallet_address, tokenMint = this.tokenMint) {
    try {
      if (!tokenMint) {
        throw new Error('Token mint not configured');
      }

      const publicKey = new PublicKey(wallet_address);
      const tokenAccounts = await this.connection.getParsedTokenAccountsByOwner(publicKey, {
        mint: tokenMint,
      });

      if (tokenAccounts.value.length === 0) {
        return 0;
      }

      const balance = tokenAccounts.value[0].account.data.parsed.info.tokenAmount.uiAmount;
      return balance;
    } catch (error) {
      console.error('Get token balance error:', error);
      return 0;
    }
  }

  /**
   * Transfer SOL
   */
  async transferSOL(privateKeyBase58, sender_address, receiver_address, amount) {
    try {
      const privateKeyBytes = Buffer.from(privateKeyBase58, 'base64');
      const keypair = Keypair.fromSecretKey(privateKeyBytes);
      
      const senderPublicKey = new PublicKey(sender_address);
      const receiverPublicKey = new PublicKey(receiver_address);
      
      const amountInLamports = Math.floor(amount * LAMPORTS_PER_SOL);

      const transaction = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: senderPublicKey,
          toPubkey: receiverPublicKey,
          lamports: amountInLamports,
        })
      );

      const signature = await sendAndConfirmTransaction(
        this.connection,
        transaction,
        [keypair]
      );

      console.log('Transaction signature:', signature);

      return {
        status: true,
        message: `Transfer successful, txn hash is https://explorer.solana.com/tx/${signature}?cluster=devnet`,
        transaction_hash: signature,
      };
    } catch (error) {
      console.log('Transfer SOL error:', error);

      if (error.message.includes('insufficient funds')) {
        return {
          status: false,
          message: 'Insufficient balance for transfer.',
        };
      }

      if (error.message.includes('network') || error.message.includes('connection')) {
        return {
          status: false,
          message: 'Network error. Please try again later.',
        };
      }

      return {
        status: false,
        message: `Transfer failed: ${error.message}`,
      };
    }
  }

  /**
   * Transfer SPL tokens
   */
  async transferToken(privateKeyBase58, sender_address, receiver_address, amount, tokenMint = this.tokenMint) {
    try {
      if (!tokenMint) {
        throw new Error('Token mint not configured');
      }

      const privateKeyBytes = Buffer.from(privateKeyBase58, 'base64');
      const keypair = Keypair.fromSecretKey(privateKeyBytes);
      
      const senderPublicKey = new PublicKey(sender_address);
      const receiverPublicKey = new PublicKey(receiver_address);

      // Get sender's token account
      const senderTokenAccounts = await this.connection.getParsedTokenAccountsByOwner(senderPublicKey, {
        mint: tokenMint,
      });

      if (senderTokenAccounts.value.length === 0) {
        return {
          status: false,
          message: 'No token account found for sender.',
        };
      }

      const senderTokenAccount = senderTokenAccounts.value[0].pubkey;

      // Get or create receiver's token account
      let receiverTokenAccount;
      const receiverTokenAccounts = await this.connection.getParsedTokenAccountsByOwner(receiverPublicKey, {
        mint: tokenMint,
      });

      if (receiverTokenAccounts.value.length === 0) {
        // Create associated token account for receiver
        const associatedTokenAccount = await Token.getAssociatedTokenAddress(
          tokenMint,
          receiverPublicKey,
          false,
          TOKEN_PROGRAM_ID
        );

        const transaction = new Transaction().add(
          Token.createAssociatedTokenAccountInstruction(
            keypair.publicKey,
            associatedTokenAccount,
            receiverPublicKey,
            tokenMint,
            TOKEN_PROGRAM_ID
          )
        );

        const signature = await sendAndConfirmTransaction(
          this.connection,
          transaction,
          [keypair]
        );

        receiverTokenAccount = associatedTokenAccount;
      } else {
        receiverTokenAccount = receiverTokenAccounts.value[0].pubkey;
      }

      // Transfer tokens
      const token = new Token(
        this.connection,
        tokenMint,
        TOKEN_PROGRAM_ID,
        keypair
      );

      const signature = await token.transfer(
        senderTokenAccount,
        receiverTokenAccount,
        keypair,
        [],
        amount * Math.pow(10, 9) // Assuming 9 decimals like USDC
      );

      console.log('Token transfer signature:', signature);

      return {
        status: true,
        message: `Token transfer successful, txn hash is https://explorer.solana.com/tx/${signature}?cluster=devnet`,
        transaction_hash: signature,
      };
    } catch (error) {
      console.log('Transfer token error:', error);

      if (error.message.includes('insufficient funds')) {
        return {
          status: false,
          message: 'Insufficient token balance for transfer.',
        };
      }

      if (error.message.includes('network') || error.message.includes('connection')) {
        return {
          status: false,
          message: 'Network error. Please try again later.',
        };
      }

      return {
        status: false,
        message: `Token transfer failed: ${error.message}`,
      };
    }
  }

  /**
   * Transfer funds (SOL or tokens based on configuration)
   */
  async transfer(privateKey, sender_address, receiver_address, amount) {
    try {
      // If token mint is configured, transfer tokens, otherwise transfer SOL
      if (this.tokenMint) {
        return await this.transferToken(privateKey, sender_address, receiver_address, amount);
      } else {
        return await this.transferSOL(privateKey, sender_address, receiver_address, amount);
      }
    } catch (error) {
      console.log('Transfer error:', error);
      return {
        status: false,
        message: `Transfer failed: ${error.message}`,
      };
    }
  }

  /**
   * Validate user exists in database
   */
  async validateUser(phone_number) {
    try {
      const { data, error } = await supabase
        .from('users_solana')
        .select('*')
        .eq('phone_number', phone_number)
        .single();

      if (error) {
        console.error('Database error:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Validate user error:', error);
      return null;
    }
  }

  /**
   * Get user wallet address
   */
  async getUserWalletAddress(phone_number) {
    try {
      const { data, error } = await supabase
        .from('users_solana')
        .select('wallet_address')
        .eq('phone_number', phone_number)
        .single();

      if (error) {
        console.error('Database error:', error);
        return null;
      }

      return data?.wallet_address || null;
    } catch (error) {
      console.error('Get wallet address error:', error);
      return null;
    }
  }
}

module.exports = new PagraAIWallet();
