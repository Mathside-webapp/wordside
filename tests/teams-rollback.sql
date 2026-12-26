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
plan=jsonb_build_array(jsonb_build_object('member',l,'num',1,'leads',true),jsonb_build_object('member',b,'num',1,'leads',false));
insert into public.assignments(class_id,title,kind,category,prompt,points,due_at,team_mode,team_plan) values(c,'test','Performance task','Standard','class',20,now()+interval '1 day','class',plan) returning id into a;
insert into public.assignments(class_id,title,kind,category,prompt,points,due_at,team_mode,student_formed) values(c,'pair','Performance task','Standard','pairs',20,now()+interval '1 day','pair',true) returning id into g;
insert into public.assignments(class_id,title,kind,category,prompt,points,due_at,team_mode,team_plan) values(c,'group','Performance task','Standard','groups',20,now()+interval '1 day','group',plan) returning id into s;
perform public.set_team_leader(s,b);
perform set_config('request.jwt.claim.sub',l::text,true);
if wordside_private.may_represent(s) then raise exception 'old leader';end if;
if (select count(*) from public.team_roster(g))<>2 then raise exception 'roster';end if;
perform public.form_team(g,array[b]);
begin
 perform public.form_team(g,array[b]);
 raise exception 'duplicate team accepted';
exception when raise_exception then
 if sqlerrm<>'Check available classmates' then raise;end if;
end;
insert into public.submissions(assignment_id,body,version) values(g,'pair answer',1),(a,'class answer',1);
perform set_config('request.jwt.claim.sub',b::text,true);
if (select count(*) from public.submissions where assignment_id in(a,g))<>2 then raise exception 'copies';end if;
begin
 insert into public.submissions(assignment_id,body,version) values(g,'duplicate',1);
 raise exception 'member allowed';
exception when insufficient_privilege then null;end;
insert into public.submissions(assignment_id,body,version) values(s,'group output',1);
perform public.rate_participation(s,jsonb_build_array(jsonb_build_object('member',l,'mark',4)));
perform set_config('request.jwt.claim.sub',l::text,true);
if exists(select from public.participation_marks(s)) then raise exception 'private rating';end if;
perform set_config('request.jwt.claim.sub',t::text,true);
if not exists(select from public.participation_marks(s) where mark=4) then raise exception 'rating';end if;
insert into public.reviews(submission_id,score,feedback) select id,17,'ok' from public.submissions where assignment_id=s and student_id=b;
if (select count(*) from public.submissions u join public.reviews r on u.id=r.submission_id where u.assignment_id=s and score=17)<>2 then raise exception 'grading';end if;
reset role;
end $$;
select true as passed;rollback;