-- Wordside only. Apply after 01-wordside.sql and verified teacher registration.
-- This transaction installs management functions; it does not delete any rows.
begin;

-- Cascades are limited to records that cannot exist without their classroom,
-- assignment, submission, or student profile. Teacher-owned classes and the
-- Auth/profile relationship remain RESTRICT/NO ACTION.
alter table public.enrollments
  drop constraint enrollments_class_id_fkey,
  add constraint enrollments_class_id_fkey foreign key (class_id) references public.classes(id) on delete cascade,
  drop constraint enrollments_student_id_fkey,
  add constraint enrollments_student_id_fkey foreign key (student_id) references public.profiles(id) on delete cascade;
alter table public.assignments
  drop constraint assignments_class_id_fkey,
  add constraint assignments_class_id_fkey foreign key (class_id) references public.classes(id) on delete cascade;
alter table public.submissions
  drop constraint submissions_assignment_id_fkey,
  add constraint submissions_assignment_id_fkey foreign key (assignment_id) references public.assignments(id) on delete cascade,
  drop constraint submissions_student_id_fkey,
  add constraint submissions_student_id_fkey foreign key (student_id) references public.profiles(id) on delete cascade;
alter table public.reviews
  drop constraint reviews_submission_id_fkey,
  add constraint reviews_submission_id_fkey foreign key (submission_id) references public.submissions(id) on delete cascade;
alter table public.journal
  drop constraint journal_owner_id_fkey,
  add constraint journal_owner_id_fkey foreign key (owner_id) references public.profiles(id) on delete cascade;

-- Keep a durable, inaccessible queue for Auth deletion. Profile and associated
-- classroom data are deleted atomically, so even an old JWT loses classroom
-- access immediately. The Auth admin API runs after the transaction and can
-- safely retry if the network or Auth service fails.
create table if not exists wordside_private.pending_student_auth_deletions (
  student_id uuid primary key,
  teacher_id uuid not null,
  origin_class_id uuid,
  queued_at timestamptz not null default now()
);
alter table wordside_private.pending_student_auth_deletions enable row level security;
revoke all on wordside_private.pending_student_auth_deletions from public, anon, authenticated, service_role;
create index if not exists pending_student_auth_deletions_teacher_idx
  on wordside_private.pending_student_auth_deletions(teacher_id, origin_class_id, queued_at);

-- Internal helper. Only an actual student created by the acting teacher can be
-- queued; students with any other teacher's records are never permanently deleted.
-- In class-deletion mode preserve accounts with any remaining enrollment OR work.
create or replace function wordside_private.queue_student_auth_deletion(
  p_actor uuid, p_student uuid, p_origin_class uuid
) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from public.profiles
    where id=p_student and role='student' and created_by=p_actor
    for update;
  if not found then
    if p_origin_class is not null then return false; end if;
    raise exception 'Student not found or not owned' using errcode='42501';
  end if;
  if p_origin_class is not null and (
    exists(select 1 from public.enrollments where student_id=p_student)
    or exists(select 1 from public.submissions where student_id=p_student)
  ) then return false; end if;
  if exists(
    select 1 from public.enrollments e join public.classes c on c.id=e.class_id
    where e.student_id=p_student and c.teacher_id<>p_actor
  ) or exists(
    select 1 from public.submissions s join public.assignments a on a.id=s.assignment_id
    join public.classes c on c.id=a.class_id
    where s.student_id=p_student and c.teacher_id<>p_actor
  ) then
    if p_origin_class is not null then return false; end if;
    raise exception 'Student has records belonging to another teacher' using errcode='42501';
  end if;

  insert into wordside_private.pending_student_auth_deletions(student_id,teacher_id,origin_class_id)
    values(p_student,p_actor,p_origin_class);
  delete from public.profiles where id=p_student and role='student' and created_by=p_actor;
  if not found then raise exception 'Student not found or not owned' using errcode='42501'; end if;
  return true;
end $$;
revoke all on function wordside_private.queue_student_auth_deletion(uuid,uuid,uuid)
  from public, anon, authenticated, service_role;

-- Entry point is callable only through the verified Edge handler's service-role
-- client. p_actor is obtained from auth.getUser(token), never from request JSON.
-- The actor's actual profile and every record's ownership are rechecked here.
create or replace function wordside_private.manage_classroom(
  p_actor uuid, p_operation text, p_target uuid, p_classroom uuid, p_delete_accounts boolean
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  members uuid[] := '{}'::uuid[];
  member_id uuid;
  preserved int := 0;
  pending_ids jsonb := '[]'::jsonb;
  pending_count int := 0;
  result jsonb := '{}'::jsonb;
begin
  perform 1 from public.profiles where id=p_actor and role='teacher' for update;
  if not found then raise exception 'Teacher account required' using errcode='42501'; end if;

  if p_operation in ('delete-assignment','delete-activity','delete-performance-task') then
    -- Lock the class before altering its assignments; class deletion uses the same lock.
    perform 1 from public.classes c join public.assignments a on a.class_id=c.id
      where a.id=p_target and c.teacher_id=p_actor for update of c;
    if not found then raise exception 'Assignment not found or not owned' using errcode='42501'; end if;
    delete from public.assignments a using public.classes c
      where a.id=p_target and c.id=a.class_id and c.teacher_id=p_actor
      and (p_operation='delete-assignment'
        or (p_operation='delete-activity' and a.kind='Activity')
        or (p_operation='delete-performance-task' and a.kind='Performance task'));
    if not found then raise exception 'Assignment not found or wrong type' using errcode='42501'; end if;
    return jsonb_build_object('assignment_deleted',true);

  elsif p_operation='delete-class' then
    perform 1 from public.classes where id=p_target and teacher_id=p_actor for update;
    if found then
      select coalesce(array_agg(e.student_id order by e.student_id),'{}'::uuid[])
        into members from public.enrollments e where e.class_id=p_target;
      delete from public.classes where id=p_target and teacher_id=p_actor;
      if p_delete_accounts is true then
        foreach member_id in array members loop
          if not wordside_private.queue_student_auth_deletion(p_actor,member_id,p_target)
            then preserved:=preserved+1; end if;
        end loop;
      else
        preserved:=cardinality(members);
      end if;
    elsif not exists(select 1 from wordside_private.pending_student_auth_deletions q
                     where q.teacher_id=p_actor and q.origin_class_id=p_target) then
      raise exception 'Class not found or not owned' using errcode='42501';
    end if;
    result:=jsonb_build_object('class_deleted',true,'preserved_students',preserved);

  elsif p_operation='remove-student' then
    perform 1 from public.classes where id=p_classroom and teacher_id=p_actor for update;
    if not found then raise exception 'Class not found or not owned' using errcode='42501'; end if;
    delete from public.enrollments where class_id=p_classroom and student_id=p_target;
    if not found then raise exception 'Student not enrolled' using errcode='42501'; end if;
    return jsonb_build_object('removed_from_class',true,'account_retained',true,'work_retained',true);

  elsif p_operation='delete-student' then
    -- A repeated request after an Auth outage resumes only the same
    -- teacher's already-authorized queued deletion.
    if not exists(select 1 from wordside_private.pending_student_auth_deletions q
        where q.teacher_id=p_actor and q.student_id=p_target) then
      if p_classroom is not null and not exists(
        select 1 from public.enrollments e join public.classes c on c.id=e.class_id
        where e.class_id=p_classroom and e.student_id=p_target and c.teacher_id=p_actor
      ) then raise exception 'Student not enrolled in your class' using errcode='42501'; end if;
      perform wordside_private.queue_student_auth_deletion(p_actor,p_target,null);
    end if;
    result:=jsonb_build_object('student_profile_deleted',true);

  elsif p_operation='reset-student-password' then
    perform 1 from public.profiles where id=p_target and role='student' and created_by=p_actor for update;
    if not found or not exists(
      select 1 from auth.users u where u.id=p_target and lower(u.email) like '%@student.wordside.invalid'
    ) then raise exception 'Student not found or not owned' using errcode='42501'; end if;
    if p_classroom is not null and not exists(
      select 1 from public.enrollments e join public.classes c on c.id=e.class_id
      where e.class_id=p_classroom and e.student_id=p_target and c.teacher_id=p_actor
    ) then raise exception 'Student not enrolled in your class' using errcode='42501'; end if;
    return jsonb_build_object('authorized_student',p_target);

  elsif p_operation='retry-student-deletions' then
    result:=jsonb_build_object('retry',true);
  else
    raise exception 'Unsupported operation' using errcode='22023';
  end if;

  -- Only the actor's queue is returned, scoped to the target except for an
  -- explicit retry operation. At most ten Auth calls per Edge request.
  select count(*)::int into pending_count from wordside_private.pending_student_auth_deletions q
   where q.teacher_id=p_actor and (
     p_operation='retry-student-deletions'
     or (p_operation='delete-class' and q.origin_class_id=p_target)
     or (p_operation='delete-student' and q.student_id=p_target));
  select coalesce(jsonb_agg(q.student_id),'[]'::jsonb) into pending_ids from (
    select student_id from wordside_private.pending_student_auth_deletions q
     where q.teacher_id=p_actor and (
       p_operation='retry-student-deletions'
       or (p_operation='delete-class' and q.origin_class_id=p_target)
       or (p_operation='delete-student' and q.student_id=p_target))
     order by queued_at,student_id limit 10
  ) q;
  return result||jsonb_build_object('pending_auth_ids',pending_ids,'pending_auth_count',pending_count);
end $$;
revoke all on function wordside_private.manage_classroom(uuid,text,uuid,uuid,boolean)
  from public, anon, authenticated, service_role;

create or replace function wordside_private.acknowledge_student_auth_deletion(p_actor uuid,p_student uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
  if not exists(select 1 from public.profiles where id=p_actor and role='teacher') then
    raise exception 'Teacher account required' using errcode='42501';
  end if;
  if exists(select 1 from auth.users where id=p_student) then return false; end if;
  delete from wordside_private.pending_student_auth_deletions
    where teacher_id=p_actor and student_id=p_student;
  return found;
end $$;
revoke all on function wordside_private.acknowledge_student_auth_deletion(uuid,uuid)
  from public, anon, authenticated, service_role;

-- Service-only public RPC wrappers, deliberately SECURITY INVOKER.
grant usage on schema wordside_private to service_role;
grant execute on function wordside_private.manage_classroom(uuid,text,uuid,uuid,boolean) to service_role;
grant execute on function wordside_private.acknowledge_student_auth_deletion(uuid,uuid) to service_role;
create or replace function public.wordside_manage_classroom(
  p_actor uuid,p_operation text,p_target uuid,p_classroom uuid,p_delete_accounts boolean
) returns jsonb language sql security invoker set search_path=''
as $$ select wordside_private.manage_classroom(p_actor,p_operation,p_target,p_classroom,p_delete_accounts) $$;
create or replace function public.wordside_ack_student_deletion(p_actor uuid,p_student uuid)
returns boolean language sql security invoker set search_path=''
as $$ select wordside_private.acknowledge_student_auth_deletion(p_actor,p_student) $$;
revoke all on function public.wordside_manage_classroom(uuid,text,uuid,uuid,boolean) from public,anon,authenticated;
revoke all on function public.wordside_ack_student_deletion(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wordside_manage_classroom(uuid,text,uuid,uuid,boolean) to service_role;
grant execute on function public.wordside_ack_student_deletion(uuid,uuid) to service_role;

-- No API-facing table grants were widened and existing RLS policies are unchanged.
commit;
