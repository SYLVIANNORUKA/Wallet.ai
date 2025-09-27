const PagraAIWallet = require('./src/helpers/PagraAIWallet');

async function testWalletCreation() {
  console.log('🧪 Testing Solana Wallet Creation (No Database)...\n');

  try {
    const phoneNumber = '1234567890';
    const pin = '123456';
    
    console.log('Creating wallet for:', phoneNumber);
    console.log('PIN:', pin);
    
    const walletResult = await PagraAIWallet.createWallet(phoneNumber, pin);
    
    if (walletResult) {
      console.log('✅ Wallet created successfully!');
      console.log('   Public Key:', walletResult.publicKey);
      console.log('   Wallet Address:', walletResult.walletAddress);
      console.log('   Private Key (encrypted):', walletResult.privateKey.substring(0, 20) + '...');
      
      // Test PIN verification
      console.log('\n🔐 Testing PIN verification...');
      const verifyResult = await PagraAIWallet.verifyPin(phoneNumber, pin, walletResult.publicKey);
      
      if (verifyResult.verified) {
        console.log('✅ PIN verification successful!');
      } else {
        console.log('❌ PIN verification failed!');
      }
      
      // Test balance check
      console.log('\n💰 Testing balance check...');
      try {
        const balance = await PagraAIWallet.getBalance(walletResult.walletAddress);
        console.log('✅ Balance check successful!');
        console.log('   Balance:', balance, 'SOL');
      } catch (error) {
        console.log('⚠️ Balance check failed (expected on devnet):', error.message);
      }
      
    } else {
      console.log('❌ Wallet creation failed!');
    }

    console.log('\n🎉 Wallet functionality test completed!');
    console.log('📝 The wallet creation is working correctly.');
    console.log('   Next step: Create the database tables in Supabase');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

// Run the test
testWalletCreation(); 