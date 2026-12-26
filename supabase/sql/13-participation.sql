alter table public.assignments add column member_limit integer not null default 4 check(member_limit between 2 and 10);
grant insert(member_limit) on public.assignments to authenticated;
create function wordside_private.limit_student_groups() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from public.assignments a where a.id=new.aid and a.student_formed and a.team_mode='group' and
 (select count(*) from wordside_private.teams t where t.aid=new.aid and t.team=new.team)>a.member_limit) then raise exception 'Group size exceeded';end if;
 return new;
end $$;
create trigger limit_student_groups after insert on wordside_private.teams for each row execute function wordside_private.limit_student_groups();
revoke all on function wordside_private.limit_student_groups from public,anon,authenticated;

alter table wordside_private.teams add column participation int check(participation between 1 and 5);
create function public.participation_marks(work_id uuid) returns table(member uuid,mark int) language sql stable security definer set search_path='' as $$
 select t.learner,t.participation from wordside_private.teams t join public.assignments a on a.id=t.aid join public.classes c on c.id=a.class_id
 where a.id=work_id and a.team_mode in ('class','group') and not t.leader and (c.teacher_id=auth.uid() or (coalesce(a.publish_at,now())<=now() and exists(select from wordside_private.teams m join public.enrollments e on e.student_id=m.learner and e.class_id=c.id where m.aid=t.aid and m.team=t.team and m.leader and m.learner=auth.uid())))
$$;
create function public.rate_participation(work_id uuid,ratings jsonb) returns void language plpgsql security definer set search_path='' as $$
declare n int; own_team int;
begin
 select m.team into own_team from wordside_private.teams m join public.assignments a on a.id=m.aid join public.classes c on c.id=a.class_id join public.enrollments e on e.class_id=c.id and e.student_id=m.learner
 where m.aid=work_id and m.learner=auth.uid() and m.leader and not c.archived and coalesce(a.publish_at,now())<=now() and a.team_mode in ('class','group') for update of a;
 if not found then raise exception 'Only the team leader may rate members';end if;
 update wordside_private.teams t set participation=x.mark from jsonb_to_recordset(ratings) x(member uuid,mark int)
 where t.aid=work_id and t.learner=x.member and t.team=own_team and not t.leader and x.mark between 1 and 5;
 get diagnostics n=row_count;
 if n=0 or n<>jsonb_array_length(ratings) then raise exception 'Invalid member';end if;
end $$;
revoke all on function public.participation_marks,public.rate_participation from public,anon;
grant execute on function public.participation_marks,public.rate_participation to authenticated;