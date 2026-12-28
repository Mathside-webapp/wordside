begin;
create table wordside_private.teacher_recovery_limits(
 key text primary key, attempts integer not null, window_started timestamptz not null, blocked_until timestamptz
);
alter table wordside_private.teacher_recovery_limits enable row level security;
revoke all on wordside_private.teacher_recovery_limits from public,anon,authenticated;
create function public.teacher_recovery_gate(address text) returns jsonb language plpgsql security definer set search_path='' as $$
declare k text; r wordside_private.teacher_recovery_limits; eligible boolean; until_at timestamptz;
begin
 if address is null or length(address) not between 5 and 254 then return jsonb_build_object('allowed',false,'remaining',0,'retry_seconds',18000,'eligible',false);end if;
 k:=encode(extensions.digest(lower(trim(address)),'sha256'),'hex');
 perform pg_advisory_xact_lock(hashtextextended(k,0));
 delete from wordside_private.teacher_recovery_limits where key=k and coalesce(blocked_until,window_started+interval '5 hours')<=now();
 select * into r from wordside_private.teacher_recovery_limits where key=k;
 if found and r.blocked_until>now() then return jsonb_build_object('allowed',false,'remaining',0,'retry_seconds',ceil(extract(epoch from r.blocked_until-now())),'eligible',false);end if;
 insert into wordside_private.teacher_recovery_limits values(k,1,now(),null)
 on conflict(key) do update set attempts=wordside_private.teacher_recovery_limits.attempts+1 returning * into r;
 if r.attempts>=3 then until_at:=now()+interval '5 hours';update wordside_private.teacher_recovery_limits set blocked_until=until_at where key=k;end if;
 select exists(select from auth.users u join public.profiles p on p.id=u.id where p.role='teacher' and lower(u.email)=lower(trim(address)) and u.email_confirmed_at is not null and coalesce(u.encrypted_password,'')<>'' and u.deleted_at is null) into eligible;
 return jsonb_build_object('allowed',true,'remaining',greatest(0,3-r.attempts),'retry_seconds',case when until_at is null then 0 else 18000 end,'eligible',eligible);
end $$;
revoke all on function public.teacher_recovery_gate(text) from public,anon,authenticated;
grant execute on function public.teacher_recovery_gate(text) to service_role;
create table wordside_private.password_change_limits(
 account uuid primary key references auth.users(id) on delete cascade,
 next_allowed timestamptz not null
);
alter table wordside_private.password_change_limits enable row level security;
revoke all on wordside_private.password_change_limits from public,anon,authenticated;
create function public.account_password_change_gate(actor uuid,consume boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare until_at timestamptz;
begin
 if actor is null or not exists(select from public.profiles where id=actor) then return jsonb_build_object('allowed',false,'retry_seconds',86400);end if;
 perform pg_advisory_xact_lock(hashtextextended('password:'||actor::text,0));
 select next_allowed into until_at from wordside_private.password_change_limits where account=actor;
 if until_at>now() then return jsonb_build_object('allowed',false,'retry_seconds',ceil(extract(epoch from until_at-now())));end if;
 if consume then insert into wordside_private.password_change_limits values(actor,now()+interval '24 hours') on conflict(account) do update set next_allowed=excluded.next_allowed;end if;
 return jsonb_build_object('allowed',true,'retry_seconds',0);
end $$;
revoke all on function public.account_password_change_gate(uuid,boolean) from public,anon,authenticated;
grant execute on function public.account_password_change_gate(uuid,boolean) to service_role;
commit;
