-- Run once after the classroom schema. Existing work remains available.
alter table public.classes add column theme text not null default 'Library'
  check (theme in ('Library','Window','Journal','Lavender','Quill','Stories'));
grant insert(theme), update(theme,name,grade,year) on public.classes to authenticated;

alter table public.assignments
  add column publish_at timestamptz check (publish_at < due_at),
  add column questions jsonb not null default '[]'
    check (jsonb_typeof(questions)='array' and jsonb_array_length(questions)<=50 and length(questions::text)<=100000),
  add column attachments jsonb not null default '[]'
    check (jsonb_typeof(attachments)='array' and jsonb_array_length(attachments)<=3 and length(attachments::text)<=4000);
grant insert(publish_at,questions,attachments) on public.assignments to authenticated;
alter table public.submissions add column answers jsonb not null default '[]'
  check (jsonb_typeof(answers)='array' and length(answers::text)<=75000);
grant insert(answers) on public.submissions to authenticated;

-- Keep membership policies in force. Only the owner can preview scheduled work.
create policy assignment_release on public.assignments as restrictive for select to authenticated
using (publish_at is null or publish_at <= now() or wordside_private.owns_class(class_id));
create policy submission_release on public.submissions as restrictive for insert to authenticated
with check (exists(select from public.assignments a where a.id=assignment_id and
  jsonb_array_length(a.questions)=jsonb_array_length(answers)));

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('wordside-materials','wordside-materials',false,10485760,
array['image/jpeg','image/png','image/webp','application/pdf','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
create policy material_upload on storage.objects for insert to authenticated
with check (bucket_id='wordside-materials' and (select wordside_private.is_teacher())
and split_part(name,'/',1)=(select auth.uid())::text);
create policy material_read on storage.objects for select to authenticated
using (bucket_id='wordside-materials' and
 (split_part(name,'/',1)=(select auth.uid())::text or exists(
  select from public.assignments a join public.classes c on c.id=a.class_id
  where c.teacher_id::text=split_part(objects.name,'/',1)
  and a.attachments @> jsonb_build_array(jsonb_build_object('path',objects.name)))));
create policy material_cleanup on storage.objects for delete to authenticated
using (bucket_id='wordside-materials' and split_part(name,'/',1)=(select auth.uid())::text
 and not exists(select from public.assignments a where a.attachments @> jsonb_build_array(jsonb_build_object('path',objects.name))));
