-- Self-service teacher registration, without changing student or administrator provisioning.
alter table public.profiles
  add column school text check (school is null or char_length(btrim(school)) between 1 and 160),
  add column grade_levels text check (grade_levels is null or char_length(btrim(grade_levels)) between 1 and 100),
  add column terms_accepted_at timestamptz;

-- Only Auth's confirmed-email transition may provision a self-registering teacher.
-- Self-reported registration fields are not role claims: the role is always fixed
-- to teacher, and the synthetic student namespace and existing profiles are excluded.
create function wordside_private.provision_verified_teacher()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  details jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  full_name text := btrim(coalesce(details->>'name',''));
  school_name text := btrim(coalesce(details->>'school',''));
  grades text := btrim(coalesce(details->>'grade_levels',''));
begin
  if new.email_confirmed_at is null or new.email is null or new.is_anonymous
     or new.is_sso_user or lower(new.email) like '%@student.wordside.invalid'
     or new.raw_app_meta_data->>'provider' is distinct from 'email' then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if old.email_confirmed_at is not null then return new; end if;
  end if;
  if details->>'request' is distinct from 'teacher'
     or details->'terms_accepted' is distinct from 'true'::jsonb
     or char_length(full_name) not between 1 and 100
     or char_length(school_name) not between 1 and 160
     or char_length(grades) not between 1 and 100 then
    return new;
  end if;
  insert into public.profiles(id,name,role,school,grade_levels,terms_accepted_at)
    values(new.id,full_name,'teacher',school_name,grades,new.email_confirmed_at)
    on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function wordside_private.provision_verified_teacher() from public, anon, authenticated, service_role;
create trigger wordside_provision_verified_teacher
  after insert or update of email_confirmed_at on auth.users
  for each row execute function wordside_private.provision_verified_teacher();
