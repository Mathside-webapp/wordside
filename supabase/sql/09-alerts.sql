create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create table wordside_private.sender(id boolean primary key default true check(id), token uuid default gen_random_uuid(), keys jsonb);
insert into wordside_private.sender default values;
create table wordside_private.devices(endpoint text primary key,owner uuid not null references public.profiles on delete cascade,subscription jsonb not null);
create index device_owner on wordside_private.devices(owner);
create table wordside_private.outbox(id bigint generated always as identity primary key,aid uuid references public.assignments on delete cascade,recipient uuid references public.profiles on delete cascade,available timestamptz default now(),message text, attempts int default 0);
create index pending_push on wordside_private.outbox(available);
create index pending_task on wordside_private.outbox(aid);
create index pending_recipient on wordside_private.outbox(recipient);
revoke all on wordside_private.sender,wordside_private.devices,wordside_private.outbox from public,anon,authenticated;
create function wordside_private.notify_work() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='assignments' then
 insert into wordside_private.outbox(aid,recipient,available,message) select new.id,e.student_id,coalesce(new.publish_at,now()),'New '||lower(new.kind)||' available' from public.enrollments e where e.class_id=new.class_id;
 elsif tg_table_name='submissions' then
 if (tg_op='UPDATE' and new.requested) or (tg_op='INSERT' and pg_trigger_depth()=1) then
 insert into wordside_private.outbox(aid,recipient,message) select a.id,c.teacher_id,case when new.requested then 'A learner requested another attempt' else 'New submission ready for review' end from public.assignments a join public.classes c on c.id=a.class_id where a.id=new.assignment_id;
 end if;
 else
 insert into wordside_private.outbox(aid,recipient,message) select s.assignment_id,s.student_id,case when new.revise then 'Revision opened by your teacher' else 'Feedback and score available' end from public.submissions s where s.id=new.submission_id;
 end if;
 return new;
end $$;
create trigger alert_class after insert on public.assignments for each row execute function wordside_private.notify_work();
create trigger alert_teacher after insert or update of requested on public.submissions for each row execute function wordside_private.notify_work();
create trigger alert_learner after insert or update on public.reviews for each row execute function wordside_private.notify_work();
create function public.push_control(op text, payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare k jsonb;
begin
 if op='keys' then
 update wordside_private.sender set keys=payload where keys is null;
 return (select keys from wordside_private.sender);
 elsif op='register' then
 insert into wordside_private.devices values(payload->'sub'->>'endpoint',(payload->>'owner')::uuid,payload->'sub') on conflict(endpoint) do update set owner=excluded.owner,subscription=excluded.subscription;
 elsif op='remove' then
 delete from wordside_private.devices where endpoint=payload->>'endpoint' and owner=(payload->>'owner')::uuid;
 elsif op='take' and (select token::text from wordside_private.sender)=payload->>'token' then
 delete from wordside_private.outbox where available<=now() and (attempts>=4 or available<now()-interval '1 day' or not exists(select from wordside_private.devices where owner=recipient));
 with batch as (update wordside_private.outbox set available=now()+interval '3 minutes',attempts=attempts+1 where id in(select id from wordside_private.outbox where available<=now() order by id limit 20 for update skip locked) returning *)
 select jsonb_build_object('keys',(select keys from wordside_private.sender),'jobs',coalesce(jsonb_agg(jsonb_build_object('id',b.id,'owner',recipient,'message',message,'devices',(select jsonb_agg(subscription) from wordside_private.devices where owner=recipient))),'[]')) into k from batch b join public.assignments a on a.id=b.aid join public.classes c on c.id=a.class_id where not c.archived and (recipient=c.teacher_id or exists(select from public.enrollments where class_id=c.id and student_id=recipient));
 return k;
 elsif op='done' then
 delete from wordside_private.outbox where id in(select value::bigint from jsonb_array_elements_text(payload));
 end if;
 return null;
end $$;
revoke all on function public.push_control from public,anon,authenticated;
grant execute on function public.push_control to service_role;
create function wordside_private.flush_alerts() returns void language plpgsql security definer set search_path='' as $$
begin
 if exists(select from wordside_private.outbox where available<=now()) then
 perform net.http_post(url:='https://uwcohsuqlrekzdqeydcw.supabase.co/functions/v1/wordside-push',body:=jsonb_build_object('token',(select token from wordside_private.sender)),timeout_milliseconds:=30000);
 end if;
end $$;
revoke all on function wordside_private.flush_alerts(),wordside_private.notify_work() from public,anon,authenticated;
select cron.schedule('wordside-alerts','* * * * *','select wordside_private.flush_alerts()');
