-- Admin flag: set by hand in the Supabase dashboard for the admin account
alter table public.profiles
  add column is_admin boolean default false not null;

create table public.professor_approvals (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete set null,
  full_name text not null,
  email text not null,
  department text not null,
  title text not null,
  reason text not null,
  status text default 'pending' not null,
  created_at timestamp with time zone default now() not null,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamp with time zone,
  constraint professor_approvals_status_check
    check (status = any (array['pending', 'approved', 'rejected']))
);

-- One pending request per email
create unique index professor_approvals_one_pending
  on public.professor_approvals (lower(email)) where status = 'pending';

alter table public.professor_approvals enable row level security;
revoke all on table public.professor_approvals from anon, authenticated;