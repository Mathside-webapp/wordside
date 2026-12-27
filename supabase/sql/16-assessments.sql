-- Existing scores and unweighted questions keep their original scale.
alter table public.assignments add column shuffle boolean not null default false,
 add column rubric jsonb not null default '[]' check(jsonb_typeof(rubric)='array' and length(rubric::text)<10000),
 add column link_id uuid, add column revision int not null default 0, add column question_revision int not null default 0;
grant insert(shuffle,rubric,link_id) on public.assignments to authenticated;
alter table public.submissions add column earned int, add column question_revision int not null default 0;
grant insert(question_revision) on public.submissions to authenticated;
create function wordside_private.check_question_revision() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if pg_trigger_depth()=1 and new.question_revision<>(select question_revision from public.assignments where id=new.assignment_id) then raise exception 'Questions changed. Refresh the assessment before submitting.';end if;
 return new;
end $$;
create trigger check_question_revision before insert on public.submissions for each row execute function wordside_private.check_question_revision();
revoke all on function wordside_private.check_question_revision() from public,anon,authenticated;

create function wordside_private.valid_scale() returns trigger language plpgsql set search_path='' as $$
declare items jsonb;
begin
 foreach items in array array[new.questions,new.rubric] loop
 if items<>'[]' and (items=new.rubric or exists(select from jsonb_array_elements(items) q where q?'points')) then
 if exists(select from jsonb_array_elements(items) q where coalesce(q->>'points','') !~ '^[1-9][0-9]{0,3}$')
 or (select sum((q->>'points')::int) from jsonb_array_elements(items) q)<>new.points then raise exception 'Point totals must match';end if;
 end if;
 end loop;
 return new;
end $$;
create trigger valid_scale before insert or update of questions,rubric,points on public.assignments for each row execute function wordside_private.valid_scale();
create or replace function wordside_private.check_answers() returns trigger language plpgsql security definer set search_path='' as $$
declare k jsonb; qs jsonb;
begin
 select answers into k from wordside_private.keys where id=new.assignment_id;
 select questions into qs from public.assignments where id=new.assignment_id;
 select count(*),count(*) filter(where ok),sum(case when ok then (qs->idx->>'points')::int else 0 end)
 into new.auto_count,new.auto_correct,new.earned
 from (select i::int-1 idx,exists(select from jsonb_array_elements_text(q) v where lower(trim(v))=lower(trim(new.answers->>(i::int-1)))) ok
 from jsonb_array_elements(k) with ordinality x(q,i) where jsonb_array_length(q)>0) checks;
 if not coalesce(qs->0?'points',false) then new.earned=null;end if;
 return new;
end $$;
create or replace function wordside_private.share_work() returns trigger language plpgsql security definer set search_path='' as $$
declare a public.assignments;
begin
 select * into a from public.assignments where id=new.assignment_id;
 if pg_trigger_depth()>1 then return new;end if;
 if a.team_size>1 then
 insert into public.submissions(assignment_id,student_id,version,answers,body,sender,outputs)
 select a.id,t.learner,new.version,new.answers,new.body,new.student_id,new.outputs from wordside_private.teams t join wordside_private.teams m using(aid,team) join public.enrollments e on e.student_id=t.learner and e.class_id=a.class_id where t.aid=a.id and m.learner=new.student_id and t.learner<>m.learner;
 end if;
 if new.auto_count>0 and new.auto_count=jsonb_array_length(a.questions) and a.rubric='[]' then
 insert into public.reviews(submission_id,score,feedback) values(new.id,coalesce(new.earned,round(a.points*new.auto_correct::numeric/new.auto_count)),'Automatically checked · '||new.auto_correct||' of '||new.auto_count||' correct');
 end if;
 return new;
end $$;

create function public.work_keys(work_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select k.answers from public.assignments a join wordside_private.keys k using(id)
 where a.id=work_id and wordside_private.owns_class(a.class_id,true)
$$;
create function public.revise_work(ids uuid[],changes jsonb) returns void language plpgsql security definer set search_path='' as $$
declare a public.assignments; qs jsonb; keys jsonb; p timestamptz; locked boolean; n int:=0;
begin
 for a in select * from public.assignments where id=any(ids) order by id for update loop
 n=n+1;
 if a.archived or not wordside_private.owns_class(a.class_id,true) or a.revision is distinct from (changes->'versions'->>a.id::text)::int then raise exception 'Refresh and check selected sections';end if;
 locked=exists(select from public.submissions where assignment_id=a.id);
 p=case when a.publish_at>now() then (changes->>'publish_at')::timestamptz else a.publish_at end;
 if not (changes?'questions') then qs=a.questions;
 else
 if locked then raise exception 'Assessment already answered';end if;
 select coalesce(jsonb_agg(q-'accepted' order by i),'[]'),jsonb_agg(coalesce(q->'accepted','[]') order by i)
 into qs,keys from jsonb_array_elements(changes->'questions') with ordinality x(q,i);
 insert into wordside_private.keys values(a.id,keys) on conflict(id) do update set answers=excluded.answers;
 end if;
 update public.assignments set title=changes->>'title',prompt=changes->>'prompt',due_at=(changes->>'due_at')::timestamptz,
 publish_at=p,reminder_hours=(changes->>'reminder_hours')::int,allow_retry=(changes->>'allow_retry')::boolean,
 competency=changes->>'competency',category=changes->>'category',questions=qs,revision=revision+1,question_revision=question_revision+case when qs is distinct from a.questions or coalesce((changes->>'shuffle')::boolean,a.shuffle)<>a.shuffle then 1 else 0 end,
 rubric=coalesce(changes->'rubric',a.rubric),shuffle=coalesce((changes->>'shuffle')::boolean,a.shuffle),
 points=coalesce((changes->>'points')::int,a.points),passage=coalesce(changes->>'passage',a.passage),
 require_output=coalesce((changes->>'require_output')::boolean,a.require_output)
 where id=a.id and (not locked or not(changes ?| array['rubric','shuffle','points','passage','require_output']));
 if not found then raise exception 'Assessment already answered';end if;
 if a.due_at<>(changes->>'due_at')::timestamptz or a.reminder_hours<>(changes->>'reminder_hours')::int then
 delete from wordside_private.reminded where work=a.id;
 delete from public.notices where work=a.id and heading='Deadline approaching';
 end if;
 delete from public.notices where work=a.id and available>now() and response is null;
 insert into public.notices(work,recipient,available,heading,detail)
 select a.id,e.student_id,greatest(now(),p),'Updated '||lower(a.kind),(changes->>'title')||' · '||c.name||' · Due '||to_char((changes->>'due_at')::timestamptz at time zone 'Asia/Manila','Mon DD, HH24:MI')||' PHT'
 from public.enrollments e join public.classes c on c.id=e.class_id where e.class_id=a.class_id;
 end loop;
 if n=0 or n<>cardinality(ids) then raise exception 'Missing section';end if;
end $$;
create function public.archive_sections(ids uuid[],closing boolean) returns void language plpgsql security invoker set search_path='' as $$
declare i uuid;
begin
 for i in select distinct unnest(ids) order by 1 loop perform public.archive_work(i,closing);end loop;
end $$;
-- Keep retries possible even after the work is reopened or removed.
create table wordside_private.cleanup(path text primary key,owner uuid not null);
revoke all on wordside_private.cleanup from public,anon,authenticated;
create function public.release_outputs(work_id uuid) returns setof text language plpgsql security definer set search_path='' as $$
begin
 perform from public.assignments where id=work_id and archived and wordside_private.owns_class(class_id,true) for update;
 if not found then raise exception 'Archive work first';end if;
 insert into wordside_private.cleanup select distinct f->>'path',auth.uid() from public.submissions s cross join lateral jsonb_array_elements(s.outputs) f where s.assignment_id=work_id and split_part(f->>'path','/',2)=work_id::text on conflict do nothing;
 update public.submissions set outputs='[]' where assignment_id=work_id and outputs<>'[]';
 return query select path from wordside_private.cleanup where owner=auth.uid() and split_part(path,'/',2)=work_id::text;
end $$;
create function wordside_private.disposable(p text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from wordside_private.cleanup where owner=auth.uid() and path=p) and not exists(select from public.submissions s where s.outputs @> jsonb_build_array(jsonb_build_object('path',p)))
$$;
create policy retired_read on storage.objects for select to authenticated using(bucket_id='wordside-outputs' and wordside_private.disposable(name));
create policy retired_remove on storage.objects for delete to authenticated using(bucket_id='wordside-outputs' and wordside_private.disposable(name));
revoke all on function public.work_keys, public.revise_work,public.archive_sections,public.release_outputs,wordside_private.disposable from public,anon;
grant execute on function public.work_keys,public.revise_work,public.archive_sections,public.release_outputs,wordside_private.disposable to authenticated;
