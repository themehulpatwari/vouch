-- An admin can approve a professor before they have ever signed in, when there is
-- no profile yet for POST /approvals/{id}/approve to update. This makes the new
-- profile a professor as soon as it is created (handle_new_user trigger, or
-- get_current_profile in routes/profiles.py), and links the request to it.

create or replace function public.apply_professor_approval()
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
