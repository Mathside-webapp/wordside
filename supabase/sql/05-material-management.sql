-- Allow a teacher to remove attachment references from an active assignment.
grant update(attachments) on public.assignments to authenticated;
create policy teacher_material_edit on public.assignments for update to authenticated
using (wordside_private.owns_class(class_id,true))
with check (wordside_private.owns_class(class_id,true));
