-- Keep older assignments and their existing submission rules intact.
alter table public.assignments
 add column team_mode text not null default 'legacy' check(team_mode in ('legacy','individual','pair','group','class')),
 add column student_formed boolean not null default false,
 add column team_plan jsonb check(team_plan is null);
grant insert(team_mode,student_formed,team_plan) on public.assignments to authenticated;
alter table wordside_private.teams add column leader boolean not null default false,
 alter constraint teams_aid_fkey deferrable initially deferred;
create index team_lookup on wordside_private.teams(aid,team);

create or replace function wordside_private.allocate_teams() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.team_size>1 and new.team_mode='legacy' then
 insert into wordside_private.teams(aid,learner,team) select new.id,p.id,1+(row_number() over(order by lower(p.name),p.id)-1)/new.team_size from public.enrollments e join public.profiles p on p.id=e.student_id where e.class_id=new.class_id;
 end if;
 return new;
end $$;

create function wordside_private.plan_teams() returns trigger language plpgsql security definer set search_path='' as $$
declare n int;
begin
 if new.team_mode='legacy' then return new;end if;
 if new.team_mode='individual' then new.team_size=1;new.student_formed=false;return new;end if;
 if new.kind<>'Performance task' or not wordside_private.owns_class(new.class_id,true) then raise exception 'Active class required';end if;
 new.team_size=2;
 select count(*) into n from public.enrollments where class_id=new.class_id;
 if n=0 then raise exception 'Empty roster';end if;
 if new.student_formed then
  if new.team_mode='class' then raise exception 'Choose a representative';end if;
  return new;
 end if;
 insert into wordside_private.teams(aid,learner,team,leader)
 select new.id,x.member,x.num,x.leads from jsonb_to_recordset(new.team_plan) x(member uuid,num int,leads boolean)
 join public.enrollments e on e.student_id=x.member and e.class_id=new.class_id where x.num between 1 and n;
 if (select count(*) from wordside_private.teams where aid=new.id)<>n
 or exists(select from wordside_private.teams where aid=new.id group by team having count(*) filter(where leader)<>1 or (new.team_mode='pair' and count(*)>2) or (new.team_mode='class' and count(*)<>n))
 then raise exception 'Check teams and leaders';end if;
 new.team_plan=null;
 return new;
end $$;
create trigger plan_teams before insert on public.assignments for each row execute function wordside_private.plan_teams();
revoke all on function wordside_private.plan_teams() from public,anon,authenticated;

create function wordside_private.may_represent(work_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.assignments a where a.id=work_id and
 (a.team_mode in ('individual','legacy') or exists(select from wordside_private.teams t where t.aid=a.id and t.learner=auth.uid() and t.leader)))
$$;
revoke all on function wordside_private.may_represent from public,anon;
grant execute on function wordside_private.may_represent to authenticated;
create policy team_submitter on public.submissions as restrictive for insert to authenticated with check(wordside_private.may_represent(assignment_id));

create function public.team_roster(work_id uuid) returns table(member uuid,display_name text,num int,leads boolean)
language sql stable security definer set search_path='' as $$
 select p.id,p.name,t.team,t.leader from public.assignments a
 join public.classes c on c.id=a.class_id
 join public.enrollments e on e.class_id=c.id
 join public.profiles p on p.id=e.student_id
 left join wordside_private.teams t on t.aid=a.id and t.learner=p.id
 left join wordside_private.teams mine on mine.aid=a.id and mine.learner=auth.uid()
 where a.id=work_id and a.team_mode in ('pair','group','class')
 and (c.teacher_id=auth.uid() or
 (coalesce(a.publish_at,now())<=now() and exists(select from public.enrollments z where z.class_id=c.id and z.student_id=auth.uid())
 and (mine.team=t.team or (mine.team is null and t.team is null and a.student_formed and not c.archived))))
 order by t.team,t.leader desc,lower(p.name),p.id
$$;

create function public.form_team(work_id uuid, classmates uuid[]) returns void language plpgsql security definer set search_path='' as $$
declare a public.assignments; ids uuid[]; next_num int; remaining int;
begin
 select * into a from public.assignments where id=work_id for update;
 if not found or not a.student_formed or a.team_mode not in ('pair','group') or coalesce(a.publish_at,now())>now()
 or not exists(select from public.classes c join public.enrollments e on e.class_id=c.id where c.id=a.class_id and not c.archived and e.student_id=auth.uid()) then raise exception 'Unavailable task';end if;
 ids=array_prepend(auth.uid(),coalesce(classmates,'{}'));
 select count(*) into remaining from public.enrollments e where e.class_id=a.class_id and not exists(select from wordside_private.teams t where t.aid=a.id and t.learner=e.student_id);
 if (a.team_mode='pair' and cardinality(ids)>2) or (cardinality(ids)<2 and remaining>1)
 or (select count(*) from public.enrollments e where e.class_id=a.class_id and e.student_id=any(ids))<>cardinality(ids)
 or exists(select from wordside_private.teams where aid=a.id and learner=any(ids)) then raise exception 'Check available classmates';end if;
 select coalesce(max(team),0)+1 into next_num from wordside_private.teams where aid=a.id;
 insert into wordside_private.teams(aid,learner,team,leader) select a.id,id,next_num,id=auth.uid() from unnest(ids) id;
end $$;

create function public.set_team_leader(work_id uuid,chosen uuid) returns void language plpgsql security definer set search_path='' as $$
declare target int;
begin
 select t.team into target from wordside_private.teams t join public.assignments a on a.id=t.aid join public.enrollments e on e.student_id=t.learner and e.class_id=a.class_id
 where t.aid=work_id and t.learner=chosen and a.team_mode in ('pair','group','class') and wordside_private.owns_class(a.class_id,true) for update of a;
 if not found then raise exception 'Unavailable leader';end if;
 update wordside_private.teams set leader=(learner=chosen) where aid=work_id and team=target;
end $$;
revoke all on function public.team_roster,public.form_team,public.set_team_leader from public,anon;
grant execute on function public.team_roster,public.form_team,public.set_team_leader to authenticated;