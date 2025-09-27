const express = require('express');
const router = express.Router();
const SolanaMonitor = require('../services/solana_monitor');
const { supabase } = require('../config/supabase');

/**
 * Solana blockchain monitoring endpoints
 */
router.post('/monitor/start', async (req, res) => {
  try {
    await SolanaMonitor.startMonitoring();
    res.json({
      success: true,
      message: 'Solana blockchain monitoring started successfully',
      status: SolanaMonitor.getStatus()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error starting Solana monitoring',
      error: error.message
    });
  }
});

router.post('/monitor/stop', async (req, res) => {
  try {
    SolanaMonitor.stopMonitoring();
    res.json({
      success: true,
      message: 'Solana blockchain monitoring stopped successfully',
      status: SolanaMonitor.getStatus()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error stopping Solana monitoring',
      error: error.message
    });
  }
});

router.get('/monitor/status', async (req, res) => {
  try {
    res.json({
      success: true,
      status: SolanaMonitor.getStatus()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error getting monitoring status',
      error: error.message
    });
  }
});

/**
 * Update user notification preferences
 */
router.put('/users/:phoneNumber/notifications', async (req, res) => {
  try {
    const { phoneNumber } = req.params;
    const { enabled, telegram_chat_id } = req.body;

    const updateData = {};
    if (enabled !== undefined) {
      updateData.notifications_enabled = enabled;
    }
    if (telegram_chat_id !== undefined) {
      updateData.telegram_chat_id = telegram_chat_id;
    }

    const { data, error } = await supabase
      .from('users_solana')
      .update(updateData)
      .eq('phone_number', phoneNumber)
      .select();

    if (error) {
      console.error('Database error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to update notification preferences',
        error: error.message
      });
    }

    if (!data || data.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'Notification preferences updated successfully',
      data: data[0]
    });
  } catch (error) {
    console.error('Error updating notification preferences:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update notification preferences',
      error: error.message
    });
  }
});

/**
 * Get user notification preferences
 */
router.get('/users/:phoneNumber/notifications', async (req, res) => {
  try {
    const { phoneNumber } = req.params;

    const { data, error } = await supabase
      .from('users_solana')
      .select('telegram_chat_id, notifications_enabled')
      .eq('phone_number', phoneNumber)
      .single();

    if (error) {
      console.error('Database error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to get notification preferences',
        error: error.message
      });
    }

    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: {
        telegram_chat_id: data.telegram_chat_id,
        notifications_enabled: data.notifications_enabled
      }
    });
  } catch (error) {
    console.error('Error getting notification preferences:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get notification preferences',
      error: error.message
    });
  }
});

/**
 * Test notification for a user
 */
router.post('/users/:phoneNumber/test-notification', async (req, res) => {
  try {
    const { phoneNumber } = req.params;

    const { data, error } = await supabase
      .from('users_solana')
      .select('telegram_chat_id, notifications_enabled')
      .eq('phone_number', phoneNumber)
      .single();

    if (error) {
      console.error('Database error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to get user data',
        error: error.message
      });
    }

    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (!data.telegram_chat_id) {
      return res.status(400).json({
        success: false,
        message: 'User has no Telegram chat ID stored'
      });
    }

    if (!data.notifications_enabled) {
      return res.status(400).json({
        success: false,
        message: 'Notifications are disabled for this user'
      });
    }

    // Send test notification
    const NotificationService = require('../services/notification_service');
    const notificationService = new NotificationService();
    
    const success = await notificationService.sendTokenReceivedNotification(
      data.telegram_chat_id,
      {
        from: '11111111111111111111111111111111',
        to: '22222222222222222222222222222222',
        amount: '1000000000', // 1 SOL in lamports
        tokenContract: 'So11111111111111111111111111111111111111112',
        type: 'SOL'
      },
      '3333333333333333333333333333333333333333333333333333333333333333'
    );

    if (success) {
      res.json({
        success: true,
        message: 'Test notification sent successfully'
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Failed to send test notification'
      });
    }
  } catch (error) {
    console.error('Error sending test notification:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send test notification',
      error: error.message
    });
  }
});

/**
 * Get recent transactions for monitoring
 */
router.get('/transactions/recent', async (req, res) => {
  try {
    const { limit = 50, offset = 0 } = req.query;

    const { data, error } = await supabase
      .from('transactions_solana')
      .select('*')
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Database error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to get recent transactions',
        error: error.message
      });
    }

    res.json({
      success: true,
      data: data || []
    });
  } catch (error) {
    console.error('Error getting recent transactions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get recent transactions',
      error: error.message
    });
  }
});

module.exports = router; 