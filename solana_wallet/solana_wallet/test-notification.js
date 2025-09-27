const NotificationService = require('./src/services/notification_service');

async function testNotification() {
  console.log('🧪 Testing SOL Transfer Notification...\n');

  try {
    const notificationService = new NotificationService();
    
    // Test notification data
    const transferDetails = {
      from: '8XKU7hg84NTmpCtsi5ixtnZuXMEhJ7ejMGNRmfzLbezW',
      to: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
      amount: '1000000000', // 1 SOL in lamports
      tokenContract: 'So11111111111111111111111111111111111111112',
      type: 'SOL'
    };
    
    const transactionHash = '5J7X9K2M4N6P8Q1R3S5T7U9V2W4X6Y8Z0A1B3C5D7E9F';
    const chatId = '123456789'; // Replace with actual chat ID
    
    console.log('Sending test notification...');
    console.log('Transfer Details:', transferDetails);
    console.log('Transaction Hash:', transactionHash);
    console.log('Chat ID:', chatId);
    
    const result = await notificationService.sendTokenReceivedNotification(
      chatId,
      transferDetails,
      transactionHash
    );
    
    if (result) {
      console.log('✅ Notification sent successfully!');
    } else {
      console.log('❌ Notification failed to send');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testNotification(); 