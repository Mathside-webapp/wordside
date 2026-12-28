begin;
create table wordside_private.portrait_edits (
 owner_id uuid primary key references public.profiles(id) on delete cascade,
 avatar_path text not null,
 source_path text not null,
 crop jsonb not null,
 updated_at timestamptz not null default now(),
 check (avatar_path <> source_path),
 check (split_part(avatar_path,'/',1)=owner_id::text and split_part(source_path,'/',1)=owner_id::text)
);
alter table wordside_private.portrait_edits enable row level security;
revoke all on wordside_private.portrait_edits from public,anon,authenticated;

create function public.get_my_portrait_edit() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); role_name text; active_path text; e wordside_private.portrait_edits;
begin
 select role into role_name from public.profiles where id=u;
 if role_name='teacher' then select portrait into active_path from public.teacher_preferences where owner_id=u;
 elsif role_name='student' then select photo into active_path from public.learner_photos where id=u;
 else raise exception 'Account required';end if;
 select * into e from wordside_private.portrait_edits where owner_id=u and avatar_path=active_path;
 return jsonb_build_object('avatar_path',active_path,'source_path',e.source_path,'crop',e.crop);
end $$;
revoke all on function public.get_my_portrait_edit() from public,anon;
grant execute on function public.get_my_portrait_edit() to authenticated;

create function public.save_my_portrait_edit(p_avatar text,p_source text,p_crop jsonb,p_expected text) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); role_name text; active_path text; x numeric; y numeric; z numeric; turn numeric;
begin
 select role into role_name from public.profiles where id=u for update;
 if role_name is null or role_name not in ('teacher','student') then raise exception 'Account required';end if;
 if role_name='teacher' then select portrait into active_path from public.teacher_preferences where owner_id=u for update;
 else select photo into active_path from public.learner_photos where id=u for update;end if;
 if active_path is distinct from p_expected then raise exception 'Profile picture changed. Reopen the editor.';end if;
 if p_avatar is null or p_source is null or p_avatar=p_source then raise exception 'Invalid image reference';end if;
 if jsonb_typeof(p_crop) is distinct from 'object' or jsonb_typeof(p_crop->'x') is distinct from 'number' or jsonb_typeof(p_crop->'y') is distinct from 'number' or jsonb_typeof(p_crop->'zoom') is distinct from 'number' or jsonb_typeof(p_crop->'turn') is distinct from 'number' then raise exception 'Invalid crop';end if;
 x:=(p_crop->>'x')::numeric;y:=(p_crop->>'y')::numeric;z:=(p_crop->>'zoom')::numeric;turn:=(p_crop->>'turn')::numeric;
 if abs(x)>1000 or abs(y)>1000 or z<1 or z>6 or turn<0 or turn>3 or trunc(turn)<>turn then raise exception 'Invalid crop';end if;
 perform from public.wordside_r2_files where bucket='wordside-portraits' and path=p_avatar and owner_id=u and state='ready' for share;
 if not found then raise exception 'Profile picture not uploaded';end if;
 perform from public.wordside_r2_files where bucket='wordside-portraits' and path=p_source and owner_id=u and state='ready' for share;
 if not found then raise exception 'Crop source not uploaded';end if;
 if role_name='teacher' then insert into public.teacher_preferences(owner_id,portrait) values(u,p_avatar) on conflict(owner_id) do update set portrait=excluded.portrait;
 else insert into public.learner_photos(id,photo) values(u,p_avatar) on conflict(id) do update set photo=excluded.photo;end if;
 insert into wordside_private.portrait_edits(owner_id,avatar_path,source_path,crop) values(u,p_avatar,p_source,p_crop)
 on conflict(owner_id) do update set avatar_path=excluded.avatar_path,source_path=excluded.source_path,crop=excluded.crop,updated_at=now();
end $$;
revoke all on function public.save_my_portrait_edit(text,text,jsonb,text) from public,anon;
grant execute on function public.save_my_portrait_edit(text,text,jsonb,text) to authenticated;

CREATE OR REPLACE FUNCTION wordside_private.r2_referenced(p text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select from public.assignments where attachments @> jsonb_build_array(jsonb_build_object('path',p)))
 or exists(select from public.submissions where outputs @> jsonb_build_array(jsonb_build_object('path',p)))
 or exists(select from public.learner_photos where photo=p)
 or exists(select from public.teacher_preferences where portrait=p)
 or exists(select from wordside_private.portrait_edits e where e.source_path=p and (exists(select from public.learner_photos l where l.id=e.owner_id and l.photo=e.avatar_path) or exists(select from public.teacher_preferences t where t.owner_id=e.owner_id and t.portrait=e.avatar_path)))
$function$
;
commit;