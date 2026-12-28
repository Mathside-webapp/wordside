begin;
create or replace function public.r2_reserve(b text,p text,m text,n integer) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); role_name text; max_bytes integer;
begin
 select role into role_name from public.profiles where id=u;
 if not found or split_part(p,'/',1)<>u::text or p !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}(/[0-9a-f-]{36}\.[a-z0-9]{1,8})?$' then raise exception 'Invalid file owner or path';end if;
 if b='wordside-materials' and wordside_private.is_teacher() and array_length(string_to_array(p,'/'),1)=2 then max_bytes:=100000000;
 elsif b='wordside-portraits' and role_name in ('teacher','student') and array_length(string_to_array(p,'/'),1)=2 then max_bytes:=1572864;
 elsif b='wordside-outputs' and role_name='student' and array_length(string_to_array(p,'/'),1)=3 and exists(select from public.assignments a join public.classes c on c.id=a.class_id join public.enrollments e on e.class_id=c.id where a.id::text=split_part(p,'/',2) and e.student_id=u and not a.archived and not c.archived and coalesce(a.publish_at,now())<=now()) then max_bytes:=15728640;
 else raise exception 'File access denied';end if;
 if n<1 or n>max_bytes or not (m=any(array['image/jpeg','image/png','image/webp']) or (b<>'wordside-portraits' and m=any(array['application/pdf','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])) or (b='wordside-outputs' and m=any(array['application/vnd.openxmlformats-officedocument.presentationml.presentation','audio/mpeg','audio/mp4','audio/webm']))) then raise exception 'Invalid file type or size';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 if (select coalesce(sum(bytes),0) from public.wordside_r2_files where owner_id=u)+n>1073741824 or (select count(*) from public.wordside_r2_files where owner_id=u and created_at>now()-interval '1 hour')>=200 then raise exception 'Upload limit reached';end if;
 insert into public.wordside_r2_files(bucket,path,owner_id,mime,bytes) values(b,p,u,m,n);
end $$;

commit;
