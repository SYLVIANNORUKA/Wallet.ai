const { supabase } = require('../config/supabase');

const validateUser = async phone_number => {
  try {
    const { data, error } = await supabase
      .from('users_solana')
      .select(
        'phone_number, public_key, wallet_address, private_key_encrypted'
      )
      .eq('phone_number', phone_number)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      console.error('Database error in validateUser:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Validation error:', error);
    return null;
  }
};

const getUserWalletAddress = async phone_number => {
  try {
    const { data, error } = await supabase
      .from('users_solana')
      .select('wallet_address')
      .eq('phone_number', phone_number)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      console.error('Database error in getUserWalletAddress:', error);
      return null;
    }

    return data?.wallet_address;
  } catch (error) {
    console.error('Get wallet address error:', error);
    return null;
  }
};

const validatePhoneNumber = (req, res, next) => {
  const { phone_number } = req.body;
  if (!phone_number || phone_number.trim().length === 0) {
    return res.status(400).json({
      message: 'Phone number is required',
      status: false,
    });
  }
  next();
};

const validatePin = (req, res, next) => {
  const { pin } = req.body;
  if (!pin || pin.length !== 6 || !/^\d{6}$/.test(pin)) {
    return res.status(400).json({
      message: 'PIN must be exactly 6 digits',
      status: false,
    });
  }
  next();
};

module.exports = {
  validateUser,
  getUserWalletAddress,
  validatePhoneNumber,
  validatePin,
};
