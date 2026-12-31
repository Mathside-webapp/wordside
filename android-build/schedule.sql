-- Run only after validation. Configure the same random MOBILE_DISPATCH in Vault and Edge secrets.
select cron.schedule('wordside-native','* * * * *',$job$
 select net.http_post(url:='https://uwcohsuqlrekzdqeydcw.supabase.co/functions/v1/wordside-fcm',
 headers:=jsonb_build_object('Content-Type','application/json','x-dispatch',decrypted_secret),
 body:='{"action":"dispatch"}'::jsonb,timeout_milliseconds:=30000)
 from vault.decrypted_secrets where name='MOBILE_DISPATCH'
 and exists(select from wordside_private.mobile_jobs where due<=now())
$job$);
