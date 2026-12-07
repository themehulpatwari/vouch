-- How much email each user gets about vouches, chosen on the settings page. Sits next to
-- the theme column (20261207000000_profile_theme.sql); both are settings, not profile
-- fields, so the public profile page never shows them.
--
--   all        every vouch email for the role:
--                student: moment confirmed, declined, or commented on
--                professor: every new vouch request
--   important  only results: a student's moment confirmed or declined.
--                Professors get no vouch email at this level.
--   none       no vouch email
--
-- Account emails (professor access approved/rejected, admin alerts) always send,
-- whatever this says.

alter table public.profiles
  add column email_notifications text not null default 'all'
  constraint profiles_email_notifications_check
    check (email_notifications in ('all', 'important', 'none'));
