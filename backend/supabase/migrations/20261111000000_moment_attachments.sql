-- Files attached to a moment (pictures, short videos) to help a professor remember.
-- The files live in a private Storage bucket; this table points at them. Only the
-- backend (secret key) touches either, so like the other tables there are no policies.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'moment-attachments',
  'moment-attachments',
  false,
  26214400,  -- 25 MB, matches MAX_BYTES in routes/attachments.py
  array['image/png', 'image/jpeg', 'video/mp4']
)
on conflict (id) do nothing;

create table public.moment_attachments (
  id uuid default gen_random_uuid() primary key,
  moment_id uuid not null references public.moments(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamp with time zone default now() not null
);

create index moment_attachments_moment_id_idx
  on public.moment_attachments (moment_id);

alter table public.moment_attachments enable row level security;
revoke all on table public.moment_attachments from anon, authenticated;

-- Backstop for the 5-file limit that routes/attachments.py also checks
create or replace function public.enforce_attachment_limit()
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