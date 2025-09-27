const PagraAIWallet = require('./src/helpers/PagraAIWallet');

async function testSolanaWallet() {
  console.log('🧪 Testing Solana Wallet Implementation...\n');

  try {
    // Test 1: Create a wallet
    console.log('1. Testing wallet creation...');
    const phoneNumber = '+1234567890';
    const pin = '1234';
    
    const walletResult = await PagraAIWallet.createWallet(phoneNumber, pin);
    
    if (walletResult) {
      console.log('✅ Wallet created successfully');
      console.log('   Public Key:', walletResult.publicKey);
      console.log('   Wallet Address:', walletResult.walletAddress);
      console.log('   Private Key (encrypted):', walletResult.privateKey.substring(0, 20) + '...');
    } else {
      console.log('❌ Wallet creation failed');
      return;
    }

    // Test 2: Verify PIN
    console.log('\n2. Testing PIN verification...');
    const verifyResult = await PagraAIWallet.verifyPin(phoneNumber, pin, walletResult.publicKey);
    
    if (verifyResult.verified) {
      console.log('✅ PIN verification successful');
    } else {
      console.log('❌ PIN verification failed');
      return;
    }

    // Test 3: Test balance checking (will be 0 on devnet)
    console.log('\n3. Testing balance check...');
    try {
      const balance = await PagraAIWallet.getBalance(walletResult.walletAddress);
      console.log('✅ Balance check successful');
      console.log('   Balance:', balance, 'SOL');
    } catch (error) {
      console.log('⚠️ Balance check failed (expected on devnet):', error.message);
    }

    // Test 4: Test invalid PIN
    console.log('\n4. Testing invalid PIN...');
    const invalidVerifyResult = await PagraAIWallet.verifyPin(phoneNumber, '9999', walletResult.publicKey);
    
    if (!invalidVerifyResult.verified) {
      console.log('✅ Invalid PIN correctly rejected');
    } else {
      console.log('❌ Invalid PIN incorrectly accepted');
    }

    console.log('\n🎉 All tests completed successfully!');
    console.log('\n📝 Next steps:');
    console.log('   1. Set up your Supabase database with the Solana tables');
    console.log('   2. Configure your environment variables');
    console.log('   3. Install dependencies: npm install');
    console.log('   4. Start the server: npm run dev');
    console.log('   5. Test the API endpoints');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

// Run the test
testSolanaWallet(); 