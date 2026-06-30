-- Phase 1 reviewed migration: profiles, mbti_results, preferences only.
-- Prepared locally for manual review. This file has not been executed by Codex.
-- Do not add service_role keys, seed data, or non-phase-1 tables here.

create extension if not exists "pgcrypto";
-- =========================================================
-- updated_at helper
-- Simple reusable trigger for phase 1 tables.
-- =========================================================
create or replace function public.set_current_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
-- =========================================================
-- profiles
-- One row per authenticated user. Stores profile fields needed by
-- /profile and the account overview. It intentionally does not store
-- QQ, WeChat, phone numbers, ID card data, dormitory, or exact address.
-- =========================================================
create table if not exists public.profiles (
  user_id uuid not null primary key references auth.users(id) on delete cascade,
  email text unique not null,
  email_verified boolean not null default false,
  nickname text,
  gender text check (gender is null or gender in ('男', '女')),
  age integer check (age is null or (age >= 18 and age <= 35)),
  grade text,
  college text,
  major text,
  hometown text,
  relationship_goal text,
  height_cm integer check (height_cm is null or (height_cm >= 120 and height_cm <= 230)),
  weight_kg integer check (weight_kg is null or (weight_kg >= 30 and weight_kg <= 200)),
  interests text[] not null default '{}'::text[],
  campus_scene_preferences text[] not null default '{}'::text[],
  activity_preferences text[] not null default '{}'::text[],
  self_description text,
  ideal_partner_description text,
  profile_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_sdut_student_email check (lower(email) ~ '^[^@]+@stumail\.sdut\.edu\.cn$')
);

comment on table public.profiles is 'Phase 1: current user profile data. Full email must not be exposed to other users through broad selects.';
comment on column public.profiles.email is 'Campus student email. User can read own full email only; matched-user email exposure requires future consent-controlled RPC/view.';
comment on column public.profiles.self_description is 'Corresponds to profile bio/about-me text. Should not contain QQ, WeChat, phone numbers, or other private contact info.';
comment on column public.profiles.ideal_partner_description is 'A local copy for profile-stage matching reference if needed; preferences remains the source for matching preference text.';

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  using (auth.uid() = user_id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_current_updated_at();
-- =========================================================
-- mbti_results
-- One row per user. Current MVP does not support retesting.
-- =========================================================
create table if not exists public.mbti_results (
  user_id uuid not null primary key references auth.users(id) on delete cascade,
  mbti_type text not null check (mbti_type ~ '^[EI][SN][TF][JP]$'),
  e_score integer not null default 0,
  i_score integer not null default 0,
  s_score integer not null default 0,
  n_score integer not null default 0,
  t_score integer not null default 0,
  f_score integer not null default 0,
  j_score integer not null default 0,
  p_score integer not null default 0,
  completed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.mbti_results is 'Phase 1: one MBTI result per user. Add a history table later if retesting becomes allowed.';

alter table public.mbti_results enable row level security;

drop policy if exists "mbti_results_select_own" on public.mbti_results;
create policy "mbti_results_select_own"
  on public.mbti_results
  for select
  using (auth.uid() = user_id);

drop policy if exists "mbti_results_insert_own" on public.mbti_results;
create policy "mbti_results_insert_own"
  on public.mbti_results
  for insert
  with check (auth.uid() = user_id);


drop trigger if exists set_mbti_results_updated_at on public.mbti_results;
create trigger set_mbti_results_updated_at
  before update on public.mbti_results
  for each row
  execute function public.set_current_updated_at();
-- No update/delete policy for normal users in phase 1, preserving the MVP rule:
-- MBTI can be completed once and should not be overwritten from the client.

-- =========================================================
-- preferences
-- One row per user. Multi-select fields default to empty arrays so the
-- app never auto-selects matching-affecting tags.
-- =========================================================
create table if not exists public.preferences (
  user_id uuid not null primary key references auth.users(id) on delete cascade,
  preferred_gender text check (preferred_gender is null or preferred_gender in ('男', '女', '不限')),
  min_age integer check (min_age is null or (min_age >= 18 and min_age <= 35)),
  max_age integer check (max_age is null or (max_age >= 18 and max_age <= 35)),
  min_height_cm integer check (min_height_cm is null or (min_height_cm >= 120 and min_height_cm <= 230)),
  max_height_cm integer check (max_height_cm is null or (max_height_cm >= 120 and max_height_cm <= 230)),
  preferred_grades text[] not null default '{}'::text[],
  preferred_colleges text[] not null default '{}'::text[],
  accept_different_college boolean not null default true,
  accept_same_grade boolean not null default true,
  prefer_has_photo boolean not null default false,
  preferred_interests text[] not null default '{}'::text[],
  preferred_scenes text[] not null default '{}'::text[],
  preferred_activities text[] not null default '{}'::text[],
  relationship_goal text[] not null default '{}'::text[],
  chat_pace text[] not null default '{}'::text[],
  meeting_preference text[] not null default '{}'::text[],
  dealbreakers text[] not null default '{}'::text[],
  ideal_partner_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint preferences_age_range check (
    min_age is null
    or max_age is null
    or min_age <= max_age
  ),
  constraint preferences_height_range check (
    min_height_cm is null
    or max_height_cm is null
    or min_height_cm <= max_height_cm
  )
);

comment on table public.preferences is 'Phase 1: user matching preferences. Empty arrays are valid and mean no preference selected yet.';
comment on column public.preferences.ideal_partner_description is 'Corresponds to 理想中的 TA. It is a soft matching reference, not a hard filter.';

alter table public.preferences enable row level security;

drop policy if exists "preferences_select_own" on public.preferences;
create policy "preferences_select_own"
  on public.preferences
  for select
  using (auth.uid() = user_id);

drop policy if exists "preferences_insert_own" on public.preferences;
create policy "preferences_insert_own"
  on public.preferences
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "preferences_update_own" on public.preferences;
create policy "preferences_update_own"
  on public.preferences
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


drop trigger if exists set_preferences_updated_at on public.preferences;
create trigger set_preferences_updated_at
  before update on public.preferences
  for each row
  execute function public.set_current_updated_at();
-- Intentionally omitted from phase 1: later relationship, safety, pause, and admin tables.
-- Those require additional consent/RPC/admin design and should be reviewed separately.
