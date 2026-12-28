begin;
create table public.alert_options(
 recipient uuid references public.profiles on delete cascade default auth.uid(),
 category text check(category in ('submission','late','retry','resubmitted','deadline','activity','performance','activity_update','performance_update','feedback','decision','cleared','other')),
 in_app boolean not null default true,push boolean not null default true,
 primary key(recipient,category)
);
alter table public.alert_options enable row level security;
revoke all on public.alert_options from public,anon,authenticated;
grant select,insert,update on public.alert_options to authenticated;
create policy own_alert_options on public.alert_options for all to authenticated using(recipient=(select auth.uid())) with check(recipient=(select auth.uid()));
alter table public.notices add column category text not null default 'other',add column displayed boolean not null default true;
alter table wordside_private.outbox add column category text not null default 'other';
grant select(category,displayed) on public.notices to authenticated;
create function wordside_private.alert_category(h text) returns text language sql immutable set search_path='' as $$
 select case lower(h) when 'new activity' then 'activity' when 'new performance task' then 'performance'
 when 'updated activity' then 'activity_update' when 'updated performance task' then 'performance_update'
 when 'deadline approaching' then 'deadline' when 'revision opened' then 'decision' when 'request declined' then 'decision'
 when 'submission cleared' then 'cleared' when 'feedback available' then 'feedback' when 'work resubmitted' then 'resubmitted'
 when 'resubmission request' then 'retry' when 'new submission' then 'submission' else 'other' end
$$;
update public.notices set category=wordside_private.alert_category(heading);
update wordside_private.outbox set category=wordside_private.alert_category(message);
create function wordside_private.classify_alert() returns trigger language plpgsql security definer set search_path='' as $$
begin
 new.category:=wordside_private.alert_category(new.heading);
 if new.category='submission' and exists(select from public.submissions s join public.assignments a on a.id=s.assignment_id where s.id=new.response and s.created_at>a.due_at) then new.category:='late';end if;
 new.displayed:=coalesce((select in_app from public.alert_options where recipient=new.recipient and category=new.category),true);
 return new;
end $$;
create trigger classify_alert before insert on public.notices for each row execute function wordside_private.classify_alert();
create policy displayed_alerts on public.notices as restrictive for select to authenticated using(displayed);
create or replace function wordside_private.queue_notice() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.alert_options where recipient=new.recipient and category=new.category and not push) then
 insert into wordside_private.outbox(aid,recipient,available,message,category) values(new.work,new.recipient,new.available,new.heading,new.category);
 end if;return new;
end $$;
create function wordside_private.suppress_queued_alert() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not new.push then delete from wordside_private.outbox where recipient=new.recipient and category=new.category;end if;
 if not new.in_app then update public.notices set displayed=false where recipient=new.recipient and category=new.category and available>now();end if;
 return new;
end $$;
create trigger suppress_queued_alert after insert or update on public.alert_options for each row execute function wordside_private.suppress_queued_alert();
revoke all on function wordside_private.alert_category(text),wordside_private.classify_alert(),wordside_private.suppress_queued_alert() from public,anon,authenticated;
commit;
