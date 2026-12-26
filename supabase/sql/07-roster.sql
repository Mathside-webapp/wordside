create table wordside_private.learner_details(
 student uuid primary key references public.profiles(id) on delete cascade,
 owner_id uuid not null references public.profiles(id) on delete cascade,
 lrn text check(lrn ~ '^[0-9]{12}$'),
 gender text check(gender in ('Male','Female','Not specified','Prefer not to say')),
 unique(owner_id,lrn));
alter table wordside_private.learner_details enable row level security;
revoke all on wordside_private.learner_details from public,anon,authenticated;
create function public.register_roster_member(actor uuid,account uuid,display_name text,classroom uuid,learner_no text,sex text)
returns text language plpgsql security definer set search_path='' as $$
declare existing uuid; existing_name text;
begin
 if not exists(select 1 from public.classes c join public.profiles p on p.id=c.teacher_id where c.id=classroom and c.teacher_id=actor and not c.archived and p.role='teacher') then raise exception 'Select an active class'; end if;
 select d.student,p.name into existing,existing_name from wordside_private.learner_details d join public.profiles p on p.id=d.student where d.owner_id=actor and d.lrn=learner_no and p.created_by=actor and p.role='student';
 if existing is not null then
   if lower(trim(existing_name))<>lower(trim(display_name)) then return 'mismatch'; end if;
   insert into public.enrollments(class_id,student_id) values(classroom,existing) on conflict do nothing;
   return 'existing';
 end if;
 if account is null then return 'new'; end if;
 perform public.register_account(actor,account,display_name,classroom);
 insert into wordside_private.learner_details values(account,actor,learner_no,sex);
 return 'created';
end $$;
revoke all on function public.register_roster_member(uuid,uuid,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.register_roster_member(uuid,uuid,text,uuid,text,text) to service_role;
