import {createClient} from "npm:@supabase/supabase-js@2.121.0";
const url=Deno.env.get("SUPABASE_URL")!;
const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const headers={"access-control-allow-origin":"*","access-control-allow-headers":"authorization, apikey, content-type, x-client-info","cache-control":"no-store"};
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 const refuse=()=>Response.json({error:"Invalid sign-in"},{headers,status:401});
 try{
 const {lrn,password}=await req.json();
 if(!/^\d{12}$/.test(lrn)||typeof password!=="string"||password.length>512)return refuse();
 const {data:email,error}=await admin.rpc("learner_login_target",{num:lrn});
 if(error)return refuse();
 const user=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{session}}=await user.auth.signInWithPassword({email:email||crypto.randomUUID()+"@student.wordside.invalid",password});
 if(!email||!session)return refuse();
 return Response.json({access_token:session.access_token,refresh_token:session.refresh_token},{headers});
 }catch{return refuse()}
});
