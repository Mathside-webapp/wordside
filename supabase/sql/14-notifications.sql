alter table public.assignments add column reminder_hours integer not null default 0 check(reminder_hours in (0,24,48,72));
grant insert(reminder_hours) on public.assignments to authenticated;
create table public.notices(
 id uuid primary key default gen_random_uuid(),
 recipient uuid not null references public.profiles on delete cascade,
 work uuid not null references public.assignments on delete cascade,
 response uuid references public.submissions on delete cascade,
 heading text not null, detail text not null,
 available timestamptz not null default now(), seen boolean not null default false);
create index notices_recent on public.notices(recipient,available desc);
create index notices_assignment on public.notices(work);
create index notices_response on public.notices(response);
alter table public.notices enable row level security;
revoke all on public.notices from public,anon,authenticated;
grant select,update(seen),delete on public.notices to authenticated;
create policy personal_notices on public.notices for all to authenticated
 using(recipient=(select auth.uid()) and available<=now() and available>now()-interval '7 days'
 and exists(select from public.assignments a join public.classes c on c.id=a.class_id where a.id=notices.work and not c.archived))
 with check(recipient=(select auth.uid()));
-- Generic lock screen text. Identifying details stay inside the signed-in inbox.
create function wordside_private.queue_notice() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into wordside_private.outbox(aid,recipient,available,message) values(new.work,new.recipient,new.available,new.heading);
 return new;
end $$;
create trigger queue_notice after insert on public.notices for each row execute function wordside_private.queue_notice();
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
 select a.id,s.id,s.student_id,case when new.revise then 'Revision opened' else 'Feedback available' end,a.title||' · '||new.score||' / '||a.points
 from public.submissions s join public.assignments a on a.id=s.assignment_id where s.id=new.submission_id;
 end if;
 return new;
end $$;
create table wordside_private.reminded(work uuid references public.assignments on delete cascade,recipient uuid references public.profiles on delete cascade,primary key(work,recipient));
create index reminded_recipient on wordside_private.reminded(recipient);
revoke all on wordside_private.reminded from public,anon,authenticated;
create function wordside_private.remind_work() returns void language plpgsql security definer set search_path='' as $$
begin
 delete from public.notices where available<now()-interval '7 days';
 with pending as (
 insert into wordside_private.reminded
 select a.id,e.student_id from public.assignments a join public.classes c on c.id=a.class_id join public.enrollments e on e.class_id=c.id
 where a.reminder_hours>0 and not c.archived and coalesce(a.publish_at,now())<=now() and a.due_at>now()
 and now()>=a.due_at-make_interval(hours=>a.reminder_hours)
 and not exists(select from public.submissions s where s.assignment_id=a.id and s.student_id=e.student_id)
 on conflict do nothing returning *)
 insert into public.notices(work,recipient,heading,detail) select a.id,p.recipient,'Deadline approaching',a.title||' · Due '||to_char(a.due_at at time zone 'Asia/Manila','Mon DD, HH24:MI')||' PHT' from pending p join public.assignments a on a.id=p.work;
end $$;
revoke all on function wordside_private.queue_notice(),wordside_private.remind_work() from public,anon,authenticated;
select cron.schedule('wordside-deadline-notices','*/5 * * * *','select wordside_private.remind_work()');