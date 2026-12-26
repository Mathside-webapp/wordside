import { createClient } from "npm:@supabase/supabase-js@2.49.4";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
Deno.serve(async req=>{
 const reply=(status:number,message:string)=>new Response(JSON.stringify({message}),{status,headers});
 if(req.method==="OPTIONS")return reply(200,"ok");
 if(req.method!=="POST")return reply(405,"POST required");
 const url=Deno.env.get("SUPABASE_URL")!;
 const options={auth:{persistSession:false,autoRefreshToken:false}};
 const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,options);
 const auth=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,options);
 const token=req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return reply(401,"Sign in again");
 const {data:{user}}=await admin.auth.getUser(token);
 if(!user?.email)return reply(401,"Sign in again");
 const body=await req.json().catch(()=>null);
 if(body?.confirm!=="DELETE"||typeof body.password!=="string"||!body.password)return reply(400,"Confirmation required");
 const proof=await auth.auth.signInWithPassword({email:user.email,password:body.password});
 if(proof.error||proof.data.user?.id!==user.id)return reply(403,"Check your password");
 await auth.auth.signOut({scope:"local"});
 const {data,error}=await admin.rpc("close_wordside_teacher",{target:user.id});
 if(error||!Array.isArray(data))return reply(409,"Could not close this account");
 const storage=admin.storage.from("wordside-materials");
 async function remove(id:string){
   for(;;){
     const files=await storage.list(id,{limit:100});
     if(files.error)throw files.error;
     if(!files.data.length)break;
     const removed=await storage.remove(files.data.map(f=>id+"/"+f.name));
     if(removed.error||!removed.data?.length)throw Error("storage");
   }
   const result=await admin.auth.admin.deleteUser(id);
   if(result.error&&result.error.status!==404)throw result.error;
 }
 const remaining=new Set<string>(data);
 for(let attempt=0;attempt<4;attempt++){
   try{
     for(const id of remaining){await remove(id);remaining.delete(id)}
     await remove(user.id);
     await admin.rpc("close_wordside_teacher",{target:user.id,finished:true});
     return reply(200,"Deleted");
   }catch{await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)))}
 }
 return reply(202,"Classroom records removed. Account cleanup is pending. Retry or contact support.");
});
