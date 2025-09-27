-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

-- STARKNET TABLES (Original)
CREATE TABLE public.transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  sender_phone_number character varying NOT NULL,
  receiver_phone_number character varying,
  receiver_address character varying,
  sender_address character varying NOT NULL,
  amount numeric NOT NULL,
  transaction_hash character varying UNIQUE,
  status character varying DEFAULT 'pending'::character varying CHECK (status::text = ANY (ARRAY['pending'::character varying, 'completed'::character varying, 'failed'::character varying]::text[])),
  error_message text,
  gas_used bigint,
  gas_price numeric,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT transactions_pkey PRIMARY KEY (id),
  CONSTRAINT fk_sender_user FOREIGN KEY (sender_phone_number) REFERENCES public.users(phone_number),
  CONSTRAINT fk_receiver_user FOREIGN KEY (receiver_phone_number) REFERENCES public.users(phone_number)
);

CREATE TABLE public.users (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  phone_number character varying NOT NULL UNIQUE,
  starkkeypub character varying NOT NULL,
  ozcontractaddress character varying NOT NULL,
  isdeployed boolean DEFAULT false,
  ozaccountconstructorcalldata text NOT NULL,
  telegram_chat_id bigint,
  notifications_enabled boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT users_pkey PRIMARY KEY (id)
);

-- SOLANA TABLES (New)
CREATE TABLE public.users_solana (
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

CREATE TABLE public.transactions_solana (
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