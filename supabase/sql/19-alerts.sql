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
create function public.request_teacher_help(identifier text) returns void language plpgsql security definer set search_path='' as $$
declare target record; address text; attempts int; bucket_key text;
begin
 if length(identifier) not between 1 and 120 then return;end if;
 bucket_key:='help:'||md5(lower(identifier));
 delete from wordside_private.login_limits where expires<now();
 insert into wordside_private.login_limits values(bucket_key,1,now()+interval '30 minutes') on conflict(bucket) do update set hits=wordside_private.login_limits.hits+1 returning hits into attempts;
 if attempts>1 then return;end if;
 address:=case when identifier ~ '^[0-9]{12}$' then public.learner_login_target(identifier) else lower(identifier)||'@student.wordside.invalid' end;
 select p.name,p.created_by into target from public.profiles p join auth.users u on u.id=p.id
 where p.role='student' and p.created_by is not null and u.email like '%@student.wordside.invalid'
 and lower(u.email)=address;
 if found then
 insert into public.account_alerts(recipient,heading,detail) values(target.created_by,'Student password help requested',target.name||' · Verify identity privately before using the class roster password reset. A request alone does not establish identity.');
 end if;
end $$;
revoke all on function public.request_teacher_help(text) from public,anon,authenticated;
grant execute on function public.request_teacher_help(text) to anon,authenticated;
commit;
