-- Private R2 registry; no binary content stored in PostgreSQL.
begin;
create table public.wordside_r2_files(
 bucket text not null check(bucket in ('wordside-materials','wordside-outputs','wordside-portraits')),
 path text primary key, owner_id uuid not null, mime text not null, bytes integer not null check(bytes>0),
 state text not null default 'reserved' check(state in ('reserved','ready','deleting')),
 created_at timestamptz not null default now()
);
alter table public.wordside_r2_files enable row level security;
revoke all on public.wordside_r2_files from public,anon,authenticated;
grant select on public.wordside_r2_files to authenticated;
create index on public.wordside_r2_files(owner_id);
create policy r2_read on public.wordside_r2_files for select to authenticated using(state='ready' and (
 owner_id=auth.uid() or
 (bucket='wordside-materials' and exists(select from public.assignments a join public.classes c on c.id=a.class_id where c.teacher_id=owner_id and a.attachments @> jsonb_build_array(jsonb_build_object('path',path)))) or
 (bucket='wordside-outputs' and exists(select from public.submissions s where s.outputs @> jsonb_build_array(jsonb_build_object('path',path)))) or
 (bucket='wordside-portraits' and exists(select from public.learner_photos p where p.photo=path))
));
create table wordside_private.r2_secret(token text not null);
revoke all on wordside_private.r2_secret from public,anon,authenticated;
insert into wordside_private.r2_secret values(encode(extensions.gen_random_bytes(32),'hex'));
create function wordside_private.r2_authorized(t text) returns boolean language sql security definer stable set search_path='' as $$
 select exists(select from wordside_private.r2_secret where token=t)
$$;
create function wordside_private.r2_referenced(p text) returns boolean language sql security definer stable set search_path='' as $$
 select exists(select from public.assignments where attachments @> jsonb_build_array(jsonb_build_object('path',p)))
 or exists(select from public.submissions where outputs @> jsonb_build_array(jsonb_build_object('path',p)))
 or exists(select from public.learner_photos where photo=p)
 or exists(select from public.teacher_preferences where portrait=p)
$$;
create function public.r2_reserve(b text,p text,m text,n integer) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); role_name text; max_bytes integer;
begin
 select role into role_name from public.profiles where id=u;
 if not found or split_part(p,'/',1)<>u::text or p !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}(/[0-9a-f-]{36}\.[a-z0-9]{1,8})?$' then raise exception 'Invalid file owner or path';end if;
 if b='wordside-materials' and wordside_private.is_teacher() and array_length(string_to_array(p,'/'),1)=2 then max_bytes:=10485760;
 elsif b='wordside-portraits' and role_name in ('teacher','student') and array_length(string_to_array(p,'/'),1)=2 then max_bytes:=1572864;
 elsif b='wordside-outputs' and role_name='student' and array_length(string_to_array(p,'/'),1)=3 and exists(select from public.assignments a join public.classes c on c.id=a.class_id join public.enrollments e on e.class_id=c.id where a.id::text=split_part(p,'/',2) and e.student_id=u and not a.archived and not c.archived and coalesce(a.publish_at,now())<=now()) then max_bytes:=15728640;
 else raise exception 'File access denied';end if;
 if n<1 or n>max_bytes or not (m=any(array['image/jpeg','image/png','image/webp']) or (b<>'wordside-portraits' and m=any(array['application/pdf','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])) or (b='wordside-outputs' and m=any(array['application/vnd.openxmlformats-officedocument.presentationml.presentation','audio/mpeg','audio/mp4','audio/webm']))) then raise exception 'Invalid file type or size';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 if (select coalesce(sum(bytes),0) from public.wordside_r2_files where owner_id=u)+n>1073741824 or (select count(*) from public.wordside_r2_files where owner_id=u and created_at>now()-interval '1 hour')>=200 then raise exception 'Upload limit reached';end if;
 insert into public.wordside_r2_files(bucket,path,owner_id,mime,bytes) values(b,p,u,m,n);
end $$;
create function public.r2_confirm(t text,b text,p text,u uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not wordside_private.r2_authorized(t) then raise exception 'Denied';end if;
 update public.wordside_r2_files set state='ready' where bucket=b and path=p and owner_id=u and state='reserved';
 if not found then raise exception 'Upload reservation unavailable';end if;
end $$;
create function public.r2_retire(b text,p text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform from public.wordside_r2_files f where f.bucket=b and f.path=p and (f.owner_id=auth.uid() or (b='wordside-outputs' and wordside_private.disposable(p))) for update;
 if not found then return false;end if;
 if wordside_private.r2_referenced(p) then return false;end if;
 update public.wordside_r2_files set state='deleting' where path=p;
 return true;
end $$;
create function public.r2_gc_claim(t text) returns table(bucket text,path text) language plpgsql security definer set search_path='' as $$
declare candidate record;
begin
 if not wordside_private.r2_authorized(t) then raise exception 'Denied';end if;
 for candidate in select f.path,f.bucket from public.wordside_r2_files f where (f.state='deleting' or f.created_at<now()-interval '1 hour') and not wordside_private.r2_referenced(f.path) order by f.created_at limit 50 for update skip locked loop
  if not wordside_private.r2_referenced(candidate.path) then
   update public.wordside_r2_files f set state='deleting' where f.path=candidate.path;
   bucket:=candidate.bucket;path:=candidate.path;return next;
  end if;
 end loop;
end $$;
create function public.r2_gc_done(t text,p text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not wordside_private.r2_authorized(t) then raise exception 'Denied';end if;
 delete from public.wordside_r2_files where path=p and state='deleting';
end $$;
revoke all on function wordside_private.r2_authorized(text),wordside_private.r2_referenced(text),public.r2_reserve(text,text,text,integer),public.r2_retire(text,text),public.r2_confirm(text,text,text,uuid),public.r2_gc_claim(text),public.r2_gc_done(text,text) from public,anon,authenticated;
grant execute on function public.r2_reserve(text,text,text,integer),public.r2_retire(text,text) to authenticated;
grant execute on function public.r2_confirm(text,text,text,uuid),public.r2_gc_claim(text),public.r2_gc_done(text,text) to anon;
-- Prevent references to unconfirmed, foreign or retired objects.
create function wordside_private.r2_guard_material() returns trigger language plpgsql security definer set search_path='' as $$
declare f jsonb; u uuid;
begin
 if tg_op='UPDATE' and new.attachments=old.attachments then return new;end if;
 select teacher_id into u from public.classes where id=new.class_id;
 for f in select value from jsonb_array_elements(new.attachments) loop
  perform from public.wordside_r2_files where bucket='wordside-materials' and path=f->>'path' and owner_id=u and state='ready' for share;
  if not found then raise exception 'Invalid attachment';end if;
 end loop;
 return new;
end $$;
create trigger r2_guard_material before insert or update of attachments on public.assignments for each row execute function wordside_private.r2_guard_material();
alter table public.teacher_preferences drop constraint teacher_preferences_portrait_check;
alter table public.teacher_preferences add constraint teacher_preferences_portrait_check check(portrait is null or (portrait ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}$' and split_part(portrait,'/',1)=owner_id::text));
alter table public.learner_photos drop constraint learner_photos_photo_check;
alter table public.learner_photos add constraint learner_photos_photo_check check(photo ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}$' and split_part(photo,'/',1)=id::text);
create function wordside_private.r2_guard_portrait() returns trigger language plpgsql security definer set search_path='' as $$
declare p text; u uuid;
begin
 if tg_table_name='teacher_preferences' then p:=new.portrait;u:=new.owner_id;else p:=new.photo;u:=new.id;end if;
 if p is null then return new;end if;
 perform from public.wordside_r2_files where bucket='wordside-portraits' and path=p and owner_id=u and state='ready' for share;
 if not found then raise exception 'Invalid profile picture';end if;
 return new;
end $$;
create trigger r2_teacher_portrait before insert or update of portrait on public.teacher_preferences for each row execute function wordside_private.r2_guard_portrait();
create trigger r2_learner_portrait before insert or update of photo on public.learner_photos for each row execute function wordside_private.r2_guard_portrait();
revoke all on function wordside_private.r2_guard_material(),wordside_private.r2_guard_portrait() from public,anon,authenticated;
create or replace function wordside_private.accept_output() returns trigger language plpgsql security definer set search_path='' as $$
declare a public.assignments; f jsonb;
begin
 if pg_trigger_depth()>1 then return new;end if;
 select * into a from public.assignments where id=new.assignment_id for update;
 if not found or new.student_id<>auth.uid() or not wordside_private.can_submit(a.id,new.version) then raise exception 'Unavailable attempt';end if;
 if jsonb_typeof(new.outputs)<>'array' or jsonb_array_length(new.outputs)>10 or (a.require_output and new.outputs='[]') then raise exception 'Check output files';end if;
 for f in select value from jsonb_array_elements(new.outputs) loop
  if coalesce(length(f->>'name'),0) not between 1 and 200 or not exists(select from public.wordside_r2_files o where o.bucket='wordside-outputs' and o.state='ready' and o.path=f->>'path' and split_part(o.path,'/',1)=auth.uid()::text and split_part(o.path,'/',2)=a.id::text for share) then raise exception 'Invalid output';end if;
 end loop;
 if a.student_formed and not exists(select from wordside_private.teams where aid=a.id and learner=auth.uid()) then
  perform public.form_team(a.id,new.peers);
 elsif cardinality(new.peers)>0 then raise exception 'Recheck your team';end if;
 new.peers=null;new.sender=new.student_id;
 return new;
end $$;
-- Stop uploads through legacy authenticated Supabase Storage APIs.
create policy wordside_no_legacy_upload on storage.objects as restrictive for insert to authenticated with check(bucket_id not in ('wordside-materials','wordside-outputs','wordside-portraits'));
create policy wordside_no_legacy_update on storage.objects as restrictive for update to authenticated using(bucket_id not in ('wordside-materials','wordside-outputs','wordside-portraits')) with check(bucket_id not in ('wordside-materials','wordside-outputs','wordside-portraits'));
select cron.schedule('wordside-r2-cleanup','*/5 * * * *',$job$
 select net.http_post(url:='https://wordside.pages.dev/api/files',headers:='{"Content-Type":"application/json"}'::jsonb,body:=jsonb_build_object('token',(select token from wordside_private.r2_secret)));
$job$);
commit;
