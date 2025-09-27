-- Migration: Add notification columns to users table
-- Run this migration to add telegram_chat_id and notifications_enabled columns

-- Add telegram_chat_id column
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS telegram_chat_id bigint;

-- Add notifications_enabled column with default value true
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS notifications_enabled boolean DEFAULT true;

-- Add comment to document the new columns
COMMENT ON COLUMN public.users.telegram_chat_id IS 'Telegram chat ID for sending notifications to users';
COMMENT ON COLUMN public.users.notifications_enabled IS 'Whether the user has enabled notifications (default: true)';

-- Create index on telegram_chat_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_telegram_chat_id ON public.users(telegram_chat_id);

-- Create index on notifications_enabled for filtering
CREATE INDEX IF NOT EXISTS idx_users_notifications_enabled ON public.users(notifications_enabled);

-- Verify the migration
SELECT 
    column_name, 
    data_type, 
    is_nullable, 
    column_default
FROM information_schema.columns 
WHERE table_name = 'users' 
AND column_name IN ('telegram_chat_id', 'notifications_enabled')
ORDER BY column_name; 