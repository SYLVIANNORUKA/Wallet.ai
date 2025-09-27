const TelegramBot = require('node-telegram-bot-api');

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

if (!TELEGRAM_BOT_TOKEN) {
  console.warn('TELEGRAM_BOT_TOKEN not found in environment variables');
}

const bot = TELEGRAM_BOT_TOKEN
  ? new TelegramBot(TELEGRAM_BOT_TOKEN, { polling: false })
  : null;

const formatMessage = {
  error: message => `${message}`,
  success: message => `${message}`,
};

const extractPhoneNumber = telegramUser => {
  return `telegram_${telegramUser.id}`;
};

const validatePhoneNumber = phoneNumber => {
  return phoneNumber && phoneNumber.startsWith('telegram_');
};

module.exports = {
  bot,
  formatMessage,
  extractPhoneNumber,
  validatePhoneNumber,
  TELEGRAM_BOT_TOKEN,
};
