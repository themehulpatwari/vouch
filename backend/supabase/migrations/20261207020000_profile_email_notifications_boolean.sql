-- Simplify email notifications to one on/off preference. Preserve existing choices:
-- all and important remain on, while none becomes off.
alter table public.profiles
  drop constraint profiles_email_notifications_check;

-- Remove the old text default ('all') before changing the column type.
alter table public.profiles
  alter column email_notifications drop default;

alter table public.profiles
  alter column email_notifications type boolean
  using (email_notifications <> 'none');

alter table public.profiles
  alter column email_notifications set default true;
