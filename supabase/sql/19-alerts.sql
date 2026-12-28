begin;
create table public.alert_options(
 recipient uuid references public.profiles on delete cascade default auth.uid(),
 category text check(category in ('submission','late','retry','resubmitted','reply','deadline','team','class','system','activity','performance','missed','grade','feedback','decision','cancel','other')),
 in_app boolean not null default true, push boolean not null default true,
 primary key(recipient,category));
alter table public.alert_options enable row level security;
revoke all on public.alert_options from public,anon,authenticated;
grant select,insert,update on public.alert_options to authenticated;
create policy own_options on public.alert_options for all to authenticated using(recipient=auth.uid()) with check(recipient=auth.uid());
alter table public.notices add column category text not null default 'other',add column displayed boolean not null default true;
grant select(category,displayed) on public.notices to authenticated;
create function wordside_private.classify_alert() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.category='other' then
 new.category:=case lower(new.heading)
 when 'new activity' then 'activity' when 'new performance task' then 'performance'
 when 'deadline approaching' then 'deadline' when 'revision opened' then 'decision'
 when 'feedback available' then 'feedback' when 'work resubmitted' then 'resubmitted'
 when 'resubmission request' then 'retry'
 when 'new submission' then case when exists(select from public.submissions s join public.assignments a on a.id=s.assignment_id where s.id=new.response and s.created_at>a.due_at) then 'late' else 'submission' end
 else 'other' end;
 end if;
 new.displayed:=coalesce((select in_app from public.alert_options where recipient=new.recipient and category=new.category),true);
 return new;
end $$;
create trigger classify_alert before insert on public.notices for each row execute function wordside_private.classify_alert();
create policy displayed_alerts on public.notices as restrictive for select to authenticated using(displayed);
create or replace function wordside_private.queue_notice() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.alert_options where recipient=new.recipient and category=new.category and not push) then
 insert into wordside_private.outbox(aid,recipient,available,message) values(new.work,new.recipient,new.available,new.heading);
 end if;return new;
end $$;
revoke all on function wordside_private.classify_alert() from public,anon,authenticated;
commit;
begin;
create table public.account_alerts(
 id uuid primary key default gen_random_uuid(),recipient uuid not null references public.profiles on delete cascade,
 heading text not null, detail text not null,available timestamptz not null default now(),seen boolean not null default false);
alter table public.account_alerts enable row level security;
revoke all on public.account_alerts from public,anon,authenticated;
grant select,update(seen) on public.account_alerts to authenticated;
create policy own_security on public.account_alerts for all to authenticated using(recipient=auth.uid()) with check(recipient=auth.uid());
create function wordside_private.password_alert() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.encrypted_password is distinct from old.encrypted_password and exists(select from public.profiles where id=new.id) then
 insert into public.account_alerts(recipient,heading,detail) values(new.id,'Password updated','If you did not authorize this change, contact your school immediately.');
 end if;return new;
end $$;
revoke all on function wordside_private.password_alert() from public,anon,authenticated;
create trigger wordside_password_alert after update of encrypted_password on auth.users for each row execute function wordside_private.password_alert();
-- Only the server may resolve a recovery address. No raw addresses in rate-limit records.
create function public.teacher_recovery_allowed(address text) returns boolean language plpgsql security definer set search_path='' as $$
declare attempts int;
begin
 if address is null or length(address) not between 5 and 254 then return false; end if;
 delete from wordside_private.login_limits where expires<now() and bucket like 'recovery:%';
 insert into wordside_private.login_limits values('recovery:'||md5(lower(trim(address))),1,now()+interval '30 minutes')
 on conflict(bucket) do update set hits=wordside_private.login_limits.hits+1 returning hits into attempts;
 return attempts<=3 and exists(select from auth.users u join public.profiles p on p.id=u.id where p.role='teacher' and lower(u.email)=lower(trim(address)) and u.email_confirmed_at is not null and coalesce(u.encrypted_password,'')<>'' and u.deleted_at is null);
end $$;
revoke all on function public.teacher_recovery_allowed(text) from public,anon,authenticated;
grant execute on function public.teacher_recovery_allowed(text) to service_role;
commit;
