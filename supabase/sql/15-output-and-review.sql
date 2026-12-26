-- Wordside 20. Existing grades remain unchanged. Cleared attempts remain auditable.
alter table public.assignments add column archived boolean not null default false,
 add column require_output boolean not null default false, add column allow_retry boolean not null default true,
 add column adjust_members boolean not null default false, add column extra_skills text[] not null default '{}';
alter table public.assignments alter column adjust_members set default true;
grant insert(require_output,allow_retry),update(extra_skills) on public.assignments to authenticated;
alter table public.submissions add column sender uuid,add column peers uuid[],add column outputs jsonb not null default '[]',
 add column cleared text, add column cleared_at timestamptz,add column frozen boolean not null default false;
grant insert(peers,outputs) on public.submissions to authenticated;
alter table public.reviews alter column score drop not null, add column team_base integer,
 add column adjustment integer,add column adjustment_note text,add column annotations jsonb not null default '[]';
grant insert(annotations),update(annotations) on public.reviews to authenticated;
create index output_paths on public.submissions using gin(outputs jsonb_path_ops) where outputs <> '[]'::jsonb;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('wordside-outputs','wordside-outputs',false,15728640,array['image/jpeg','image/png','image/webp','application/pdf','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.presentationml.presentation','audio/mpeg','audio/mp4','audio/webm']);
create policy output_insert on storage.objects for insert to authenticated with check(
 bucket_id='wordside-outputs' and split_part(name,'/',1)=auth.uid()::text and exists(
 select from public.assignments a join public.enrollments e on e.class_id=a.class_id join public.classes c on c.id=a.class_id where a.id::text=split_part(name,'/',2) and not a.archived and not c.archived and e.student_id=auth.uid()));
create policy output_read on storage.objects for select to authenticated using(bucket_id='wordside-outputs' and
 (split_part(name,'/',1)=auth.uid()::text or exists(select from public.submissions s where s.outputs <> '[]'::jsonb and s.outputs @> jsonb_build_array(jsonb_build_object('path',objects.name)))));
create policy output_discard on storage.objects for delete to authenticated using(bucket_id='wordside-outputs' and split_part(name,'/',1)=auth.uid()::text and not exists(select from public.submissions s where s.outputs <> '[]'::jsonb and s.outputs @> jsonb_build_array(jsonb_build_object('path',objects.name))));
create policy active_notice on public.notices as restrictive for select to authenticated using(exists(select from public.assignments a where a.id=work and not a.archived));
create or replace function wordside_private.can_submit(aid uuid,v int) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.assignments a join public.classes c on c.id=a.class_id join public.enrollments e on e.class_id=c.id
 where a.id=aid and e.student_id=auth.uid() and not c.archived and not a.archived and coalesce(a.publish_at,now())<=now() and
 (v=1 or exists(select from public.submissions s left join public.reviews r on r.submission_id=s.id
 where s.student_id=auth.uid() and s.assignment_id=aid and s.version=v-1 and not s.frozen and (s.cleared is not null or (a.allow_retry and r.revise)))))
$$;
revoke execute on function public.form_team from authenticated;
create function wordside_private.accept_output() returns trigger language plpgsql security definer set search_path='' as $$
declare a public.assignments; f jsonb;
begin
 if pg_trigger_depth()>1 then return new;end if;
 select * into a from public.assignments where id=new.assignment_id for update;
 if not found or new.student_id<>auth.uid() or not wordside_private.can_submit(a.id,new.version) then raise exception 'Unavailable attempt';end if;
 if jsonb_typeof(new.outputs)<>'array' or jsonb_array_length(new.outputs)>10 or (a.require_output and new.outputs='[]') then raise exception 'Check output files';end if;
 for f in select value from jsonb_array_elements(new.outputs) loop
  if coalesce(length(f->>'name'),0) not between 1 and 200 or not exists(select from storage.objects o where o.bucket_id='wordside-outputs' and o.name=f->>'path' and split_part(o.name,'/',1)=auth.uid()::text and split_part(o.name,'/',2)=a.id::text for share) then raise exception 'Invalid output';end if;
 end loop;
 if a.student_formed and not exists(select from wordside_private.teams where aid=a.id and learner=auth.uid()) then
  perform public.form_team(a.id,new.peers);
 elsif cardinality(new.peers)>0 then raise exception 'Recheck your team';end if;
 new.peers=null;new.sender=new.student_id;
 return new;
end $$;
create trigger accept_output before insert on public.submissions for each row execute function wordside_private.accept_output();
create or replace function wordside_private.share_work() returns trigger language plpgsql security definer set search_path='' as $$
declare a public.assignments;
begin
 select * into a from public.assignments where id=new.assignment_id;
 if pg_trigger_depth()>1 then return new;end if;
 if a.team_size>1 then
 insert into public.submissions(assignment_id,student_id,version,answers,body,sender,outputs)
 select a.id,t.learner,new.version,new.answers,new.body,new.student_id,new.outputs from wordside_private.teams t join wordside_private.teams m using(aid,team) join public.enrollments e on e.student_id=t.learner and e.class_id=a.class_id where t.aid=a.id and m.learner=new.student_id and t.learner<>m.learner;
 end if;
 if new.auto_count>0 and new.auto_count=jsonb_array_length(a.questions) then
 insert into public.reviews(submission_id,score,feedback) values(new.id,round(a.points*new.auto_correct::numeric/new.auto_count),'Automatically checked · '||new.auto_correct||' of '||new.auto_count||' correct');
 end if;
 return new;
end $$;
create function wordside_private.guard_attempt() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.requested and not exists(select from public.assignments a where a.id=new.assignment_id and a.allow_retry and not a.archived and not new.frozen and new.cleared is null and coalesce(new.sender,new.student_id)=new.student_id) then raise exception 'Request unavailable';end if;
 return new;
end $$;
create trigger guard_attempt before update of requested on public.submissions for each row execute function wordside_private.guard_attempt();
create function wordside_private.lock_team() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from public.assignments a where a.id=new.aid and a.archived) or exists(select from public.submissions s where s.assignment_id=new.aid and s.student_id=new.learner and s.cleared is null and (s.frozen or old.leader<>new.leader)) then raise exception 'Team is locked after submission';end if;
 return new;
end $$;
create trigger lock_team before update of leader,participation on wordside_private.teams for each row execute function wordside_private.lock_team();

create function wordside_private.resolve_mark() returns trigger language plpgsql security definer set search_path='' as $$
declare s public.submissions;a public.assignments; mark int;
begin
 select * into s from public.submissions where id=new.submission_id;
 select * into a from public.assignments where id=s.assignment_id for update;
 if a.archived or s.frozen or s.cleared is not null or exists(select from public.submissions u where u.assignment_id=a.id and u.student_id=s.student_id and u.version>s.version)
 or (new.revise and not a.allow_retry) or jsonb_typeof(new.annotations)<>'array' or length(new.annotations::text)>30000 then raise exception 'Review unavailable';end if;
 if coalesce(s.sender,s.student_id)=s.student_id then
  if new.score is null then raise exception 'A score is required';end if;
  new.team_base=new.score;
 elsif pg_trigger_depth()=1 and (tg_op='INSERT' or (new.adjustment is not distinct from old.adjustment and new.adjustment_note is not distinct from old.adjustment_note)) then raise exception 'Grade the original submission';end if;
 if new.adjustment is not null then new.score=new.adjustment;
 elsif a.adjust_members and a.team_mode in ('group','class') and s.sender<>s.student_id then
  select participation into mark from wordside_private.teams where learner=s.student_id and aid=a.id;
  new.score=case when mark is null then null else greatest(0,new.team_base-(5-mark)) end;
 else new.score=new.team_base;end if;
 return new;
end $$;
create trigger resolve_mark before insert or update on public.reviews for each row execute function wordside_private.resolve_mark();
create or replace function wordside_private.share_review() returns trigger language plpgsql security definer set search_path='' as $$
declare src public.submissions;
begin
 select * into src from public.submissions where id=new.submission_id;
 update public.submissions set requested=false where id=src.id and requested;
 if (src.sender=src.student_id or (src.sender is null and pg_trigger_depth()=1)) and (tg_op='INSERT' or (new.adjustment is not distinct from old.adjustment and new.adjustment_note is not distinct from old.adjustment_note)) then
 insert into public.reviews(submission_id,score,team_base,feedback,revise,annotations)
 select b.id,new.team_base,new.team_base,new.feedback,new.revise,new.annotations from wordside_private.teams m join wordside_private.teams t using(aid,team) join public.submissions b on b.assignment_id=t.aid and b.student_id=t.learner and b.version=src.version where m.aid=src.assignment_id and m.learner=src.student_id and b.id<>src.id
 on conflict(submission_id) do update set score=excluded.team_base,team_base=excluded.team_base,feedback=excluded.feedback,revise=excluded.revise,annotations=excluded.annotations;
 end if;
 return new;
end $$;
create function wordside_private.rating_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.reviews r set score=r.team_base where r.submission_id=(select s.id from public.submissions s join public.assignments a on a.id=s.assignment_id where a.id=new.aid and s.student_id=new.learner and a.adjust_members and s.sender<>s.student_id and s.cleared is null order by s.version desc limit 1) and r.adjustment is null;
 return new;
end $$;
create trigger rating_changed after update of participation on wordside_private.teams for each row when(new.participation is distinct from old.participation) execute function wordside_private.rating_changed();

create function public.manage_attempt(sid uuid,op text,reason text,points int default null) returns void language plpgsql security definer set search_path='' as $$
declare a public.assignments;s public.submissions; r public.reviews;
begin
 select * into s from public.submissions where id=sid;
 select * into a from public.assignments where id=s.assignment_id and wordside_private.owns_class(class_id,true) and not archived for update;
 if not found or s.frozen or s.cleared is not null or coalesce(length(trim(reason)),0) not between 1 and 500 or exists(select from public.submissions b where b.assignment_id=a.id and b.student_id=s.student_id and b.version>s.version) then raise exception 'Check the latest attempt and reason';end if;
 select * into s from public.submissions where id=sid for update;
 if s.cleared is not null or s.frozen then raise exception 'Attempt already closed';end if;
 select * into r from public.reviews where submission_id=sid;
 if op='override' then
  if r.submission_id is null or points not between 0 and a.points then raise exception 'Check score';end if;
  if r.adjustment is not distinct from points and r.adjustment_note is not distinct from reason then return;end if;
  update public.reviews set adjustment=points,adjustment_note=reason,score=coalesce(team_base,score) where submission_id=sid;
 elsif op='clear' then
  update public.submissions b set cleared=reason,cleared_at=now(),requested=false where b.assignment_id=a.id and b.cleared is null and (b.student_id=s.student_id or exists(select from wordside_private.teams m join wordside_private.teams t using(aid,team) where m.aid=a.id and m.learner=s.student_id and t.learner=b.student_id));
  insert into public.notices(work,recipient,heading,detail) select a.id,b.student_id,'Submission cleared',a.title||' · '||reason from public.submissions b where b.assignment_id=a.id and b.cleared_at=now() and b.version=s.version;
 elsif op='decline' and s.requested then
  update public.submissions set requested=false where id=sid;
  insert into public.notices(work,recipient,heading,detail) values(a.id,s.student_id,'Request declined',a.title||' · '||reason);
 else raise exception 'Unknown action';end if;
end $$;
create function public.archive_work(work_id uuid,closing boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.assignments set archived=closing where id=work_id and archived<>closing and wordside_private.owns_class(class_id,true);
 if not found then raise exception 'Unavailable assignment';end if;
 if closing then
 delete from wordside_private.outbox where aid=work_id;
 update public.submissions set frozen=true,requested=false where assignment_id=work_id and cleared is null;
 end if;
end $$;
revoke all on function public.manage_attempt,public.archive_work from public,anon;
grant execute on function public.manage_attempt,public.archive_work to authenticated;
revoke all on function wordside_private.accept_output,wordside_private.guard_attempt,wordside_private.lock_team,wordside_private.resolve_mark,wordside_private.rating_changed from public,anon,authenticated;

create or replace function wordside_private.notify_work() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='assignments' then
 insert into public.notices(work,recipient,available,heading,detail)
 select new.id,e.student_id,coalesce(new.publish_at,now()),'New '||lower(new.kind),new.title||' · '||c.name||' · Due '||to_char(new.due_at at time zone 'Asia/Manila','Mon DD, HH24:MI')||' PHT'
 from public.enrollments e join public.classes c on c.id=e.class_id where e.class_id=new.class_id;
 elsif tg_table_name='submissions' then
 if (tg_op='UPDATE' and new.requested) or (tg_op='INSERT' and pg_trigger_depth()=1) then
 insert into public.notices(work,response,recipient,heading,detail)
 select a.id,new.id,c.teacher_id,case when new.requested then 'Resubmission request' when new.version>1 then 'Work resubmitted' else 'New submission' end,
 p.name||case when new.requested then ' requested another attempt on ' when new.version>1 then ' resubmitted ' else ' submitted ' end||a.title||' · '||c.name
 from public.assignments a join public.classes c on c.id=a.class_id join public.profiles p on p.id=new.student_id where a.id=new.assignment_id;
 end if;
 else
 insert into public.notices(work,response,recipient,heading,detail)
 select a.id,s.id,s.student_id,case when new.revise then 'Revision opened' else 'Feedback available' end,a.title||' · '||coalesce(new.score||' / '||a.points,'Not rated')
 from public.submissions s join public.assignments a on a.id=s.assignment_id where s.id=new.submission_id;
 end if;
 return new;
end $$;
create or replace function wordside_private.remind_work() returns void language plpgsql security definer set search_path='' as $$
begin
 delete from public.notices where available<now()-interval '7 days';
 with pending as (
 insert into wordside_private.reminded
 select a.id,e.student_id from public.assignments a join public.classes c on c.id=a.class_id join public.enrollments e on e.class_id=c.id
 where not a.archived and a.reminder_hours>0 and not c.archived and coalesce(a.publish_at,now())<=now() and a.due_at>now()
 and now()>=a.due_at-make_interval(hours=>a.reminder_hours)
 and not exists(select from public.submissions s where s.assignment_id=a.id and s.student_id=e.student_id and s.cleared is null)
 on conflict do nothing returning *)
 insert into public.notices(work,recipient,heading,detail) select a.id,p.recipient,'Deadline approaching',a.title||' · Due '||to_char(a.due_at at time zone 'Asia/Manila','Mon DD, HH24:MI')||' PHT' from pending p join public.assignments a on a.id=p.work;
end $$;

alter function wordside_private.may_represent(uuid) volatile;
update public.submissions s set sender=t.learner from wordside_private.teams t join wordside_private.teams m using(aid,team)
where t.leader and s.assignment_id=t.aid and s.student_id=m.learner and exists(select from public.submissions b where b.assignment_id=t.aid and b.student_id=t.learner and b.version=s.version);
create table public.skill_notes(
 id uuid primary key default gen_random_uuid(),room uuid not null references public.classes on delete cascade,
 learner uuid not null references public.profiles on delete cascade,skill text not null check(length(skill) between 1 and 180),
 level text not null check(level in ('Beginning','Developing','Proficient','Advanced')),reason text not null check(length(trim(reason)) between 1 and 1000),
 unique(room,learner,skill));
create index skill_learner on public.skill_notes(learner);
alter table public.skill_notes enable row level security;
revoke all on public.skill_notes from anon,authenticated;
grant select,insert,update(level,reason,room,learner,skill) on public.skill_notes to authenticated;
create policy skill_read on public.skill_notes for select to authenticated using(wordside_private.owns_class(room) or (learner=auth.uid() and exists(select from public.enrollments where class_id=room and student_id=learner)));
create policy skill_teacher on public.skill_notes for all to authenticated using(wordside_private.owns_class(room,true)) with check(wordside_private.owns_class(room,true) and exists(select from public.enrollments where class_id=room and student_id=learner));
alter table public.assignments add constraint skills_size check(cardinality(extra_skills)<=30 and length(extra_skills::text)<6000);

create or replace function wordside_private.rename_skill() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.section='Competencies' and old.title is distinct from new.title and not exists(select from public.journal j where j.owner_id=old.owner_id and j.section=old.section and j.title=old.title and j.id<>old.id) then
 update public.assignments a set competency=case when a.competency=old.title then new.title else a.competency end,extra_skills=array_replace(a.extra_skills,old.title,new.title)
 from public.classes c where c.id=a.class_id and c.teacher_id=old.owner_id and (a.competency=old.title or old.title=any(a.extra_skills));
 update public.skill_notes n set skill=new.title from public.classes c where c.id=n.room and c.teacher_id=old.owner_id and n.skill=old.title;
 end if;
 return new;
end $$;
