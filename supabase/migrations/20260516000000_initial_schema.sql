-- SDUT Match initial schema draft.
-- This migration is prepared for the future Supabase version of the MVP.

create extension if not exists "pgcrypto";

create type public.user_role as enum ('user', 'admin');
create type public.user_status as enum (
  'unverified_email',
  'incomplete_profile',
  'needs_mbti',
  'needs_preferences',
  'active',
  'paused',
  'matched',
  'continuing',
  'banned'
);
create type public.match_status as enum ('active', 'continuing', 'ended', 'blocked', 'reported');
create type public.match_decision as enum ('undecided', 'continue', 'stop');
create type public.contact_request_status as enum ('pending', 'accepted', 'declined');
create type public.report_status as enum ('pending', 'reviewed', 'resolved');

create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  email_domain text not null,
  email_verified boolean not null default false,
  role public.user_role not null default 'user',
  status public.user_status not null default 'unverified_email',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_student_email_check check (lower(email) like '%@stumail.sdut.edu.cn'),
  constraint users_student_domain_check check (email_domain = 'stumail.sdut.edu.cn')
);

create table public.profiles (
  user_id uuid primary key references public.users(id) on delete cascade,
  nickname text not null,
  gender text not null check (gender in ('男', '女')),
  age int not null check (age between 18 and 35),
  college text not null,
  grade text not null,
  height int check (height between 120 and 230),
  weight int check (weight between 30 and 200),
  bio text,
  relationship_goal text not null,
  interests text[] not null default '{}',
  campus_scene_preferences text[] not null default '{}',
  activity_preferences text[] not null default '{}',
  photo_url text,
  photo_visible boolean not null default false,
  qq text,
  wechat text,
  contact_visible_after_mutual_consent boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.mbti_results (
  user_id uuid primary key references public.users(id) on delete cascade,
  type text not null check (type ~ '^[EI][SN][TF][JP]$'),
  e_score int not null default 0,
  i_score int not null default 0,
  s_score int not null default 0,
  n_score int not null default 0,
  t_score int not null default 0,
  f_score int not null default 0,
  j_score int not null default 0,
  p_score int not null default 0,
  answers_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.preferences (
  user_id uuid primary key references public.users(id) on delete cascade,
  target_gender text not null default '不限' check (target_gender in ('男', '女', '不限')),
  min_age int not null default 18 check (min_age >= 18),
  max_age int not null default 35 check (max_age <= 35),
  min_height int check (min_height between 120 and 230),
  max_height int check (max_height between 120 and 230),
  accept_different_college boolean not null default true,
  prefer_has_photo boolean not null default false,
  preferred_interests text[] not null default '{}',
  preferred_campus_scenes text[] not null default '{}',
  preferred_activities text[] not null default '{}',
  relationship_goal_preference text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint preferences_age_range_check check (min_age <= max_age),
  constraint preferences_height_range_check check (min_height is null or max_height is null or min_height <= max_height)
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  user_a_id uuid not null references public.users(id) on delete cascade,
  user_b_id uuid not null references public.users(id) on delete cascade,
  week_start date not null,
  score int not null check (score between 0 and 100),
  reasons_json jsonb not null default '[]'::jsonb,
  status public.match_status not null default 'active',
  user_a_decision public.match_decision not null default 'undecided',
  user_b_decision public.match_decision not null default 'undecided',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint matches_distinct_users_check check (user_a_id <> user_b_id),
  constraint matches_one_pair_per_week unique (user_a_id, user_b_id, week_start)
);

-- Contact requests record the mutual-consent workflow only.
-- The current MVP uses this for full campus email exchange. QQ/WeChat remain
-- future optional profile fields and must be returned by trusted server-side
-- logic only after this request is accepted by both users.
create table public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  requester_id uuid not null references public.users(id) on delete cascade,
  receiver_id uuid not null references public.users(id) on delete cascade,
  requester_agreed boolean not null default true,
  receiver_agreed boolean not null default false,
  status public.contact_request_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contact_requests_distinct_users_check check (requester_id <> receiver_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.users(id) on delete cascade,
  reported_user_id uuid not null references public.users(id) on delete cascade,
  match_id uuid references public.matches(id) on delete set null,
  reason text not null,
  detail text,
  status public.report_status not null default 'pending',
  created_at timestamptz not null default now(),
  constraint reports_distinct_users_check check (reporter_id <> reported_user_id)
);

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.users(id) on delete cascade,
  blocked_user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint blocks_distinct_users_check check (blocker_id <> blocked_user_id),
  constraint blocks_unique_pair unique (blocker_id, blocked_user_id)
);

create table public.allowed_email_domains (
  id uuid primary key default gen_random_uuid(),
  domain text not null unique,
  school_name text not null,
  user_type text not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.pause_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  reason text not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

insert into public.allowed_email_domains (domain, school_name, user_type, enabled)
-- First MVP uses the @stumail.sdut.edu.cn student email suffix.
values ('stumail.sdut.edu.cn', '山东理工大学', 'student', true)
on conflict (domain) do update set enabled = excluded.enabled;

-- Private object storage bucket for user photos.
-- Store only profile photo object paths or signed URLs in profiles.photo_url.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-photos',
  'profile-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

alter table public.users enable row level security;
alter table public.profiles enable row level security;
alter table public.mbti_results enable row level security;
alter table public.preferences enable row level security;
alter table public.matches enable row level security;
alter table public.contact_requests enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;
alter table public.allowed_email_domains enable row level security;
alter table public.pause_logs enable row level security;

create policy "Users can read their own user row"
on public.users for select
using (id = auth.uid());

create policy "Users can update their own user row"
on public.users for update
using (id = auth.uid())
with check (id = auth.uid());

create policy "Users can read their own profile"
on public.profiles for select
using (user_id = auth.uid());

create policy "Users can upsert their own profile"
on public.profiles for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- Matched profile cards should be served through a column-safe view/RPC that
-- hides full email and future optional contact fields by default. Contact
-- values are only returned after an accepted contact_requests row confirms
-- both users agreed to exchange.

create policy "Users can manage their own mbti"
on public.mbti_results for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "Users can manage their own preferences"
on public.preferences for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "Users can read their own matches"
on public.matches for select
using (user_a_id = auth.uid() or user_b_id = auth.uid());

create policy "Users can update decisions on their own matches"
on public.matches for update
using (user_a_id = auth.uid() or user_b_id = auth.uid());

create policy "Users can read contact requests for their matches"
on public.contact_requests for select
using (requester_id = auth.uid() or receiver_id = auth.uid());

create policy "Users can create contact requests for themselves"
on public.contact_requests for insert
with check (
  requester_id = auth.uid()
  and status = 'pending'
  and requester_agreed = true
  and receiver_agreed = false
);

create policy "Users can update received contact requests"
on public.contact_requests for update
using (requester_id = auth.uid() or receiver_id = auth.uid())
with check (
  requester_id = auth.uid()
  or receiver_id = auth.uid()
);

create policy "Users can create reports"
on public.reports for insert
with check (reporter_id = auth.uid());

create policy "Users can create blocks"
on public.blocks for insert
with check (blocker_id = auth.uid());

create policy "Users can read their own blocks"
on public.blocks for select
using (blocker_id = auth.uid());

create policy "Users can manage their own pause logs"
on public.pause_logs for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "Anyone authenticated can read enabled email domains"
on public.allowed_email_domains for select
to authenticated
using (enabled = true);

create policy "Users can upload their own profile photos"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users can update their own profile photos"
on storage.objects for update
to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users can delete their own profile photos"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users can read their own profile photos"
on storage.objects for select
to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- Admin policies can be expanded by checking public.users.role = 'admin'.
-- Keep service-role-only writes for matches, reports review, bans, allowed domains,
-- and signed URL generation for visible matched photos in production.
