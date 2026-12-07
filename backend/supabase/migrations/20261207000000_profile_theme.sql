alter table public.profiles
  add column theme text not null default 'light'
  constraint profiles_theme_check check (theme in ('light', 'dark'));
