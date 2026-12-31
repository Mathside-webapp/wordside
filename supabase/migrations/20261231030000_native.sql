begin;
create table wordside_private.mobile_devices (
 token text primary key check(length(token) between 32 and 4096),
 owner uuid not null references auth.users on delete cascade,
 touched timestamptz not null default now(),
 test_at timestamptz not null default '-infinity'
);
create index mobile_owner on wordside_private.mobile_devices(owner);
create table wordside_private.mobile_jobs (
 notice uuid references public.notices on delete cascade,
 token text references wordside_private.mobile_devices on delete cascade,
 due timestamptz not null, attempts int not null default 0,
 primary key(notice,token)
);
create index mobile_due on wordside_private.mobile_jobs(due);
alter table wordside_private.mobile_devices enable row level security;
alter table wordside_private.mobile_jobs enable row level security;
revoke all on wordside_private.mobile_devices,wordside_private.mobile_jobs from public,anon,authenticated;
grant usage on schema wordside_private to service_role;
grant select,insert,update,delete on wordside_private.mobile_devices,wordside_private.mobile_jobs to service_role;

create table wordside_private.mobile_dispatch_secret (
 id boolean primary key default true check(id),
 secret text not null
);
insert into wordside_private.mobile_dispatch_secret(secret) values(replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-',''));
alter table wordside_private.mobile_dispatch_secret enable row level security;
revoke all on wordside_private.mobile_dispatch_secret from public,anon,authenticated;
grant select on wordside_private.mobile_dispatch_secret to service_role;

create function wordside_private.enqueue_mobile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into wordside_private.mobile_jobs(notice,token,due)
 select new.id,d.token,coalesce(new.available,now()) from wordside_private.mobile_devices d
 where d.owner=new.recipient and not exists(select from public.alert_options o where o.recipient=new.recipient and o.category=new.category and not o.push)
 on conflict do nothing;
 return new;
end $$;
revoke execute on function wordside_private.enqueue_mobile() from public,anon,authenticated;
create trigger mobile_queue after insert on public.notices for each row execute function wordside_private.enqueue_mobile();

create function public.mobile_delivery(op text,p jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare t text:=p->>'token'; u uuid:=(p->>'owner')::uuid; batch jsonb;
begin
 if op='dispatch-auth' then
   return to_jsonb(exists(select from wordside_private.mobile_dispatch_secret where secret=p->>'secret' and length(p->>'secret')=64));
 elsif op='test' then
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,1));
   update wordside_private.mobile_devices d set test_at=now() where d.token=t and d.owner=u and not exists(select from wordside_private.mobile_devices x where x.owner=u and x.test_at>now()-interval '1 minute');
   return to_jsonb(found);
 elsif op='register' then
   if not exists(select from public.profiles where id=u) then raise exception 'profile required'; end if;
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(t,0));
   delete from wordside_private.mobile_devices where token=t and owner<>u;
   insert into wordside_private.mobile_devices(token,owner) values(t,u)
    on conflict(token) do update set touched=now();
 elsif op='remove' then
   delete from wordside_private.mobile_devices where token=t and owner=u;
 elsif op='done' then
   delete from wordside_private.mobile_jobs where notice=(p->>'notice')::uuid and token=t and attempts=(p->>'attempts')::int;
 elsif op='take' then
   delete from wordside_private.mobile_jobs j where j.due<=now() and (j.attempts>=5 or not exists(
    select from public.notices n join wordside_private.mobile_devices d on d.owner=n.recipient
    join public.assignments a on a.id=n.work join public.classes c on c.id=a.class_id
    where n.id=j.notice and d.token=j.token and not c.archived and not a.archived
    and n.available>now()-interval '1 day'
    and (c.teacher_id=n.recipient or exists(select from public.enrollments e where e.class_id=c.id and e.student_id=n.recipient))
    and not exists(select from public.alert_options o where o.recipient=n.recipient and o.category=n.category and not o.push)));
   with picked as (
    select j.notice,j.token,n.recipient from wordside_private.mobile_jobs j
    join public.notices n on n.id=j.notice join wordside_private.mobile_devices d on d.token=j.token and d.owner=n.recipient
    where j.due<=now() and n.available<=now() and j.attempts<5
    order by j.due limit 24 for update of j skip locked
   ), leased as (
    update wordside_private.mobile_jobs j set attempts=j.attempts+1,due=now()+interval '2 minutes'*(1<<j.attempts)
    from picked x where j.notice=x.notice and j.token=x.token returning j.notice,j.token,x.recipient as owner,j.attempts
   ) select coalesce(jsonb_agg(leased),'[]') into batch from leased;
   return batch;
 else raise exception 'invalid operation';
 end if;
 return '{}'::jsonb;
end $$;
revoke execute on function public.mobile_delivery(text,jsonb) from public,anon,authenticated;
grant execute on function public.mobile_delivery(text,jsonb) to service_role;
commit;
