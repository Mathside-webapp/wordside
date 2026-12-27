begin;
do $$
declare t uuid:=gen_random_uuid(); l uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); s uuid:=gen_random_uuid();plan jsonb;
begin
insert into auth.users(id,email) select x,x||'@student.wordside.invalid' from unnest(array[t,l,b]) x;
insert into public.profiles(id,name,role,created_by) values(t,'Test teacher','teacher',null),(l,'A','student',t),(b,'B','student',t);
insert into public.classes(id,name,teacher_id,grade,year) values(c,'Test',t,9,'2026');
insert into public.enrollments values(c,l),(c,b);
perform set_config('request.jwt.claim.sub',t::text,true);
set local role authenticated;
insert into public.assignments(class_id,title,kind,category,prompt,points,due_at,questions,shuffle) values(c,'Quiz','Activity','Reading','Read',10,now()+interval '1 day','[{"points":7,"accepted":["red"]},{"points":3,"accepted":["blue"]}]',true) returning id into a;
if (select questions->0?'accepted' from public.assignments where id=a) or public.work_keys(a)->0->>0 is distinct from 'red' then raise exception 'key';end if;
select to_jsonb(x)||jsonb_build_object('versions',jsonb_build_object(a,0),'title','Revised','questions','[{"points":7,"accepted":["green"]},{"points":3,"accepted":["blue"]}]'::jsonb) into plan from public.assignments x where id=a;
perform public.revise_work(array[a],plan);
-- A semantic change to question text must invalidate previously open forms.
plan=plan||jsonb_build_object('versions',jsonb_build_object(a,1),'questions','[{"text":"Colour","points":7,"accepted":["green"]},{"points":3,"accepted":["blue"]}]'::jsonb);
perform public.revise_work(array[a],plan);
perform set_config('request.jwt.claim.sub',l::text,true);
if public.work_keys(a) is not null then raise exception 'student read key';end if;
begin perform public.revise_work(array[a],plan||jsonb_build_object('versions',jsonb_build_object(a,2)));raise exception 'bad';exception when others then if sqlerrm='bad' then raise;end if;end;
begin
 insert into public.submissions(assignment_id,body,version,answers,question_revision) values(a,'stale',1,'[" Green ","red"]',0);
 raise exception 'bad';
exception when others then if sqlerrm not like 'Questions changed%' then raise;end if;end;
insert into public.submissions(assignment_id,body,version,answers,question_revision) values(a,'responses',1,'[" Green ","red"]',1) returning id into s;
perform set_config('request.jwt.claim.sub',t::text,true);
if (select score from public.reviews where submission_id=s) is distinct from 7 then raise exception 'weighted';end if;
plan=plan||jsonb_build_object('versions',jsonb_build_object(a,2));
begin perform public.revise_work(array[a],plan);raise exception 'bad';exception when others then if sqlerrm<>'Assessment already answered' then raise;end if;end;
perform public.revise_work(array[a],plan-array['questions','rubric','shuffle','points','passage','require_output']);
update public.reviews set score=8,annotations='[{"marks":[7,1]}]',feedback='Partial' where submission_id=s;
perform public.archive_sections(array[a],true);
perform public.release_outputs(a);
perform public.archive_sections(array[a],false);
if (select score from public.reviews where submission_id=s) is distinct from 8 or not (select frozen from public.submissions where id=s) then raise exception 'lost grade';end if;
end $$;
select true passed;
rollback;