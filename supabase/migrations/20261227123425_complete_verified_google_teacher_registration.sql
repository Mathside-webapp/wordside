create or replace function wordside_private.complete_google_teacher_registration(full_name text, school_name text, grades text, accepted boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid();
begin
  if caller is null or accepted is distinct from true
     or char_length(btrim(coalesce(full_name,''))) not between 1 and 100
     or char_length(btrim(coalesce(school_name,''))) not between 1 and 160
     or char_length(btrim(coalesce(grades,''))) not between 1 and 100 then
    raise exception 'Complete the teacher information and accept the terms.' using errcode='22023';
  end if;
  if not exists (
    select 1 from auth.users u join auth.identities i on i.user_id=u.id
    where u.id=caller and u.email_confirmed_at is not null
      and u.email is not null and not u.is_anonymous and not u.is_sso_user
      and lower(u.email) not like '%@student.wordside.invalid'
      and i.provider='google' and lower(i.identity_data->>'email')=lower(u.email)
      and i.identity_data->>'email_verified'='true'
  ) then raise exception 'Verified Google identity required.' using errcode='42501'; end if;
  if exists(select 1 from public.profiles where id=caller) then return; end if;
  insert into public.profiles(id,name,role,school,grade_levels,terms_accepted_at)
    values(caller,btrim(full_name),'teacher',btrim(school_name),btrim(grades),now())
    on conflict(id) do nothing;
end; $$;
revoke all on function wordside_private.complete_google_teacher_registration(text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function wordside_private.complete_google_teacher_registration(text,text,text,boolean) to authenticated;

create or replace function public.complete_google_teacher_registration(full_name text,school_name text,grades text,accepted boolean)
returns void language sql security invoker set search_path = '' as $$
  select wordside_private.complete_google_teacher_registration(full_name,school_name,grades,accepted);
$$;
revoke all on function public.complete_google_teacher_registration(text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.complete_google_teacher_registration(text,text,text,boolean) to authenticated;
notify pgrst, 'reload schema';
