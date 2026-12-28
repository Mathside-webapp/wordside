-- Essay-scoped rubrics coexist with legacy full-assessment rubrics.
CREATE OR REPLACE FUNCTION wordside_private.valid_scale()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
 AS $function$
 declare items jsonb; expected integer;
 begin
  foreach items in array array[new.questions,new.rubric] loop
   if items<>'[]' and (items=new.rubric or exists(select from jsonb_array_elements(items) q where q?'points')) then
    if exists(select from jsonb_array_elements(items) q where coalesce(q->>'points','') !~ '^[1-9][0-9]{0,3}$') then
     raise exception 'Point totals must match';
    end if;
    expected:=new.points;
    if items=new.rubric and exists(select from jsonb_array_elements(items) q where q->>'scope'='essay') then
     if new.kind<>'Activity' or exists(select from jsonb_array_elements(items) q where coalesce(q->>'scope','')<>'essay') then
      raise exception 'Essay rubric applies only to essay questions';
     end if;
     select coalesce(sum((q->>'points')::int),0) into expected from jsonb_array_elements(new.questions) q where q->>'type'='Essay';
     if expected<=0 then raise exception 'Add an essay question before assigning an essay rubric'; end if;
    end if;
    if (select sum((q->>'points')::int) from jsonb_array_elements(items) q)<>expected then
     raise exception 'Point totals must match';
    end if;
   end if;
  end loop;
  return new;
 end
 $function$;
