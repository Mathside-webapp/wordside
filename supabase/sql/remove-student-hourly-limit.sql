CREATE OR REPLACE FUNCTION public.register_account(actor uuid, account uuid, display_name text, classroom uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    actor_role text;
BEGIN

    SELECT role INTO actor_role
    FROM public.profiles
    WHERE id=actor
    FOR UPDATE;

    IF classroom IS NULL THEN

        IF actor_role IS DISTINCT FROM 'admin' THEN
            RAISE EXCEPTION 'Admin required';
        END IF;

    ELSE

        IF actor_role IS DISTINCT FROM 'teacher'
        OR NOT EXISTS(
            SELECT
            FROM public.classes
            WHERE id=classroom
            AND teacher_id=actor
            AND NOT archived
            FOR UPDATE
        )
        THEN
            RAISE EXCEPTION 'Active class required';
        END IF;

    END IF;

    IF classroom IS NULL AND (
        SELECT count(*)
        FROM public.profiles
        WHERE created_by=actor
        AND created_at>now()-interval '1 hour'
    )>=60
    THEN
        RAISE EXCEPTION 'Hourly limit';
    END IF;

    INSERT INTO public.profiles(
        id,name,role,created_by
    )
    VALUES(
        account,
        display_name,
        CASE
            WHEN classroom IS NULL THEN 'teacher'
            ELSE 'student'
        END,
        actor
    );

    IF classroom IS NOT NULL THEN
        INSERT INTO public.enrollments
        VALUES(classroom,account);
    END IF;

END $function$
;
