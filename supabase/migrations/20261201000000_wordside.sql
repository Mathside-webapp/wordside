
begin;
create schema wordside_private;
revoke all on schema wordside_private from public;
grant usage on schema wordside_private to authenticated;

create table public.profiles (
 id uuid primary key references auth.users on delete restrict,
 name text not null check(length(trim(name)) between 1 and 100),
 role text not null check(role in ('admin','teacher','student')),
 created_by uuid references public.profiles,
 created_at timestamptz not null default now()
);
create index on public.profiles(created_by,created_at);
create table public.classes (
 id uuid primary key default gen_random_uuid(),
 teacher_id uuid not null default auth.uid() references public.profiles,
 name text not null check(length(trim(name)) between 1 and 100),
 grade int not null check(grade between 1 and 12),
 year text not null check(length(year) between 4 and 20),
 archived boolean not null default false
);
create index on public.classes(teacher_id);
create table public.enrollments (
 class_id uuid references public.classes,
 student_id uuid references public.profiles,
 primary key(class_id,student_id)
);
create index on public.enrollments(student_id);
create table public.assignments (
 id uuid primary key default gen_random_uuid(),
 class_id uuid not null references public.classes,
 title text not null check(length(trim(title)) between 1 and 180),
 kind text not null check(kind in ('Activity','Performance task')),
 category text not null check(category in ('Reading','Writing','Grammar','Vocabulary','Literature','Standard','Mixed','Speaking','Listening')),
 prompt text not null check(length(trim(prompt)) between 1 and 8000),
 passage text not null default '' check(length(passage)<=50000),
 competency text not null default '' check(length(competency)<=250),
 points int not null check(points between 1 and 1000),
 due_at timestamptz not null,
 created_at timestamptz not null default now()
);
create index on public.assignments(class_id,due_at);
create table public.submissions (
 id uuid primary key default gen_random_uuid(),
 assignment_id uuid not null references public.assignments,
 student_id uuid not null default auth.uid() references public.profiles,
 body text not null check(length(trim(body)) between 1 and 50000),
 version int not null check(version>0),
 created_at timestamptz not null default now(),
 unique(assignment_id,student_id,version)
);
create index on public.submissions(student_id,created_at);
create table public.reviews (
 submission_id uuid primary key references public.submissions,
 score integer not null check(score>=0),
 feedback text not null check(length(trim(feedback)) between 1 and 8000),
 revise boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.journal (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references public.profiles,
 section text not null check(section in ('Notebook','Resource Library','Calendar','Competencies')),
 title text not null check(length(trim(title)) between 1 and 180),
 body text not null check(length(body)<=50000),
 created_at timestamptz not null default now()
);
create index on public.journal(owner_id,section);

create function wordside_private.is_teacher() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.profiles where id=auth.uid() and role='teacher')
$$;
create function wordside_private.owns_class(cid uuid, active boolean default false) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.classes where id=cid and teacher_id=auth.uid() and (not active or not archived))
$$;
create function wordside_private.can_submit(aid uuid,v int) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.assignments a join public.classes c on c.id=a.class_id join public.enrollments e on e.class_id=c.id
 where a.id=aid and e.student_id=auth.uid() and not c.archived and
 (v=1 or exists(select from public.submissions s join public.reviews r on s.id=r.submission_id
 where s.student_id=auth.uid() and s.assignment_id=aid and s.version=v-1 and r.revise)))
$$;
create function wordside_private.can_review(sid uuid,grade integer) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.submissions s join public.assignments a on a.id=s.assignment_id
 where s.id=sid and grade between 0 and a.points and wordside_private.owns_class(a.class_id,true))
$$;
revoke execute on all functions in schema wordside_private from public,anon;
grant execute on all functions in schema wordside_private to authenticated;

do $$
declare t text;
begin
 foreach t in array array['profiles','classes','enrollments','assignments','submissions','reviews','journal'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
 execute format('grant select on public.%I to authenticated',t);
 end loop;
end $$;
grant select,insert on public.profiles,public.enrollments to service_role;
grant select on public.classes to service_role;
grant insert(name,grade,year),update(archived) on public.classes to authenticated;
grant insert(class_id,student_id) on public.enrollments to authenticated;
grant insert(class_id,title,kind,category,prompt,passage,competency,points,due_at) on public.assignments to authenticated;
grant insert(assignment_id,body,version) on public.submissions to authenticated;
grant insert(submission_id,score,feedback,revise) on public.reviews to authenticated;
grant insert(section,title,body),update(title,body),delete on public.journal to authenticated;

create policy own_or_roster on public.profiles for select to authenticated using (
 id=(select auth.uid()) or (role='student' and created_by=(select auth.uid()) and (select wordside_private.is_teacher())));
create policy see_classes on public.classes for select to authenticated using (
 teacher_id=(select auth.uid()) or exists(select from public.enrollments where class_id=classes.id and student_id=(select auth.uid())));
create policy teach on public.classes for insert to authenticated with check (
 teacher_id=(select auth.uid()) and (select wordside_private.is_teacher()) and not archived);
create policy archive on public.classes for update to authenticated using(teacher_id=(select auth.uid())) with check(teacher_id=(select auth.uid()));
create policy see_members on public.enrollments for select to authenticated using (
 student_id=(select auth.uid()) or wordside_private.owns_class(class_id));
create policy enroll on public.enrollments for insert to authenticated with check (
 wordside_private.owns_class(class_id,true) and exists(select from public.profiles where id=student_id and role='student' and created_by=(select auth.uid())));
create policy see_work on public.assignments for select to authenticated using (exists(select from public.classes where id=class_id));
create policy publish on public.assignments for insert to authenticated with check(wordside_private.owns_class(class_id,true));
create policy read_responses on public.submissions for select to authenticated using (
 student_id=(select auth.uid()) or exists(select from public.assignments where id=assignment_id and wordside_private.owns_class(class_id)));
create policy respond on public.submissions for insert to authenticated with check (
 student_id=(select auth.uid()) and wordside_private.can_submit(assignment_id,version));
create policy read_feedback on public.reviews for select to authenticated using(exists(select from public.submissions where id=submission_id));
create policy evaluate on public.reviews for insert to authenticated with check(wordside_private.can_review(submission_id,score));
create policy personal on public.journal for all to authenticated using(owner_id=(select auth.uid()))
 with check(owner_id=(select auth.uid()) and exists(select from public.profiles where id=(select auth.uid()) and role in ('student','teacher')));

-- Link a new Auth account and optional class in one transaction. Never accept a caller-supplied role.
create function public.register_account(actor uuid,account uuid,display_name text, classroom uuid)
returns void language plpgsql security definer set search_path='' as $$
declare actor_role text;
begin
 select role into actor_role from public.profiles where id=actor for update;
 if classroom is null then
   if actor_role is distinct from 'admin' then raise exception 'Admin required'; end if;
 else
   if actor_role is distinct from 'teacher' or not exists(select from public.classes where id=classroom and teacher_id=actor and not archived for update)
   then raise exception 'Active class required'; end if;
 end if;
 if (select count(*) from public.profiles where created_by=actor and created_at>now()-interval '1 hour')>=60 then raise exception 'Hourly limit'; end if;
 insert into public.profiles(id,name,role,created_by) values(account,display_name,case when classroom is null then 'teacher' else 'student' end,actor);
 if classroom is not null then insert into public.enrollments values(classroom,account); end if;
end $$;
revoke all on function public.register_account(uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.register_account(uuid,uuid,text,uuid) to service_role;
commit;
