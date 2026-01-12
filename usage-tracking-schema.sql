-- Usage tracking table for API calls
CREATE TABLE IF NOT EXISTS usage_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  mode TEXT,
  input_length INTEGER,
  output_length INTEGER,
  tokens_used INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast user lookups
CREATE INDEX IF NOT EXISTS idx_usage_logs_user_id ON usage_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_usage_logs_created_at ON usage_logs(created_at);

-- Enable RLS
ALTER TABLE usage_logs ENABLE ROW LEVEL SECURITY;

-- Users can only read their own usage
CREATE POLICY "users_read_own_usage" ON usage_logs
  FOR SELECT USING (auth.uid() = user_id);

-- Service role can insert (server-side logging)
CREATE POLICY "service_role_insert_usage" ON usage_logs
  FOR INSERT WITH CHECK (true);

-- Service role full access
CREATE POLICY "service_role_full_access" ON usage_logs
  FOR ALL USING (auth.role() = 'service_role');
