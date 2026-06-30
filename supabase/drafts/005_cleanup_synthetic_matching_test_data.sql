-- DO NOT EXECUTE DIRECTLY
-- Draft only: cleanup synthetic Phase M matching test data before launch.
-- Execute only after manually replacing A_USER_ID_HERE / B_USER_ID_HERE / MATCH_ID_HERE.
-- This draft is only for the synthetic test pair.
-- It deletes the single synthetic test match first, then synthetic preferences / mbti_results / profiles.
-- It does not delete Supabase Authentication users.
-- It must not be used for real user data.
-- Keep this file under supabase/drafts. Do not move it into migrations.

-- Placeholder guard: validates replacement UUIDs and prevents accidental duplicate cleanup target.
do $$
declare
  cleanup_a_user_id text := 'A_USER_ID_HERE';
  cleanup_b_user_id text := 'B_USER_ID_HERE';
  cleanup_match_id text := 'MATCH_ID_HERE';
  uuid_pattern constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if coalesce(btrim(cleanup_a_user_id), '') = ''
     or coalesce(btrim(cleanup_b_user_id), '') = ''
     or coalesce(btrim(cleanup_match_id), '') = '' then
    raise exception 'Replace all synthetic cleanup placeholders before executing this draft.';
  end if;

  if cleanup_a_user_id !~* uuid_pattern
     or cleanup_b_user_id !~* uuid_pattern
     or cleanup_match_id !~* uuid_pattern then
    raise exception 'Synthetic cleanup user ids and match id must be valid UUID strings.';
  end if;

  if cleanup_a_user_id = cleanup_b_user_id then
    raise exception 'Synthetic cleanup user ids must be different.';
  end if;
end $$;

-- 1. Delete exactly one synthetic test match by id and by the expected pair.
-- This guard prevents deleting any other match with the same users or any row with only a matching id.
delete from public.matches
where id = 'MATCH_ID_HERE'::uuid
  and (
    (user_a_id = 'A_USER_ID_HERE'::uuid and user_b_id = 'B_USER_ID_HERE'::uuid)
    or
    (user_a_id = 'B_USER_ID_HERE'::uuid and user_b_id = 'A_USER_ID_HERE'::uuid)
  )
returning id, week_key, status, score;

-- 2. Delete synthetic preferences for the two test users.
delete from public.preferences
where user_id in ('A_USER_ID_HERE'::uuid, 'B_USER_ID_HERE'::uuid)
returning user_id;

-- 3. Delete synthetic MBTI results for the two test users.
delete from public.mbti_results
where user_id in ('A_USER_ID_HERE'::uuid, 'B_USER_ID_HERE'::uuid)
returning user_id;

-- 4. Delete synthetic profiles for the two test users.
delete from public.profiles
where user_id in ('A_USER_ID_HERE'::uuid, 'B_USER_ID_HERE'::uuid)
returning user_id;

-- This draft intentionally does not delete auth.users.