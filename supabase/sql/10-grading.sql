alter table public.classes add column split_exams boolean not null default false;
grant update(split_exams) on public.classes to authenticated;
