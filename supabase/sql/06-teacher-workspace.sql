alter table public.classes drop constraint classes_theme_check,
 add constraint classes_theme_check check(theme in ('Library','Window','Journal','Lavender','Quill','Stories','Autumn','Sky','Royal','Sunrise'));
create table public.teacher_preferences(
 owner_id uuid primary key references public.profiles(id) on delete cascade,
 portrait text check(length(portrait)<=1450000 and portrait ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'),
 archived text[] not null default '{}'
);
alter table public.teacher_preferences enable row level security;
revoke all on public.teacher_preferences from anon,authenticated;
grant select,insert,update on public.teacher_preferences to authenticated;
create policy own_preferences on public.teacher_preferences for all to authenticated
 using (owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()) and exists(select 1 from public.profiles where id=(select auth.uid()) and role='teacher'));
create table wordside_private.account_cleanup(owner_id uuid primary key, members uuid[] not null);
alter table wordside_private.account_cleanup enable row level security;
revoke all on wordside_private.account_cleanup from public,anon,authenticated;
create function public.close_wordside_teacher(target uuid, finished boolean default false)
returns uuid[] language plpgsql security definer set search_path='' as $$
declare members_to_remove uuid[];
begin
 if finished then
   delete from wordside_private.account_cleanup where owner_id=target;
   return '{}';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(target::text,0));
 select members into members_to_remove from wordside_private.account_cleanup where owner_id=target;
 if found then return members_to_remove; end if;
 perform 1 from public.profiles where id=target and role='teacher' for update;
 if not found then raise exception 'Teacher required'; end if;
 perform 1 from public.profiles where created_by=target for update;
 delete from public.classes where teacher_id=target;
 select coalesce(array_agg(p.id),'{}') into members_to_remove from public.profiles p
 where p.created_by=target and p.role='student'
 and not exists (select 1 from public.enrollments e where e.student_id=p.id)
 and not exists (select 1 from public.submissions s where s.student_id=p.id);
 update public.profiles set created_by=null where created_by=target and not(id=any(members_to_remove));
 delete from public.profiles where id=any(members_to_remove);
 with pending as (delete from wordside_private.pending_student_auth_deletions where teacher_id=target returning student_id)
 select members_to_remove||coalesce(array_agg(student_id),'{}') into members_to_remove from pending;
 insert into wordside_private.account_cleanup values(target,members_to_remove);
 delete from public.profiles where id=target;
 return members_to_remove;
end $$;
revoke all on function public.close_wordside_teacher(uuid,boolean) from public,anon,authenticated;
grant execute on function public.close_wordside_teacher(uuid,boolean) to service_role;
