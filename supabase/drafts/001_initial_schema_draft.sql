-- DRAFT ONLY
-- DO NOT EXECUTE
-- This migration is a local draft and has not been executed.
-- Review RLS policies manually before applying to any Supabase project.
-- Do not expose service_role keys to the frontend.
--
-- Product constraints:
-- - Campus email is the only formal contact channel.
-- - Only @stumail.sdut.edu.cn student emails are allowed.
-- - Full email addresses must stay hidden until both matched users consent.
-- - This draft does not implement chat, phone/QQ/WeChat collection, or photo upload.

create extension if not exists "pgcrypto";

-- =========================================================
-- profiles
-- One row per authenticated user. This table intentionally combines
-- app-level user status with profile fields for the first real-data phase.
-- If admin requirements grow, role/status can later move to a separate app_users table.
-- =========================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  email_domain text not null default 'stumail.sdut.edu.cn',
  email_verified boolean not null default false,
  role text not null default 'user' check (role in ('user', 'admin')),
  status text not null default 'incomplete_profile' check (
    status in (
      'unverified_email',
      'incomplete_profile',
      'needs_mbti',
      'needs_preferences',
      'active',
      'paused',
      'matched',
      'continuing',
      'banned'
    )
  ),
  nickname text,
  gender text check (gender is null or gender in ('男', '女')),
  age integer check (age is null or (age >= 18 and age <= 35)),
  college text,
  grade text,
  relationship_goal text,
  height_cm integer check (height_cm is null or (height_cm >= 120 and height_cm <= 230)),
  weight_kg integer check (weight_kg is null or (weight_kg >= 30 and weight_kg <= 200)),
  bio text,
  avatar_url text,
  interests text[] not null default '{}'::text[],
  campus_scene_preferences text[] not null default '{}'::text[],
  activity_preferences text[] not null default '{}'::text[],
  photo_url text,
  photo_visible boolean not null default false,
  contact_visible_after_mutual_consent boolean not null default true,
  profile_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_sdut_student_email check (lower(email) ~ '^[^@]+@stumail\.sdut\.edu\.cn$'),
  constraint profiles_email_domain check (email_domain = 'stumail.sdut.edu.cn'),
  constraint profiles_email_domain_matches_email check (email_domain = split_part(lower(email), '@', 2))
);

comment on table public.profiles is 'DRAFT: user profile and app-level user status. Does not store QQ, WeChat, phone, dormitory, ID card, or exact location.';
comment on column public.profiles.avatar_url is 'Reserved for a future user avatar field. Current MVP uses generated default avatars.';
comment on column public.profiles.photo_url is 'Reserved for a future Storage-backed photo feature. Current MVP should not upload photos.';
comment on column public.profiles.email is 'Full campus email. Do not expose through matched-profile reads; return only through reviewed RPC/view after mutual contact consent.';

-- =========================================================
-- mbti_results
-- user_id is unique because current MVP only allows one MBTI result.
-- If retesting is allowed later, add mbti_attempts instead of overwriting.
-- =========================================================
create table if not exists public.mbti_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade unique not null,
  mbti_type text not null check (mbti_type ~ '^[EI][SN][TF][JP]$'),
  e_score integer not null default 0,
  i_score integer not null default 0,
  s_score integer not null default 0,
  n_score integer not null default 0,
  t_score integer not null default 0,
  f_score integer not null default 0,
  j_score integer not null default 0,
  p_score integer not null default 0,
  answers jsonb not null,
  completed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =========================================================
-- preferences
-- Empty arrays are allowed. The product must not auto-select tags for new users.
-- ideal_partner_description maps to “理想中的 TA”.
-- =========================================================
create table if not exists public.preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferred_gender text not null default '不限' check (preferred_gender in ('男', '女', '不限')),
  min_age integer check (min_age is null or (min_age >= 18 and min_age <= 35)),
  max_age integer check (max_age is null or (max_age >= 18 and max_age <= 35)),
  min_height_cm integer check (min_height_cm is null or (min_height_cm >= 120 and min_height_cm <= 230)),
  max_height_cm integer check (max_height_cm is null or (max_height_cm >= 120 and max_height_cm <= 230)),
  accept_different_college boolean not null default true,
  prefer_has_photo boolean not null default false,
  accept_same_grade boolean not null default true,
  preferred_colleges text[],
  preferred_grades text[],
  preferred_interests text[] not null default '{}'::text[],
  preferred_scenes text[] not null default '{}'::text[],
  chat_pace_preferences text[] not null default '{}'::text[],
  relationship_goal_preference text[] not null default '{}'::text[],
  ideal_partner_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint preferences_age_range check (min_age is null or max_age is null or min_age <= max_age),
  constraint preferences_height_range check (min_height_cm is null or max_height_cm is null or min_height_cm <= max_height_cm)
);

-- =========================================================
-- matches
-- Generated by server/admin logic later, not by ordinary client inserts.
-- reasons is an array-like jsonb payload of natural language reasons.
-- =========================================================
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  week_key text not null,
  week_start date,
  user_a uuid references auth.users(id) on delete cascade not null,
  user_b uuid references auth.users(id) on delete cascade not null,
  status text not null default 'active' check (status in ('active', 'continuing', 'ended', 'blocked', 'reported')),
  score numeric check (score is null or (score >= 0 and score <= 100)),
  reasons jsonb not null default '[]'::jsonb,
  user_a_decision text not null default 'undecided' check (user_a_decision in ('undecided', 'continue', 'stop')),
  user_b_decision text not null default 'undecided' check (user_b_decision in ('undecided', 'continue', 'stop')),
  algorithm_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint matches_users_not_same check (user_a <> user_b)
);

create unique index if not exists matches_week_user_a_idx on public.matches (week_key, user_a);
create unique index if not exists matches_week_user_b_idx on public.matches (week_key, user_b);

-- =========================================================
-- contact_consents
-- Stores each user's consent to exchange campus email and their optional opening line.
-- IMPORTANT: Full emails and the other user's opening_line should ultimately be returned
-- through a reviewed RPC/view only after both users agreed. Do not let frontend query
-- broad joins that reveal full email or opening_line before mutual consent.
-- =========================================================
create table if not exists public.contact_consents (
  id uuid primary key default gen_random_uuid(),
  match_id uuid references public.matches(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  agreed boolean not null default false,
  opening_line text check (opening_line is null or char_length(opening_line) <= 120),
  agreed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (match_id, user_id)
);

comment on table public.contact_consents is 'DRAFT: consent and one opening line per match participant. Not a chat table.';

-- =========================================================
-- reports
-- Ordinary users can create their own reports. Admin handling is a later phase.
-- =========================================================
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete cascade not null,
  reported_user_id uuid references auth.users(id) on delete cascade not null,
  match_id uuid references public.matches(id) on delete set null,
  reason text not null,
  detail text,
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint reports_not_self check (reporter_id <> reported_user_id)
);

-- =========================================================
-- blocks
-- Matching logic must exclude block relationships later.
-- =========================================================
create table if not exists public.blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid references auth.users(id) on delete cascade not null,
  blocked_user_id uuid references auth.users(id) on delete cascade not null,
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_user_id),
  constraint blocks_not_self check (blocker_id <> blocked_user_id)
);

-- =========================================================
-- match_pauses
-- Current pause state. If historical pause auditing is needed, add pause_logs later.
-- =========================================================
create table if not exists public.match_pauses (
  user_id uuid primary key references auth.users(id) on delete cascade,
  paused boolean not null default false,
  reason text,
  paused_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =========================================================
-- admin_actions
-- Draft only. Real admin privileges require a reviewed role model and server-side checks.
-- =========================================================
create table if not exists public.admin_actions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users(id) on delete set null,
  target_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  note text,
  created_at timestamptz not null default now()
);

-- =========================================================
-- audit_logs
-- Optional future audit table for critical security actions.
-- =========================================================
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_table text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- =========================================================
-- Enable RLS
-- =========================================================
alter table public.profiles enable row level security;
alter table public.mbti_results enable row level security;
alter table public.preferences enable row level security;
alter table public.matches enable row level security;
alter table public.contact_consents enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;
alter table public.match_pauses enable row level security;
alter table public.admin_actions enable row level security;
alter table public.audit_logs enable row level security;

-- =========================================================
-- profiles policies
-- Draft note: limited matched-profile display should be implemented with a reviewed
-- view/RPC that excludes full email until both users consent.
-- =========================================================
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- =========================================================
-- mbti_results policies
-- No update/delete policy for ordinary users, preserving one-time MBTI behavior.
-- =========================================================
create policy "mbti_results_select_own" on public.mbti_results
  for select using (auth.uid() = user_id);

create policy "mbti_results_insert_own" on public.mbti_results
  for insert with check (auth.uid() = user_id);

-- =========================================================
-- preferences policies
-- =========================================================
create policy "preferences_select_own" on public.preferences
  for select using (auth.uid() = user_id);

create policy "preferences_insert_own" on public.preferences
  for insert with check (auth.uid() = user_id);

create policy "preferences_update_own" on public.preferences
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- =========================================================
-- matches policies
-- Ordinary users can read matches they participate in.
-- Insert/update should be server/admin generated. User decision updates should later use
-- a reviewed RPC or very narrow update policy, so no broad update policy is added here.
-- =========================================================
create policy "matches_select_participant" on public.matches
  for select using (auth.uid() = user_a or auth.uid() = user_b);

-- =========================================================
-- contact_consents policies
-- IMPORTANT: users can read only their own consent row by default.
-- The other participant's opening_line and full email should be returned through an RPC/view
-- after confirming both rows have agreed = true.
-- =========================================================
create policy "contact_consents_select_own_row" on public.contact_consents
  for select using (auth.uid() = user_id);

create policy "contact_consents_insert_own_for_own_match" on public.contact_consents
  for insert with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.matches m
      where m.id = contact_consents.match_id
        and (m.user_a = auth.uid() or m.user_b = auth.uid())
    )
  );

create policy "contact_consents_update_own_for_own_match" on public.contact_consents
  for update using (
    auth.uid() = user_id
    and exists (
      select 1 from public.matches m
      where m.id = contact_consents.match_id
        and (m.user_a = auth.uid() or m.user_b = auth.uid())
    )
  ) with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.matches m
      where m.id = contact_consents.match_id
        and (m.user_a = auth.uid() or m.user_b = auth.uid())
    )
  );

-- =========================================================
-- reports policies
-- Draft note: if reports should only be allowed for current/past matches, implement via RPC.
-- =========================================================
create policy "reports_insert_own" on public.reports
  for insert with check (auth.uid() = reporter_id);

create policy "reports_select_own_status" on public.reports
  for select using (auth.uid() = reporter_id);

-- No ordinary update/delete report policies.
-- Draft note: this own-report select policy can expose the reporter's own detail back to them.
-- If that is not desired, replace it with a limited status view/RPC before production.

-- =========================================================
-- blocks policies
-- =========================================================
create policy "blocks_select_own" on public.blocks
  for select using (auth.uid() = blocker_id);

create policy "blocks_insert_own" on public.blocks
  for insert with check (auth.uid() = blocker_id);

create policy "blocks_delete_own" on public.blocks
  for delete using (auth.uid() = blocker_id);

-- =========================================================
-- match_pauses policies
-- =========================================================
create policy "match_pauses_select_own" on public.match_pauses
  for select using (auth.uid() = user_id);

create policy "match_pauses_insert_own" on public.match_pauses
  for insert with check (auth.uid() = user_id);

create policy "match_pauses_update_own" on public.match_pauses
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- =========================================================
-- admin_actions / audit_logs policies
-- Draft only: no ordinary-user access policies are added.
-- Real admin access should be implemented with reviewed role checks, server-side code,
-- or dedicated RPCs. Do not expose service_role to the frontend.
-- =========================================================