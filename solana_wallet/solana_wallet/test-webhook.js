const express = require('express');
const app = express();

// Basic middleware
app.use(express.json());

// Simple webhook test endpoint
app.post('/api/telegram/webhook', (req, res) => {
  try {
    console.log('Webhook received:', req.body);
    res.status(200).json({ status: 'ok', message: 'Webhook processed' });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ error: 'Webhook processing failed', details: error.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Test server running on port ${PORT}`);
  console.log(`Webhook endpoint: http://localhost:${PORT}/api/telegram/webhook`);
}); 