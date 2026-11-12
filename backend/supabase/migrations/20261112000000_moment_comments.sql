-- Comments on a moment: one flat thread shared by the student who logged it and the
-- professor asked to vouch for it. Comments can't be edited or deleted, and can be
-- added whatever the moment's status is.
--
-- Whether a comment is from the student or the professor isn't stored: compare
-- author_id with the moment's student_id and voucher_id. Only those two may comment,
-- which the backend checks, like it does for every other table.

create table public.moment_comments (
  id uuid default gen_random_uuid() primary key,
  moment_id uuid not null references public.moments(id) on delete cascade,
  -- null once the author's account is deleted; the comment stays in the thread
  author_id uuid references public.profiles(id) on delete set null,
  body text not null,
  created_at timestamp with time zone default now() not null,
  constraint moment_comments_body_check
    check (char_length(btrim(body)) between 1 and 1000)
);

-- A moment's thread is read oldest first
create index moment_comments_moment_id_created_at
  on public.moment_comments (moment_id, created_at);

alter table public.moment_comments enable row level security;
revoke all on table public.moment_comments from anon, authenticated;

-- Comments replace the single professor note, which was never used
alter table public.moments drop column voucher_note;
