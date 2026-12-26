-- The existing assignment UPDATE policy checks active classroom ownership.
grant update(competency) on public.assignments to authenticated;

create function public.record_groups() returns table(learner uuid, roster_group int)
language sql stable security definer set search_path='' as $$
 select d.student, case d.gender when 'Male' then 0 when 'Female' then 1 else 2 end
 from wordside_private.learner_details d
 where d.owner_id=auth.uid() and wordside_private.is_teacher()
 and exists (select from public.enrollments e join public.classes c on c.id=e.class_id
 where e.student_id=d.student and c.teacher_id=auth.uid())
$$;
revoke all on function public.record_groups() from public,anon;
grant execute on function public.record_groups() to authenticated;

-- Keep text links consistent when a teacher renames a unique competency.
create function wordside_private.rename_skill() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.section='Competencies' and old.title is distinct from new.title
 and not exists(select from public.journal j where j.owner_id=old.owner_id and j.section=old.section and j.title=old.title and j.id<>old.id) then
 update public.assignments a set competency=new.title from public.classes c
 where c.id=a.class_id and c.teacher_id=old.owner_id and a.competency=old.title;
 end if;
 return new;
end $$;
revoke all on function wordside_private.rename_skill() from public,anon,authenticated;
create trigger rename_skill after update of title on public.journal for each row execute function wordside_private.rename_skill();
