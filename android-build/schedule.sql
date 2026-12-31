-- Call only after the migration and Edge Function are deployed and validated.
select cron.schedule('wordside-native','* * * * *',$job$
 select net.http_post(url:='https://uwcohsuqlrekzdqeydcw.supabase.co/functions/v1/wordside-fcm',
 headers:=jsonb_build_object('Content-Type','application/json','x-dispatch',secret),
 body:='{"action":"dispatch"}'::jsonb,timeout_milliseconds:=30000)
 from wordside_private.mobile_dispatch_secret
 where exists(select from wordside_private.mobile_jobs where due<=now())
$job$);
