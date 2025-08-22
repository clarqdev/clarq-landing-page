-- Enable Row Level Security (recommended by Supabase)
ALTER TABLE waitlist ENABLE ROW LEVEL SECURITY;

-- Drop any existing policies
DROP POLICY IF EXISTS "allow all inserts" ON waitlist;
DROP POLICY IF EXISTS "allow service role reads" ON waitlist;
DROP POLICY IF EXISTS "allow anon inserts only" ON waitlist;

-- Policy 1: Allow inserts from any source (for your server)
-- This is safe because we have a unique constraint on email
CREATE POLICY "allow_inserts_for_waitlist"
ON waitlist
FOR INSERT
WITH CHECK (true);

-- Policy 2: Allow reads only for authenticated users (optional)
-- This prevents public access to your waitlist data
CREATE POLICY "allow_reads_for_authenticated"
ON waitlist
FOR SELECT
USING (auth.role() = 'authenticated');

-- Policy 3: Allow service role full access (for admin operations)
CREATE POLICY "allow_service_role_full_access"
ON waitlist
FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');
