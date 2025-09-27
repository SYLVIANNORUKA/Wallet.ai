-- Migration: Create Solana tables
-- This migration creates the Solana-specific tables for the wallet application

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

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_users_solana_phone_number ON public.users_solana(phone_number);
CREATE INDEX IF NOT EXISTS idx_users_solana_wallet_address ON public.users_solana(wallet_address);
CREATE INDEX IF NOT EXISTS idx_transactions_solana_sender ON public.transactions_solana(sender_phone_number);
CREATE INDEX IF NOT EXISTS idx_transactions_solana_receiver ON public.transactions_solana(receiver_phone_number);
CREATE INDEX IF NOT EXISTS idx_transactions_solana_created_at ON public.transactions_solana(created_at);

-- Enable Row Level Security (RLS)
ALTER TABLE public.users_solana ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions_solana ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for users_solana
CREATE POLICY "Users can view their own data" ON public.users_solana
  FOR SELECT USING (auth.jwt() ->> 'phone_number' = phone_number);

CREATE POLICY "Users can insert their own data" ON public.users_solana
  FOR INSERT WITH CHECK (auth.jwt() ->> 'phone_number' = phone_number);

CREATE POLICY "Users can update their own data" ON public.users_solana
  FOR UPDATE USING (auth.jwt() ->> 'phone_number' = phone_number);

-- Create RLS policies for transactions_solana
CREATE POLICY "Users can view their own transactions" ON public.transactions_solana
  FOR SELECT USING (
    auth.jwt() ->> 'phone_number' = sender_phone_number OR 
    auth.jwt() ->> 'phone_number' = receiver_phone_number
  );

CREATE POLICY "Users can insert their own transactions" ON public.transactions_solana
  FOR INSERT WITH CHECK (auth.jwt() ->> 'phone_number' = sender_phone_number);

CREATE POLICY "Users can update their own transactions" ON public.transactions_solana
  FOR UPDATE USING (auth.jwt() ->> 'phone_number' = sender_phone_number);

-- Grant necessary permissions
GRANT ALL ON public.users_solana TO authenticated;
GRANT ALL ON public.transactions_solana TO authenticated;
GRANT USAGE ON SCHEMA public TO authenticated; 