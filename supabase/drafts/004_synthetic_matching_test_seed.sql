-- DO NOT EXECUTE DIRECTLY
-- Synthetic candidate seed template for local/development dry-run-real checks only.
-- Before executing, manually create two test users in Supabase Authentication -> Users.
-- Replace every placeholder before running this file:
--   A_USER_ID_HERE / B_USER_ID_HERE / A_TEST_EMAIL_HERE / B_TEST_EMAIL_HERE
-- Do not use real student emails.
-- The replacement emails must satisfy the profiles table email check, for example a synthetic @stumail.sdut.edu.cn-shaped test address.
-- Gender values use PostgreSQL Unicode escape to avoid encoding corruption: male U&'\7537', female U&'\5973'.
-- The two test users must be opposite gender. preferred_gender also uses Unicode escape.
-- This template only upserts profiles, mbti_results, and preferences.
-- Array values intentionally use simple ASCII slugs to avoid quoted-string mistakes.
-- Do not insert matches, match decisions, reports, block data, pause records,
-- contact-exchange records, first-message records, auth records, storage records,
-- login credentials, or browser credential data.

-- Placeholder guard: keep this block so invalid replacements fail early with a clear message.
-- It validates the replacement values by format and uniqueness; it does not compare a placeholder to itself.
do $$
declare
  seed_a_user_id text := 'A_USER_ID_HERE';
  seed_b_user_id text := 'B_USER_ID_HERE';
  seed_a_email text := 'A_TEST_EMAIL_HERE';
  seed_b_email text := 'B_TEST_EMAIL_HERE';
  uuid_pattern constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if coalesce(btrim(seed_a_user_id), '') = ''
    or coalesce(btrim(seed_b_user_id), '') = ''
    or coalesce(btrim(seed_a_email), '') = ''
    or coalesce(btrim(seed_b_email), '') = ''
  then
    raise exception 'Replace all synthetic seed placeholders before executing this template.';
  end if;

  if seed_a_user_id !~* uuid_pattern or seed_b_user_id !~* uuid_pattern then
    raise exception 'Synthetic seed user ids must be valid UUID strings.';
  end if;

  if position('@' in seed_a_email) <= 1 or position('@' in seed_b_email) <= 1 then
    raise exception 'Synthetic seed emails must contain @.';
  end if;

  if seed_a_user_id = seed_b_user_id then
    raise exception 'Synthetic seed user ids must be different.';
  end if;

  if lower(seed_a_email) = lower(seed_b_email) then
    raise exception 'Synthetic seed emails must be different.';
  end if;
end $$;

insert into public.profiles (
  user_id,
  email,
  gender,
  nickname,
  email_verified,
  age,
  grade,
  college,
  major,
  hometown,
  relationship_goal,
  height_cm,
  interests,
  campus_scene_preferences,
  activity_preferences,
  self_description,
  ideal_partner_description,
  profile_completed_at
)
select *
from (
  values
    (
      'A_USER_ID_HERE'::uuid,
      'A_TEST_EMAIL_HERE'::text,
      U&'\7537'::text,
      'Synthetic User A'::text,
      true,
      21,
      '2023'::text,
      'synthetic-college-a'::text,
      'synthetic-major-a'::text,
      'synthetic-hometown-a'::text,
      'steady-and-slow'::text,
      176,
      array['library-study', 'walking', 'movies', 'campus-drink']::text[],
      array['library-study', 'campus-walk', 'shared-meal', 'campus-drink']::text[],
      array['no-pressure-replies', 'slow-paced-chat', 'online-first']::text[],
      'synthetic-profile-a-slow-paced'::text,
      'ideal-sincere-boundary-slow-paced'::text,
      now()
    ),
    (
      'B_USER_ID_HERE'::uuid,
      'B_TEST_EMAIL_HERE'::text,
      U&'\5973'::text,
      'Synthetic User B'::text,
      true,
      20,
      '2023'::text,
      'synthetic-college-b'::text,
      'synthetic-major-b'::text,
      'synthetic-hometown-b'::text,
      'steady-and-slow'::text,
      164,
      array['library-study', 'walking', 'photography', 'campus-drink']::text[],
      array['library-study', 'campus-walk', 'shared-meal', 'campus-photo']::text[],
      array['no-pressure-replies', 'slow-paced-chat', 'online-first']::text[],
      'synthetic-profile-b-slow-paced'::text,
      'ideal-steady-boundary-slow-paced'::text,
      now()
    )
) as seed_profile (
  user_id,
  email,
  gender,
  nickname,
  email_verified,
  age,
  grade,
  college,
  major,
  hometown,
  relationship_goal,
  height_cm,
  interests,
  campus_scene_preferences,
  activity_preferences,
  self_description,
  ideal_partner_description,
  profile_completed_at
)
on conflict (user_id) do update
set
  email = excluded.email,
  gender = excluded.gender,
  nickname = excluded.nickname,
  email_verified = excluded.email_verified,
  age = excluded.age,
  grade = excluded.grade,
  college = excluded.college,
  major = excluded.major,
  hometown = excluded.hometown,
  relationship_goal = excluded.relationship_goal,
  height_cm = excluded.height_cm,
  interests = excluded.interests,
  campus_scene_preferences = excluded.campus_scene_preferences,
  activity_preferences = excluded.activity_preferences,
  self_description = excluded.self_description,
  ideal_partner_description = excluded.ideal_partner_description,
  profile_completed_at = excluded.profile_completed_at,
  updated_at = now();

insert into public.mbti_results (
  user_id,
  mbti_type,
  e_score,
  i_score,
  s_score,
  n_score,
  t_score,
  f_score,
  j_score,
  p_score,
  completed_at
)
values
  ('A_USER_ID_HERE'::uuid, 'INFJ', 6, 10, 7, 9, 6, 10, 9, 7, now()),
  ('B_USER_ID_HERE'::uuid, 'ENFP', 10, 6, 6, 10, 5, 11, 6, 10, now())
on conflict (user_id) do update
set
  mbti_type = excluded.mbti_type,
  e_score = excluded.e_score,
  i_score = excluded.i_score,
  s_score = excluded.s_score,
  n_score = excluded.n_score,
  t_score = excluded.t_score,
  f_score = excluded.f_score,
  j_score = excluded.j_score,
  p_score = excluded.p_score,
  completed_at = excluded.completed_at,
  updated_at = now();

insert into public.preferences (
  user_id,
  preferred_gender,
  min_height_cm,
  max_height_cm,
  preferred_grades,
  preferred_colleges,
  accept_different_college,
  accept_same_grade,
  prefer_has_photo,
  preferred_interests,
  preferred_scenes,
  preferred_activities,
  relationship_goal,
  chat_pace,
  meeting_preference,
  dealbreakers,
  ideal_partner_description
)
select *
from (
  values
    (
      'A_USER_ID_HERE'::uuid,
      U&'\5973'::text,
      150,
      180,
      array['2022', '2023', '2024']::text[],
      array['synthetic-college-a', 'synthetic-college-b']::text[],
      true,
      true,
      false,
      array['library-study', 'walking', 'campus-drink']::text[],
      array['library-study', 'campus-walk', 'shared-meal']::text[],
      array['no-pressure-replies', 'slow-paced-chat', 'online-first']::text[],
      array['steady-and-slow']::text[],
      array['no-pressure-replies', 'slow-paced-chat', 'online-first']::text[],
      array['library-study', 'shared-meal', 'campus-walk']::text[],
      array[]::text[],
      'ideal-sincere-boundary-slow-paced'::text
    ),
    (
      'B_USER_ID_HERE'::uuid,
      U&'\7537'::text,
      168,
      190,
      array['2022', '2023', '2024']::text[],
      array['synthetic-college-a', 'synthetic-college-b']::text[],
      true,
      true,
      false,
      array['library-study', 'walking', 'campus-drink']::text[],
      array['library-study', 'campus-walk', 'shared-meal']::text[],
      array['no-pressure-replies', 'slow-paced-chat', 'online-first']::text[],
      array['steady-and-slow']::text[],
      array['no-pressure-replies', 'slow-paced-chat', 'online-first']::text[],
      array['library-study', 'shared-meal', 'campus-walk']::text[],
      array[]::text[],
      'ideal-steady-boundary-slow-paced'::text
    )
) as seed_preferences (
  user_id,
  preferred_gender,
  min_height_cm,
  max_height_cm,
  preferred_grades,
  preferred_colleges,
  accept_different_college,
  accept_same_grade,
  prefer_has_photo,
  preferred_interests,
  preferred_scenes,
  preferred_activities,
  relationship_goal,
  chat_pace,
  meeting_preference,
  dealbreakers,
  ideal_partner_description
)
on conflict (user_id) do update
set
  preferred_gender = excluded.preferred_gender,
  min_height_cm = excluded.min_height_cm,
  max_height_cm = excluded.max_height_cm,
  preferred_grades = excluded.preferred_grades,
  preferred_colleges = excluded.preferred_colleges,
  accept_different_college = excluded.accept_different_college,
  accept_same_grade = excluded.accept_same_grade,
  prefer_has_photo = excluded.prefer_has_photo,
  preferred_interests = excluded.preferred_interests,
  preferred_scenes = excluded.preferred_scenes,
  preferred_activities = excluded.preferred_activities,
  relationship_goal = excluded.relationship_goal,
  chat_pace = excluded.chat_pace,
  meeting_preference = excluded.meeting_preference,
  dealbreakers = excluded.dealbreakers,
  ideal_partner_description = excluded.ideal_partner_description,
  updated_at = now();
