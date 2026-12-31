begin;
create table if not exists wordside_private.push_test_limits (
 owner uuid primary key references auth.users(id) on delete cascade,
 last_test_at timestamptz not null
);
alter table wordside_private.push_test_limits enable row level security;
revoke all on wordside_private.push_test_limits from public, anon, authenticated;
CREATE OR REPLACE FUNCTION public.push_control(op text, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare k jsonb;
begin
 if op='keys' then
 update wordside_private.sender set keys=payload where keys is null;
 return (select keys from wordside_private.sender);
 elsif op='register' then
 insert into wordside_private.devices(endpoint,owner,subscription) values(payload->'sub'->>'endpoint',(payload->>'owner')::uuid,payload->'sub') on conflict(endpoint) do update set owner=excluded.owner,subscription=excluded.subscription;
 elsif op='remove' then
 delete from wordside_private.devices where endpoint=payload->>'endpoint' and owner=(payload->>'owner')::uuid;
 elsif op='test' then
 select subscription into k from wordside_private.devices where endpoint=payload->>'endpoint' and owner=(payload->>'owner')::uuid;
 if k is null then return jsonb_build_object('status','missing'); end if;
 insert into wordside_private.push_test_limits(owner,last_test_at) values ((payload->>'owner')::uuid,now())
 on conflict(owner) do update set last_test_at=excluded.last_test_at where wordside_private.push_test_limits.last_test_at<=now()-interval '1 minute';
 if not found then return jsonb_build_object('status','limited'); end if;
 return jsonb_build_object('status','ok','subscription',k,'keys',(select keys from wordside_private.sender));
 elsif op='take' and (select token::text from wordside_private.sender)=payload->>'token' then
 delete from wordside_private.outbox where available<=now() and (attempts>=4 or available<now()-interval '1 day' or not exists(select from wordside_private.devices where owner=recipient));
 with batch as (update wordside_private.outbox set available=now()+interval '3 minutes',attempts=attempts+1 where id in(select id from wordside_private.outbox where available<=now() order by id limit 20 for update skip locked) returning *)
 select jsonb_build_object('keys',(select keys from wordside_private.sender),'jobs',coalesce(jsonb_agg(jsonb_build_object('id',b.id,'owner',recipient,'message',message,'devices',(select jsonb_agg(subscription) from wordside_private.devices where owner=recipient))),'[]')) into k from batch b join public.assignments a on a.id=b.aid join public.classes c on c.id=a.class_id where not c.archived and (recipient=c.teacher_id or exists(select from public.enrollments where class_id=c.id and student_id=recipient));
 return k;
 elsif op='done' then
 delete from wordside_private.outbox where id in(select value::bigint from jsonb_array_elements_text(payload));
 end if;
 return null;
end $function$
;
revoke execute on function public.push_control(text,jsonb) from public,anon,authenticated;
grant execute on function public.push_control(text,jsonb) to service_role;
commit;
