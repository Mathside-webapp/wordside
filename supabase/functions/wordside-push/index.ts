import {createClient} from "npm:@supabase/supabase-js@2.121.0";
import webpush from "npm:web-push@3.6.7";
const api=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const headers={"access-control-allow-origin":"*","access-control-allow-headers":"authorization, apikey, content-type, x-client-info","cache-control":"no-store"};
async function control(op:string,payload:unknown){
 const {data,error}=await api.rpc("push_control",{op,payload});
 if(error)throw Error("Push unavailable");
 return data;
}
const reply=(data:unknown,status=200)=>Response.json(data,{headers,status});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 try{
 const {action,token,sub}=await req.json();
 if(token){
 const batch=await control("take",{token});
 if(!batch)return reply({},403);
 if(!batch.jobs.length)return reply({ok:true});
 webpush.setVapidDetails("https://wordside.pages.dev/",batch.keys.publicKey,batch.keys.privateKey);
 const done:number[]=[];
 await Promise.all(batch.jobs.map(async (job:any)=>{
 let retry=false;
 await Promise.all((job.devices||[]).map(async (d:any)=>{
 try{await webpush.sendNotification(d,JSON.stringify({id:job.id}),{TTL:3600,timeout:8000})}
 catch(e){if([410,404].includes(e.statusCode))await control("remove",{endpoint:d.endpoint,owner:job.owner});else retry=true}
 }));
 if(!retry)done.push(job.id);
 }));
 await control("done",done);
 return reply({ok:true});
 }
 const {data:{user}}=await api.auth.getUser((req.headers.get("authorization")||"").replace(/^Bearer /i,""));
 if(!user)return reply({},401);
 if(action==="key")return reply({publicKey:(await control("keys",webpush.generateVAPIDKeys())).publicKey});
 if(action==="test"){
  if(typeof sub?.endpoint!=="string"||sub.endpoint.length>2048)return reply({error:"Invalid device."},400);
  const result=await control("test",{owner:user.id,endpoint:sub.endpoint});
  if(result?.status==="limited")return reply({error:"Please wait one minute before sending another test."},429);
  if(result?.status!=="ok"||!result.keys||!result.subscription)return reply({error:"Enable device notifications first."},400);
  webpush.setVapidDetails("https://wordside.pages.dev/",result.keys.publicKey,result.keys.privateKey);
  try{
   await webpush.sendNotification(result.subscription,JSON.stringify({type:"test",id:"test-"+Date.now()}),{TTL:60,timeout:8000});
  }catch(e){
   if([404,410].includes(e.statusCode)){
    await control("remove",{endpoint:sub.endpoint,owner:user.id});
    return reply({error:"Your push subscription expired. Disable and enable device notifications again."},409);
   }
   return reply({error:"The push provider could not deliver the test. Check device settings and retry shortly."},502);
  }
  return reply({ok:true});
 }
 if(typeof sub?.endpoint!=="string")return reply({},400);
 const u=new URL(sub.endpoint);
 if(u.protocol!=="https:"||u.port||u.username||u.password||!(/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)?web\.push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/.test(u.hostname))||JSON.stringify(sub).length>4096)return reply({},400);
 if(action==="remove")await control(action,{owner:user.id,endpoint:sub.endpoint});
 else if(action==="register"&&sub.keys?.auth&&sub.keys?.p256dh)await control(action,{owner:user.id,sub:{endpoint:u.href,keys:sub.keys}});
 else return reply({},400);
 return reply({ok:true});
 }catch{return reply({error:"Unable to process notification request"},400)}
});
