-- Profile page fields: a bio, graduation month, LinkedIn and GitHub links, and a
-- share token for the read-only public page (/api/profiles/public/{share_token}).
--
-- Like every other table, profiles stays closed to the browser; the backend checks
-- who can change what and decides what the public page shows.

alter table public.profiles
  add column bio text,
  add column graduation_date date,
  add column linkedin_url text,
  add column github_url text,
  -- Random, so share links can't be guessed. Existing rows get one too.
  add column share_token uuid default gen_random_uuid() not null;

alter table public.profiles
  add constraint profiles_share_token_key unique (share_token),
  add constraint profiles_bio_check
    check (char_length(bio) <= 500),
  -- Month and year only, stored as the 1st of the month (e.g. 2027-05-01 = May 2027)
  add constraint profiles_graduation_date_check
    check (extract(day from graduation_date) = 1),
  add constraint profiles_linkedin_url_check
    check (linkedin_url ~ '^https://(www\.)?linkedin\.com/' and char_length(linkedin_url) <= 200),
  add constraint profiles_github_url_check
    check (github_url ~ '^https://(www\.)?github\.com/' and char_length(github_url) <= 200);

-- graduation_date replaces grad_year, which was never set on any profile
alter table public.profiles drop column grad_year;
