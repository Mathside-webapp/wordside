-- A successful object removal also clears the pending archive cleanup receipt.
create or replace function public.r2_gc_done(t text,p text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not wordside_private.r2_authorized(t) then raise exception 'Denied';end if;
 delete from public.wordside_r2_files where path=p and state='deleting';
 if found then delete from wordside_private.cleanup where path=p;end if;
end $$;
