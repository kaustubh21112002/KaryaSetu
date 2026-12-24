-- Manual SQL verification script for 0026_profiles_workspace_read.sql
-- (pgTAP is not configured in this repository; run these assertions in Supabase SQL Editor.)

-- 1. A member of workspace A can read a teammate's full_name:
--    Set request.jwt.claim.sub to member_a_user_id and role to authenticated.
--    SELECT id, full_name FROM public.profiles WHERE id = teammate_user_id;
--    Expected: 1 row returned with teammate's full_name.

-- 2. A non-member cannot read that profile:
--    Set request.jwt.claim.sub to outsider_user_id and role to authenticated.
--    SELECT id, full_name FROM public.profiles WHERE id = teammate_user_id;
--    Expected: 0 rows returned.

-- 3. A member cannot read a teammate's email column:
--    Set request.jwt.claim.sub to member_a_user_id and role to authenticated.
--    SELECT email FROM public.profiles WHERE id = teammate_user_id;
--    Expected: ERROR: permission denied for table profiles (or column email).
