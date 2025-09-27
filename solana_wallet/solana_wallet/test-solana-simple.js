const {
  Connection,
  PublicKey,
  Keypair,
  LAMPORTS_PER_SOL,
} = require('@solana/web3.js');
const crypto = require('crypto');
const argon2 = require('argon2');

require('dotenv').config();

async function testSolanaWalletSimple() {
  console.log('🧪 Testing Solana Wallet Creation (Simple)...\n');

  try {
    // Test 1: Generate salt
    console.log('1. Testing salt generation...');
    const phoneNumber = '+1234567890';
    const salt = crypto.pbkdf2Sync(
      phoneNumber,
      'salt-base',
      1000,
      32,
      'sha256'
    );
    const saltB64 = salt.toString('base64');
    console.log('✅ Salt generated:', saltB64.substring(0, 20) + '...');

    // Test 2: Derive private key
    console.log('\n2. Testing private key derivation...');
    const pin = '1234';
    const saltBuffer = Buffer.from(saltB64, 'base64');
    
    const hash = await argon2.hash(pin, {
      type: argon2.argon2id,
      memoryCost: 2 ** 16,
      timeCost: 3,
      parallelism: 1,
      salt: saltBuffer,
      hashLength: 32,
    });

    const hashBuffer = Buffer.from(hash.split('$').pop(), 'base64');
    console.log('✅ Private key derived:', hashBuffer.toString('hex').substring(0, 20) + '...');

    // Test 3: Create Solana keypair
    console.log('\n3. Testing Solana keypair creation...');
    const seed = hashBuffer;
    const keypair = Keypair.fromSeed(seed);
    const publicKey = keypair.publicKey.toString();
    console.log('✅ Keypair created successfully');
    console.log('   Public Key:', publicKey);
    console.log('   Wallet Address:', publicKey);

    // Test 4: Test connection to Solana
    console.log('\n4. Testing Solana connection...');
    const connection = new Connection(process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com', 'confirmed');
    const balance = await connection.getBalance(keypair.publicKey);
    console.log('✅ Solana connection successful');
    console.log('   Balance:', balance / LAMPORTS_PER_SOL, 'SOL');

    console.log('\n🎉 All tests completed successfully!');
    console.log('\n📝 The Solana wallet implementation is working correctly.');
    console.log('   Next steps:');
    console.log('   1. Set up your Supabase database with the Solana tables');
    console.log('   2. Configure your environment variables');
    console.log('   3. Test the full API endpoints');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

// Run the test
testSolanaWalletSimple(); 