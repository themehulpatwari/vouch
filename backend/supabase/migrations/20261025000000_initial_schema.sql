-- Vouch schema as it exists in the Supabase project on 2026-10-25.
-- Taken from the live database; this file records it, it was not used to create it.
-- Change the schema with a new migration file, not by editing this one.
--
-- All data goes through the FastAPI backend, which uses the secret key and decides who
-- can read or change what. The tables are closed to the browser: RLS is on with no
-- policies, and anon/authenticated have no table access, so the publishable key plus a
-- user's access token can't reach them through Supabase's REST API.

-- Tables

create table public.profiles (
  id uuid not null,
  role text default 'student'::text not null,
  email text not null,
  full_name text,
  avatar_url text,
  major text,
  grad_year integer,
  created_at timestamp with time zone default now() not null
);

create table public.courses (
  id uuid default gen_random_uuid() not null,
  student_id uuid not null,
  code text not null,
  name text not null,
  term text not null,
  created_at timestamp with time zone default now() not null
);

create table public.course_vouchers (
  id uuid default gen_random_uuid() not null,
  course_id uuid not null,
  voucher_id uuid not null,
  status text default 'invited'::text not null,
  created_at timestamp with time zone default now() not null
);

create table public.moments (
  id uuid default gen_random_uuid() not null,
  student_id uuid not null,
  course_id uuid not null,
  voucher_id uuid,
  type text not null,
  title text not null,
  description text,
  occurred_on date not null,
  attachment_url text,
  status text default 'pending'::text not null,
  voucher_note text,
  confirmed_at timestamp with time zone,
  created_at timestamp with time zone default now() not null
);

create table public.requests (
  id uuid default gen_random_uuid() not null,
  student_id uuid not null,
  voucher_id uuid not null,
  purpose text not null,
  deadline date,
  key_points text[] default '{}'::text[],
  status text default 'draft'::text not null,
  created_at timestamp with time zone default now() not null
);

-- Primary keys, unique and check constraints

alter table public.profiles add constraint profiles_pkey primary key (id);
alter table public.profiles add constraint profiles_role_check
  check (role = any (array['student', 'professor', 'ta', 'uca', 'other']));

alter table public.courses add constraint courses_pkey primary key (id);

alter table public.course_vouchers add constraint course_vouchers_pkey primary key (id);
alter table public.course_vouchers add constraint course_vouchers_course_id_voucher_id_key
  unique (course_id, voucher_id);
alter table public.course_vouchers add constraint course_vouchers_status_check
  check (status = any (array['invited', 'connected']));

alter table public.moments add constraint moments_pkey primary key (id);
alter table public.moments add constraint moments_status_check
  check (status = any (array['draft', 'pending', 'confirmed', 'declined']));
alter table public.moments add constraint moments_type_check
  check (type = any (array['presentation', 'discussion', 'grade', 'meeting', 'tutoring']));

alter table public.requests add constraint requests_pkey primary key (id);
alter table public.requests add constraint requests_status_check
  check (status = any (array['draft', 'sent', 'completed', 'declined']));

-- Foreign keys

alter table public.profiles add constraint profiles_id_fkey
  foreign key (id) references auth.users(id) on delete cascade;

alter table public.courses add constraint courses_student_id_fkey
  foreign key (student_id) references public.profiles(id) on delete cascade;

alter table public.course_vouchers add constraint course_vouchers_course_id_fkey
  foreign key (course_id) references public.courses(id) on delete cascade;
alter table public.course_vouchers add constraint course_vouchers_voucher_id_fkey
  foreign key (voucher_id) references public.profiles(id) on delete cascade;

alter table public.moments add constraint moments_student_id_fkey
  foreign key (student_id) references public.profiles(id) on delete cascade;
alter table public.moments add constraint moments_course_id_fkey
  foreign key (course_id) references public.courses(id) on delete cascade;
alter table public.moments add constraint moments_voucher_id_fkey
  foreign key (voucher_id) references public.profiles(id) on delete set null;

alter table public.requests add constraint requests_student_id_fkey
  foreign key (student_id) references public.profiles(id) on delete cascade;
alter table public.requests add constraint requests_voucher_id_fkey
  foreign key (voucher_id) references public.profiles(id) on delete cascade;

-- Row level security: on, with no policies, so only the secret key (service_role,
-- which skips RLS) can use these tables

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.course_vouchers enable row level security;
alter table public.moments enable row level security;
alter table public.requests enable row level security;

-- Second lock, in case RLS is ever turned off by mistake on one of these tables
revoke all on table public.profiles, public.courses, public.course_vouchers,
  public.moments, public.requests
  from anon, authenticated;

-- New sign-ups get a profile (role defaults to 'student')

create or replace function public.handle_new_user()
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

-- Only umass.edu accounts can sign up. This is a "before user created" Auth Hook:
-- the function alone does nothing until it is turned on in
-- Supabase → Authentication → Hooks → Before User Created → public.restrict_signup_to_umass.

create or replace function public.restrict_signup_to_umass(event jsonb)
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

-- Auth hooks run as supabase_auth_admin, and nobody else should be able to call them
-- (Supabase's documented setup for hooks; grants were not part of the export).
grant execute on function public.restrict_signup_to_umass(jsonb) to supabase_auth_admin;
revoke execute on function public.restrict_signup_to_umass(jsonb) from authenticated, anon, public;
