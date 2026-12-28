import {createClient} from "npm:@supabase/supabase-js@2.121.0";
const origin="https://wordside.pages.dev";
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Cache-Control":"no-store"};
const options={auth:{persistSession:false,autoRefreshToken:false}};
const url=Deno.env.get("SUPABASE_URL")!;
const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,options);
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST")return new Response(null,{status:405,headers});
 try{
 const payload=await req.json();
 const email=typeof payload?.email==="string"?payload.email.trim().toLowerCase():"";
 if(email.length>254||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return Response.json({error:"Enter a valid email"},{headers,status:400});
 const {data,error}=await admin.rpc("teacher_recovery_gate",{address:email});
 if(error)throw Error();
 if(data.allowed&&data.eligible){
 const client=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,options);
 EdgeRuntime.waitUntil(client.auth.resetPasswordForEmail(email,{redirectTo:origin+"/"}).then(()=>{}).catch(()=>{}));
 }
 return Response.json({accepted:data.allowed,remaining:data.remaining,retry_seconds:data.retry_seconds},{headers});
 }catch{return Response.json({error:"Unavailable"},{headers,status:503})}
});
