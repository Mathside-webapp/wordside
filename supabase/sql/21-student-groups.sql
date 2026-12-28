begin;
-- All writes serialize on the assignment row; a learner cannot join two teams.
create or replace function public.form_team(work_id uuid, classmates uuid[])
returns void language plpgsql security definer set search_path='' as $$
declare a public.assignments; ids uuid[]; next_num int; remaining int;
begin
 select * into a from public.assignments where id=work_id for update;
 if not found or a.archived or not a.student_formed or a.team_mode not in ('pair','group') or coalesce(a.publish_at,now())>now()
 or not exists(select from public.classes c join public.enrollments e on e.class_id=c.id where c.id=a.class_id and not c.archived and e.student_id=auth.uid()) then raise exception 'Unavailable task';end if;
 ids=array_prepend(auth.uid(),coalesce(classmates,'{}'));
 select count(*) into remaining from public.enrollments e where e.class_id=a.class_id and not exists(select from wordside_private.teams t where t.aid=a.id and t.learner=e.student_id);
 if (a.team_mode='pair' and cardinality(ids)>2) or (a.team_mode='group' and cardinality(ids)>a.member_limit)
 or (cardinality(ids)<2 and remaining>1)
 or (select count(*) from public.enrollments e where e.class_id=a.class_id and e.student_id=any(ids))<>cardinality(ids)
 or exists(select from wordside_private.teams where aid=a.id and learner=any(ids)) then raise exception 'Check available classmates';end if;
 select coalesce(max(team),0)+1 into next_num from wordside_private.teams where aid=a.id;
 insert into wordside_private.teams(aid,learner,team,leader) select a.id,id,next_num,id=auth.uid() from unnest(ids) id;
end $$;
revoke all on function public.form_team(uuid,uuid[]) from public,anon,authenticated;

-- Student-facing formation: students must pick their own leader.
-- The existing pair workflow keeps its creator as submitter.
create or replace function public.create_student_team(work_id uuid,classmates uuid[],chosen uuid default null)
returns void language plpgsql security definer set search_path='' as $$
declare a public.assignments; team_no int;
begin
 if auth.uid() is null then raise exception 'Sign in required';end if;
 select * into a from public.assignments where id=work_id for update;
 if not found or a.team_mode not in ('group','pair') then raise exception 'Unavailable task';end if;
 if (a.team_mode='group' and chosen is null) or (chosen is not null and not (chosen=auth.uid() or chosen=any(coalesce(classmates,'{}')))) then raise exception 'Choose a member of your group';end if;
 perform public.form_team(work_id,classmates);
 if a.team_mode='group' then
  select team into team_no from wordside_private.teams where aid=work_id and learner=auth.uid();
  update wordside_private.teams set leader=(chosen is not null and learner=chosen) where aid=work_id and team=team_no;
 end if;
end $$;
revoke all on function public.create_student_team(uuid,uuid[],uuid) from public,anon;
grant execute on function public.create_student_team(uuid,uuid[],uuid) to authenticated;

create or replace function public.choose_group_leader(work_id uuid, chosen uuid)
returns void language plpgsql security definer set search_path='' as $$
declare a public.assignments; team_no int;
begin
 select * into a from public.assignments where id=work_id for update;
 if not found or a.archived or not a.student_formed or a.team_mode<>'group' or coalesce(a.publish_at,now())>now()
 or not exists(select from public.classes c join public.enrollments e on e.class_id=c.id where c.id=a.class_id and not c.archived and e.student_id=auth.uid()) then raise exception 'Unavailable task';end if;
 select team into team_no from wordside_private.teams where aid=work_id and learner=auth.uid();
 if team_no is null or chosen is null or not exists(select from wordside_private.teams t join public.enrollments e on e.student_id=t.learner and e.class_id=a.class_id where t.aid=work_id and t.team=team_no and t.learner=chosen)
 or exists(select from wordside_private.teams where aid=work_id and team=team_no and leader)
 or exists(select from public.submissions s join wordside_private.teams t on t.aid=s.assignment_id and t.learner=s.student_id where s.assignment_id=work_id and t.team=team_no and s.cleared is null)
 then raise exception 'Leader selection is no longer available';end if;
 update wordside_private.teams set leader=(learner=chosen) where aid=work_id and team=team_no;
end $$;
revoke all on function public.choose_group_leader(uuid,uuid) from public,anon;
grant execute on function public.choose_group_leader(uuid,uuid) to authenticated;

-- Only the student-selected group leader may submit. The row lock serializes submissions.
-- Existing team rows, responses, grades, and pair/class rules stay unchanged.
create or replace function wordside_private.accept_output()
returns trigger language plpgsql security definer set search_path='' as $$
declare a public.assignments; f jsonb; team_no int;
begin
 if pg_trigger_depth()>1 then return new;end if;
 select * into a from public.assignments where id=new.assignment_id for update;
 if not found or new.student_id<>auth.uid() or not wordside_private.can_submit(a.id,new.version) then raise exception 'Unavailable attempt';end if;
 if jsonb_typeof(new.outputs)<>'array' or jsonb_array_length(new.outputs)>10 or (a.require_output and new.outputs='[]') then raise exception 'Check output files';end if;
 for f in select value from jsonb_array_elements(new.outputs) loop
  if coalesce(length(f->>'name'),0) not between 1 and 200 or not exists(select from public.wordside_r2_files o where o.bucket='wordside-outputs' and o.state='ready' and o.path=f->>'path' and split_part(o.path,'/',1)=auth.uid()::text and split_part(o.path,'/',2)=a.id::text for share) then raise exception 'Invalid output';end if;
 end loop;
 if a.student_formed and not exists(select from wordside_private.teams where aid=a.id and learner=auth.uid()) then
  if a.team_mode='group' then raise exception 'Create a group and choose your leader first';end if;
  perform public.form_team(a.id,new.peers);
 elsif cardinality(new.peers)>0 then raise exception 'Recheck your team';end if;
 if not wordside_private.may_represent(a.id) then raise exception 'Only the selected submitter may submit';end if;
 new.peers=null;new.sender=new.student_id;
 return new;
end $$;
-- Keep the submission policy and R2 file checks in place.
notify pgrst,'reload schema';
commit;
