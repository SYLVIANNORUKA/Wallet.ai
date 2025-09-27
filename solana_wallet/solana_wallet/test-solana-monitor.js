const SolanaMonitor = require('./src/services/solana_monitor');

async function testSolanaMonitor() {
  console.log('🧪 Testing Solana Blockchain Monitor...\n');

  try {
    // Test 1: Start monitoring
    console.log('1️⃣ Starting Solana monitoring...');
    await SolanaMonitor.startMonitoring();
    
    // Test 2: Get status
    console.log('2️⃣ Getting monitoring status...');
    const status = SolanaMonitor.getStatus();
    console.log('Status:', status);
    
    // Test 3: Wait a bit to see if it's working
    console.log('3️⃣ Monitoring for 10 seconds...');
    await new Promise(resolve => setTimeout(resolve, 10000));
    
    // Test 4: Get updated status
    console.log('4️⃣ Getting updated status...');
    const updatedStatus = SolanaMonitor.getStatus();
    console.log('Updated Status:', updatedStatus);
    
    // Test 5: Stop monitoring
    console.log('5️⃣ Stopping Solana monitoring...');
    SolanaMonitor.stopMonitoring();
    
    console.log('\n✅ Solana monitor test completed!');
    console.log('📝 The monitor should now detect SOL transfers and send notifications.');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

// Run the test
testSolanaMonitor(); 