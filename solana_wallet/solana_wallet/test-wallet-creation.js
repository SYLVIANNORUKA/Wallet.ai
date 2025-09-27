const PagraAIWallet = require('./src/helpers/PagraAIWallet');

async function testWalletCreationWithPrivateKey() {
  console.log('🧪 Testing Wallet Creation with Private Key Display...\n');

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
      console.log('   Private Key:', walletResult.privateKey);
      
      console.log('\n📋 Sample response message:');
      console.log('✅ Solana wallet created successfully!');
      console.log('');
      console.log('💳 Your wallet address:');
      console.log(`${walletResult.walletAddress}`);
      console.log('');
      console.log('🔑 Your private key (SAVE THIS SECURELY):');
      console.log(`${walletResult.privateKey}`);
      console.log('');
      console.log('⚠️ SECURITY WARNING:');
      console.log('• Save your private key in a secure location');
      console.log('• Clear this chat immediately after saving');
      console.log('• Never share your private key with anyone');
      console.log('• Consider using a hardware wallet for large amounts');
      console.log('');
      console.log('💰 Next steps:');
      console.log('1. Fund this wallet address with SOL');
      console.log('2. Start sending and receiving tokens!');
      console.log('');
      console.log('🔔 You\'ll receive notifications when you receive tokens!');
      
    } else {
      console.log('❌ Wallet creation failed!');
    }

    console.log('\n🎉 Test completed!');
    console.log('📝 The wallet creation now shows the private key with security warnings.');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

// Run the test
testWalletCreationWithPrivateKey(); 