import { createClient } from "npm:@supabase/supabase-js@2.121.0";
const url=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_ANON_KEY")!;
const headers={"Access-Control-Allow-Origin":"https://wordside.pages.dev","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Cache-Control":"no-store"};
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});
 const reply=(body:unknown,status=200)=>Response.json(body,{headers,status});
 if(req.method!=="POST")return reply({},405);
 try{
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user}}=await client.auth.getUser((req.headers.get("authorization")||"").replace(/^Bearer /i,""));
 if(!user?.email)return reply({},401);
 const {password}=await req.json();
 if(typeof password!=="string"||!password||password.length>1024)return reply({},400);
 const {data,error}=await client.auth.signInWithPassword({email:user.email,password});
 if(error)return reply({limited:error.status===429});
 await client.auth.signOut({scope:"local"});
 return reply({id:data.user.id===user.id?user.id:null});
 }catch{return reply({},503)}
});
