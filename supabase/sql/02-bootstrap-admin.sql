-- OPTIONAL: not required for self-service teacher registration.
-- Run manually in the dedicated Wordside SQL Editor after creating and
-- confirming a technical administrator in Authentication > Users.
-- Replace the marker with that account's UUID. Never grant by email alone.
do $$
declare
  account uuid := 'REPLACE_WITH_CONFIRMED_AUTH_USER_UUID';
begin
  if not exists (select from auth.users where id=account and email_confirmed_at is not null) then
    raise exception 'Confirm the Wordside administrator email first';
  end if;
  insert into public.profiles (id,role,name)
  values(account,'admin','Wordside administrator');
end $$;
