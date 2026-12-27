-- SQL commands to reload Supabase schema cache
-- Run these after making any database schema changes

-- Method 1: Via Supabase CLI (recommended)
-- supabase db reset

-- Method 2: Direct SQL to clear cache
-- Note: The following commands help refresh the schema cache
-- by forcing Supabase to re-read the current schema state.

-- Option A: Using pg_reload_extension (if uuid-ossp needs refresh)
-- select pg_reload_extension('uuid-ossp');

-- Option B: Direct schema cache flush via Supabase API
-- This is typically handled automatically, but if you experience
-- "Could not find the table" errors in the schema cache, try:

-- 1. Restart the Supabase instance
-- 2. Or run: supabase functions deploy --no-verify-jwt
-- 3. Or clear the Supabase dashboard cache

-- Method 3: Manual schema cache refresh (Supabase SQL editor)
-- After running schema.sql, policies.sql, or migrations:
-- 1. Go to Supabase Dashboard > SQL Editor
-- 2. Run a simple query to trigger cache refresh
-- 3. Or disconnect and reconnect the database connection

-- IMPORTANT: After running schema.sql, always run:
--   database/migrations/001_upgrade_existing.sql
-- followed by:
--   database/policies.sql
--   database/seed.sql

-- Verify tables are accessible:
select count(*) from public.applications;
select count(*) from public.saved_scholarships;
select count(*) from public.profiles;