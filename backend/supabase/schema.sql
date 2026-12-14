-- The whole Vouch database, for setting up a NEW Supabase project in one go.
-- Paste it into Supabase → SQL Editor and run it once. Don't run it on a project
-- that already has these tables.
--
-- Written from the live database on 2026-12-07. It matches what all the files in
-- migrations/ add up to. When you change the schema, add a migration as usual and
-- update this file too.
--
-- How access works: the browser never touches these tables. Every table has RLS
-- turned on with no policies, and anon/authenticated have no grants, so only the
-- backend (which uses the secret key) can read or write them.
--
-- After running this, turn on the sign-up hook by hand:
-- Authentication → Hooks → Before User Created → public.restrict_signup_to_umass

begin;

-- Tables -------------------------------------------------------------------

-- One row per user, made automatically on sign-up (handle_new_user below)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'student'
    check (role in ('student', 'professor', 'ta', 'uca', 'other')),
  email text not null,
  full_name text,
  avatar_url text,
  major text,
  bio text check (char_length(bio) <= 500),
  -- Month and year only, saved as the 1st of the month (2027-05-01 = May 2027)
  graduation_date date check (extract(day from graduation_date) = 1),
  linkedin_url text
    check (linkedin_url ~ '^https://(www\.)?linkedin\.com/' and char_length(linkedin_url) <= 200),
  github_url text
    check (github_url ~ '^https://(www\.)?github\.com/' and char_length(github_url) <= 200),
  -- Random, so public profile links can't be guessed
  share_token uuid not null unique default gen_random_uuid(),
  -- Set by hand for admins: update profiles set is_admin = true where email = '...';
  is_admin boolean not null default false,
  -- Settings page
  theme text not null default 'light' check (theme in ('light', 'dark')),
  email_notifications boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  code text not null,
  name text not null,
  term text not null,
  created_at timestamptz not null default now()
);

create table public.course_vouchers (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  voucher_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'connected')),
  created_at timestamptz not null default now(),
  unique (course_id, voucher_id)
);

-- Something a student did in a class, sent to a professor (voucher) to confirm
create table public.moments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  voucher_id uuid references public.profiles(id) on delete set null,
  type text not null
    check (type in ('presentation', 'discussion', 'grade', 'meeting', 'tutoring')),
  title text not null,
  description text,
  occurred_on date not null,
  status text not null default 'pending'
    check (status in ('draft', 'pending', 'confirmed', 'declined')),
  confirmed_at timestamptz,
  -- Supporting http(s) links the student adds for the professor
  links text[] not null default '{}' check (cardinality(links) <= 5),
  created_at timestamptz not null default now()
);

-- Files on a moment. The files themselves are in the moment-attachments bucket
create table public.moment_attachments (
  id uuid primary key default gen_random_uuid(),
  moment_id uuid not null references public.moments(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index moment_attachments_moment_id_idx on public.moment_attachments (moment_id);

-- One thread per moment, between the student and the professor
create table public.moment_comments (
  id uuid primary key default gen_random_uuid(),
  moment_id uuid not null references public.moments(id) on delete cascade,
  -- Null once the author deletes their account; the comment stays
  author_id uuid references public.profiles(id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index moment_comments_moment_id_created_at on public.moment_comments (moment_id, created_at);

-- Professors ask for access here and an admin approves or rejects it
create table public.professor_approvals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  full_name text not null,
  email text not null,
  department text not null,
  title text not null,
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz
);

-- Only one pending request per email
create unique index professor_approvals_one_pending
  on public.professor_approvals (lower(email)) where status = 'pending';

-- Lock the tables to the backend ---------------------------------------------

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.course_vouchers enable row level security;
alter table public.moments enable row level security;
alter table public.moment_attachments enable row level security;
alter table public.moment_comments enable row level security;
alter table public.professor_approvals enable row level security;

revoke all on table
  public.profiles, public.courses, public.course_vouchers, public.moments,
  public.moment_attachments, public.moment_comments, public.professor_approvals
from anon, authenticated;

-- Triggers -------------------------------------------------------------------

-- Make a profile for every new user
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  insert into profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- If an admin approved a professor before they ever signed in, make them a
-- professor as soon as their profile is created
create function public.apply_professor_approval()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if exists (
    select 1 from professor_approvals
    where lower(email) = lower(new.email) and status = 'approved'
  ) then
    update profiles set role = 'professor' where id = new.id;
  end if;

  update professor_approvals set user_id = new.id
  where lower(email) = lower(new.email) and user_id is null;

  return new;
end $$;

create trigger profiles_apply_professor_approval
  after insert on public.profiles
  for each row execute function public.apply_professor_approval();

-- At most 5 files per moment (the backend checks this too)
create function public.enforce_attachment_limit()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if (select count(*) from moment_attachments where moment_id = new.moment_id) >= 5 then
    raise exception 'A moment can have at most 5 attachments';
  end if;
  return new;
end $$;

create trigger moment_attachments_limit
  before insert on public.moment_attachments
  for each row execute function public.enforce_attachment_limit();

-- Sign-up hook ---------------------------------------------------------------

-- Only umass.edu emails can sign up. Change 'umass.edu' (twice) for another school.
-- This does nothing until you turn it on in Authentication → Hooks.
create function public.restrict_signup_to_umass(event jsonb)
returns jsonb
language plpgsql
as $$
declare
  email text := lower(event->'user'->>'email');
begin
  if email is null or split_part(email, '@', 2) <> 'umass.edu' then
    return jsonb_build_object(
      'error', jsonb_build_object('http_code', 403, 'message', 'Only umass.edu accounts are allowed')
    );
  end if;
  return '{}'::jsonb;
end;
$$;

-- Only Supabase Auth should be able to call the hook
grant execute on function public.restrict_signup_to_umass(jsonb) to supabase_auth_admin;
revoke execute on function public.restrict_signup_to_umass(jsonb) from authenticated, anon, public;

-- Storage --------------------------------------------------------------------

-- Private bucket for moment attachments. 4 MB max, because Vercel rejects
-- request bodies over 4.5 MB (MAX_BYTES in routes/attachments.py)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'moment-attachments',
  'moment-attachments',
  false,
  4194304,
  array['image/png', 'image/jpeg', 'video/mp4', 'application/pdf']
);

commit;
