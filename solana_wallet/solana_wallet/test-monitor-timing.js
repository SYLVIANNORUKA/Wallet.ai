const SolanaMonitor = require('./src/services/solana_monitor');

async function testMonitorTiming() {
  console.log('🧪 Testing Solana Monitor Timing...\n');

  try {
    // Test 1: Start monitoring with custom interval
    console.log('1️⃣ Starting Solana monitoring with 30-second interval...');
    
    // Set custom interval for testing
    process.env.SOLANA_MONITOR_INTERVAL_MS = '30000'; // 30 seconds for testing
    
    await SolanaMonitor.startMonitoring();
    
    // Test 2: Get status
    console.log('2️⃣ Getting monitoring status...');
    const status = SolanaMonitor.getStatus();
    console.log('Status:', status);
    
    // Test 3: Wait for 2 cycles to see timing
    console.log('3️⃣ Monitoring for 2 cycles (60 seconds)...');
    console.log('   This will test the 30-second interval and rate limiting...');
    
    for (let i = 1; i <= 2; i++) {
      console.log(`   Cycle ${i}/2 - waiting 30 seconds...`);
      await new Promise(resolve => setTimeout(resolve, 30000));
      
      const updatedStatus = SolanaMonitor.getStatus();
      console.log(`   Status after cycle ${i}:`, updatedStatus);
    }
    
    // Test 4: Stop monitoring
    console.log('4️⃣ Stopping Solana monitoring...');
    SolanaMonitor.stopMonitoring();
    
    console.log('\n✅ Monitor timing test completed!');
    console.log('📝 The monitor now checks every 1 minute by default to avoid rate limiting.');
    console.log('🔧 You can customize the interval with SOLANA_MONITOR_INTERVAL_MS environment variable.');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

// Run the test
testMonitorTiming(); 