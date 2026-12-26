create index learner_number_lookup on wordside_private.learner_details(lrn);
create table wordside_private.login_limits(bucket text primary key, hits int, expires timestamptz);
revoke all on wordside_private.login_limits from public,anon,authenticated;
create function public.learner_login_target(num text) returns text language plpgsql security definer set search_path='' as $$
declare attempts int;
begin
 delete from wordside_private.login_limits where expires<now();
 insert into wordside_private.login_limits values(md5(num),1,now()+interval '5 minutes')
 on conflict(bucket) do update set hits=wordside_private.login_limits.hits+1 returning hits into attempts;
 if attempts>10 then return null;end if;
 return (select min(u.email) from wordside_private.learner_details d join auth.users u on u.id=d.student join public.profiles p on p.id=u.id where p.role='student' and d.lrn=num having count(*)=1);
end $$;
revoke all on function public.learner_login_target from public,anon,authenticated;
grant execute on function public.learner_login_target to service_role;
create function public.roster_number(learner uuid, replacement text default null) returns text language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.profiles p join public.enrollments e on e.student_id=p.id where p.id=learner and p.role='student' and p.created_by=auth.uid() and wordside_private.owns_class(e.class_id,true)) then raise exception 'Unavailable learner';end if;
 if replacement is not null then
 insert into wordside_private.learner_details(student,owner_id,lrn) values(learner,auth.uid(),nullif(replacement,''))
 on conflict(student) do update set lrn=excluded.lrn where wordside_private.learner_details.owner_id=auth.uid();
 end if;
 return (select lrn from wordside_private.learner_details where student=learner and owner_id=auth.uid());
end $$;
revoke all on function public.roster_number from public,anon;
grant execute on function public.roster_number to authenticated;
create table public.learner_photos(id uuid primary key references public.profiles on delete cascade, photo text not null check(length(photo)<=150000 and photo ~ '^data:image/(webp|png|jpeg);base64,[a-zA-Z0-9+/=]+$'));
alter table public.learner_photos enable row level security;
revoke all on public.learner_photos from public,anon,authenticated;
grant select,insert,update(photo,id),delete on public.learner_photos to authenticated;
create policy personal_photo on public.learner_photos for all to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy roster_photo on public.learner_photos for select to authenticated using(exists(select from public.profiles p where p.id=learner_photos.id and p.created_by=(select auth.uid())));
alter table public.classes add column weights int[] not null default '{30,50,20}' check(array_length(weights,1)=3 and weights[1]+weights[2]+weights[3]=100 and 0<=all(weights) and array_position(weights,null) is null);
alter table public.assignments add column team_size int not null default 1 check(team_size between 1 and 10 and (kind='Performance task' or team_size=1)), add column exam int not null default 0 check(exam between 0 and 3 and (kind='Activity' or exam=0));
grant update(weights) on public.classes to authenticated;
grant insert(team_size,exam) on public.assignments to authenticated;
create table wordside_private.keys(id uuid primary key references public.assignments on delete cascade deferrable initially deferred, answers jsonb);
create table wordside_private.teams(aid uuid references public.assignments on delete cascade, learner uuid references public.profiles on delete cascade, team int,primary key(aid,learner));
create index team_learner on wordside_private.teams(learner);
revoke all on wordside_private.keys,wordside_private.teams from public,anon,authenticated;
create function wordside_private.extract_key() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from jsonb_array_elements(new.questions) q where q ? 'accepted') then
 insert into wordside_private.keys select new.id,jsonb_agg(coalesce(q->'accepted','[]') order by i) from jsonb_array_elements(new.questions) with ordinality x(q,i);
 select jsonb_agg(q-'accepted' order by i) into new.questions from jsonb_array_elements(new.questions) with ordinality x(q,i);
 end if;
 return new;
end $$;
create trigger extract_key before insert on public.assignments for each row execute function wordside_private.extract_key();
create function wordside_private.allocate_teams() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.team_size>1 then
 insert into wordside_private.teams select new.id,p.id,1+(row_number() over(order by lower(p.name),p.id)-1)/new.team_size from public.enrollments e join public.profiles p on p.id=e.student_id where e.class_id=new.class_id;
 end if;
 return new;
end $$;
create trigger allocate_teams after insert on public.assignments for each row execute function wordside_private.allocate_teams();
create function public.work_teams(work_id uuid) returns table(team_no int,member_name text) language sql stable security definer set search_path='' as $$
 select t.team,p.name from wordside_private.teams t join public.profiles p on p.id=t.learner join public.assignments a on a.id=t.aid join public.enrollments e on e.class_id=a.class_id and e.student_id=p.id
 where t.aid=work_id and (wordside_private.owns_class(a.class_id,true) or (coalesce(a.publish_at,now())<=now() and exists(select from wordside_private.teams m join public.enrollments u on u.student_id=m.learner and u.class_id=a.class_id where m.aid=t.aid and m.team=t.team and m.learner=auth.uid()))) order by 1,2
$$;
revoke all on function public.work_teams from public,anon;
grant execute on function public.work_teams to authenticated;
alter table public.submissions add column auto_correct int, add column auto_count int,add column requested boolean not null default false;
create function wordside_private.check_answers() returns trigger language plpgsql security definer set search_path='' as $$
declare k jsonb;
begin
 select answers into k from wordside_private.keys where id=new.assignment_id;
 if k is not null then
 select count(*),count(*) filter(where exists(select from jsonb_array_elements_text(q) v where lower(trim(v))=lower(trim(new.answers->>(i::int-1))))) into new.auto_count,new.auto_correct from jsonb_array_elements(k) with ordinality x(q,i) where jsonb_array_length(q)>0;
 end if;
 return new;
end $$;
create trigger check_answers before insert on public.submissions for each row execute function wordside_private.check_answers();
create function wordside_private.share_work() returns trigger language plpgsql security definer set search_path='' as $$
declare a public.assignments;
begin
 select * into a from public.assignments where id=new.assignment_id;
 if a.team_size>1 and pg_trigger_depth()=1 then
 insert into public.submissions(assignment_id,student_id,version,answers,body)
 select a.id,t.learner,new.version,new.answers,new.body from wordside_private.teams t join wordside_private.teams m using(aid,team) join public.enrollments e on e.student_id=t.learner and e.class_id=a.class_id where t.aid=a.id and m.learner=new.student_id and t.learner<>m.learner;
 end if;
 if new.auto_count>0 and new.auto_count=jsonb_array_length(a.questions) then
 insert into public.reviews(submission_id,score,feedback,revise) values(new.id,round(a.points*new.auto_correct::numeric/new.auto_count),'Automatically checked · '||new.auto_correct||' of '||new.auto_count||' correct',false);
 end if;
 return new;
end $$;
create trigger share_work after insert on public.submissions for each row execute function wordside_private.share_work();
grant update(score,feedback,revise) on public.reviews to authenticated;
create policy amend_feedback on public.reviews for update to authenticated using(wordside_private.can_review(submission_id,score)) with check(wordside_private.can_review(submission_id,score));
create function wordside_private.share_review() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.submissions set requested=false where id=new.submission_id and requested;
 if pg_trigger_depth()=1 then
 insert into public.reviews(submission_id,score,feedback,revise)
 select b.id,new.score,new.feedback,new.revise from public.submissions s join wordside_private.teams m on m.aid=s.assignment_id and m.learner=s.student_id join wordside_private.teams t using(aid,team) join public.submissions b on b.assignment_id=t.aid and b.student_id=t.learner and b.version=s.version where s.id=new.submission_id and b.id<>s.id
 on conflict(submission_id) do update set score=excluded.score,feedback=excluded.feedback,revise=excluded.revise;
 end if;
 return new;
end $$;
create trigger share_review after insert or update on public.reviews for each row execute function wordside_private.share_review();
create function public.ask_revision(sid uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.submissions s set requested=true where s.id=sid and s.student_id=auth.uid() and not s.requested and not exists(select from public.submissions b where b.student_id=s.student_id and b.assignment_id=s.assignment_id and b.version>s.version) and exists(select from public.assignments a join public.classes c on c.id=a.class_id join public.enrollments e on e.class_id=c.id where a.id=s.assignment_id and not c.archived and e.student_id=auth.uid()) and not exists(select from public.reviews r where r.submission_id=sid and r.revise);
 if not found then raise exception 'Request no longer available';end if;
end $$;
revoke all on function public.ask_revision from public,anon;
grant execute on function public.ask_revision to authenticated;
revoke all on function wordside_private.extract_key(),wordside_private.allocate_teams(),wordside_private.check_answers(),wordside_private.share_work(),wordside_private.share_review() from public,anon,authenticated;
