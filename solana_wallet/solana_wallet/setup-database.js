const { supabase } = require('./src/config/supabase');

async function setupDatabase() {
  console.log('🔧 Setting up Solana database tables...\n');

  try {
    // Test connection
    console.log('1. Testing Supabase connection...');
    const { data, error } = await supabase
      .from('users_solana')
      .select('count')
      .limit(1);

    if (error && error.code === '42501') {
      console.log('❌ Permission denied. The tables may not exist yet.');
      console.log('📝 Please run the migration SQL manually in your Supabase dashboard:');
      console.log('\n--- SQL to run ---');
      console.log(`
-- Create Solana users table
CREATE TABLE IF NOT EXISTS public.users_solana (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  phone_number character varying NOT NULL UNIQUE,
  public_key character varying NOT NULL,
  wallet_address character varying NOT NULL,
  private_key_encrypted text NOT NULL,
  telegram_chat_id bigint,
  notifications_enabled boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT users_solana_pkey PRIMARY KEY (id)
);

-- Create Solana transactions table
CREATE TABLE IF NOT EXISTS public.transactions_solana (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  sender_phone_number character varying NOT NULL,
  receiver_phone_number character varying,
  receiver_address character varying,
  sender_address character varying NOT NULL,
  amount numeric NOT NULL,
  transaction_hash character varying UNIQUE,
  status character varying DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  error_message text,
  gas_used bigint,
  gas_price numeric,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT transactions_solana_pkey PRIMARY KEY (id),
  CONSTRAINT fk_sender_user_solana FOREIGN KEY (sender_phone_number) REFERENCES public.users_solana(phone_number),
  CONSTRAINT fk_receiver_user_solana FOREIGN KEY (receiver_phone_number) REFERENCES public.users_solana(phone_number)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_users_solana_phone_number ON public.users_solana(phone_number);
CREATE INDEX IF NOT EXISTS idx_users_solana_wallet_address ON public.users_solana(wallet_address);
CREATE INDEX IF NOT EXISTS idx_transactions_solana_sender ON public.transactions_solana(sender_phone_number);
CREATE INDEX IF NOT EXISTS idx_transactions_solana_receiver ON public.transactions_solana(receiver_phone_number);
CREATE INDEX IF NOT EXISTS idx_transactions_solana_created_at ON public.transactions_solana(created_at);

-- Enable RLS
ALTER TABLE public.users_solana ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions_solana ENABLE ROW LEVEL SECURITY;

-- Grant permissions
GRANT ALL ON public.users_solana TO authenticated;
GRANT ALL ON public.transactions_solana TO authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;
      `);
      console.log('\n--- End SQL ---');
      return;
    }

    if (error) {
      console.error('❌ Database error:', error);
      return;
    }

    console.log('✅ Database connection successful!');
    console.log('✅ Tables exist and are accessible.');

    // Test creating a user
    console.log('\n2. Testing user creation...');
    const testUser = {
      phone_number: '1234567890',
      public_key: 'test_public_key',
      wallet_address: 'test_wallet_address',
      private_key_encrypted: 'test_private_key'
    };

    const { data: insertData, error: insertError } = await supabase
      .from('users_solana')
      .insert(testUser)
      .select();

    if (insertError) {
      console.error('❌ Error creating test user:', insertError);
    } else {
      console.log('✅ Test user created successfully!');
      
      // Clean up test user
      await supabase
        .from('users_solana')
        .delete()
        .eq('phone_number', '1234567890');
      
      console.log('✅ Test user cleaned up.');
    }

    console.log('\n🎉 Database setup complete!');
    console.log('📝 You can now test the API endpoints.');

  } catch (error) {
    console.error('❌ Setup failed:', error);
  }
}

setupDatabase(); 