import {createClient} from "npm:@supabase/supabase-js@2.121.0";
import {JWT} from "npm:google-auth-library@9.15.1";
const env=(key:string)=>Deno.env.get(key)??"";
const db=createClient(env("SUPABASE_URL"),env("SUPABASE_SERVICE_ROLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
const headers={"Access-Control-Allow-Origin":"https://localhost","Access-Control-Allow-Headers":"authorization,apikey,x-client-info,content-type","Cache-Control":"no-store"};
const reply=(status:number,data={})=>Response.json(data,{status,headers});
async function call(op:string,p={}) {
 const r=await db.rpc("mobile_delivery",{op,p});
 if(r.error)throw Error("queue");
 return r.data;
}
const project="wordside-8c51b";
async function authorize(){
 const c=JSON.parse(env("FIREBASE_SERVICE_ACCOUNT_JSON"));
 if(c.project_id!==project||typeof c.client_email!=="string"||!c.client_email.endsWith("@"+project+".iam.gserviceaccount.com"))throw Error("config");
 const auth=new JWT({email:c.client_email,key:c.private_key,scopes:["https://www.googleapis.com/auth/firebase.messaging"]});
 const {access_token}=await auth.authorize();
 if(!access_token)throw Error("auth");
 return "Bearer "+access_token;
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return reply(405);
 try{
  const {action,token}=await req.json();
  if(action==="register"||action==="remove"||action==="test"){
   const {data:{user},error}=await db.auth.getUser((req.headers.get("authorization")||"").replace(/^Bearer /i,""));
   if(error||!user)return reply(401);
   if(typeof token!=="string"||!/^[-A-Za-z0-9_:]{32,4096}$/.test(token))return reply(400);
   const worked=await call(action,{token,owner:user.id});
   if(action==="test"){
    if(worked!==true)return reply(429,{error:"Enable notifications first or wait one minute between tests."});
    const authorization=await authorize();
    const sent=await fetch("https://fcm.googleapis.com/v1/projects/"+project+"/messages:send",{
     method:"POST",headers:{authorization,"Content-Type":"application/json"},signal:AbortSignal.timeout(12000),
     body:JSON.stringify({message:{token,notification:{title:"Wordside",body:"Test notification received."},data:{test:"1"},android:{notification:{channel_id:"classroom",sound:"default",visibility:"PRIVATE"}}}})
    });
    return reply(sent.ok?200:502,{ok:sent.ok});
   }
   return reply(200,{ok:true});
  }
  const secret=req.headers.get("x-dispatch")||"";
  if(secret.length!==64||await call("dispatch-auth",{secret})!==true)return reply(403);
  if(action!=="dispatch"&&action!=="validate")return reply(400);
  const authorization=await authorize();
  const send=(payload:unknown)=>fetch("https://fcm.googleapis.com/v1/projects/"+project+"/messages:send",{
   method:"POST",headers:{authorization,"Content-Type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)});
  if(action==="validate"){
   const test=await send({validate_only:true,message:{topic:"wordside-validation",data:{test:"1"}}});
   return reply(test.ok?200:502,{validated:test.ok,status:test.status});
  }
  const jobs=await call("take");
  const results=await Promise.allSettled(jobs.map(async (job:{token:string,notice:string})=>{
   const res=await send({message:{token:job.token,data:{notice:job.notice},notification:{title:"Wordside",body:"Your classroom has an update."},
    android:{ttl:"3600s",notification:{channel_id:"classroom",tag:job.notice,visibility:"PRIVATE",sound:"default"}}}});
   if(res.ok)return call("done",job);
   const body=await res.json();
   if(body.error?.details?.some((e:{errorCode:string})=>e.errorCode==="UNREGISTERED"))return call("remove",job);
   throw Error("retry");
  }));
  const retries=results.filter(r=>r.status==="rejected").length;
  return reply(retries?503:200,{count:jobs.length,retries});
 }catch{return reply(500,{error:"Mobile delivery unavailable"})}
});
