import {createClient} from "npm:@supabase/supabase-js@2.121.0";
const origin="https://wordside.pages.dev";
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Cache-Control":"no-store"};
const url=Deno.env.get("SUPABASE_URL")!;
const options={auth:{persistSession:false,autoRefreshToken:false}};
const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,options);
async function requestLink(email:string){
 const {data,error}=await admin.rpc("teacher_recovery_allowed",{address:email});
 if(error)throw Error("Eligibility unavailable");
 if(data===true){
 const client=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,options);
 const result=await client.auth.resetPasswordForEmail(email,{redirectTo:origin+"/recover"});
 if(result.error)throw Error("Delivery unavailable");
 }
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST")return new Response(null,{status:405,headers});
 const payload=await req.json().catch(()=>null);
 const email=typeof payload?.email==="string"?payload.email.trim().toLowerCase():"";
 if(email.length<=254&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
 EdgeRuntime.waitUntil(requestLink(email).catch(()=>console.error("Teacher recovery could not be completed")));
 return Response.json({accepted:true},{headers,status:202});
});
