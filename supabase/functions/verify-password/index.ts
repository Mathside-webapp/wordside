import {createClient} from "npm:@supabase/supabase-js@2.121.0";
const headers={"Access-Control-Allow-Origin":"https://wordside.pages.dev","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Cache-Control":"no-store"};
const reply=(body:unknown,status=200)=>Response.json(body,{headers,status});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST")return reply({},405);
 const token=req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
 if(!token)return reply({},401);
 try{
 const client=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await client.auth.getUser(token);
 if(authError||!user?.email)return reply({},401);
 const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:profile,error:profileError}=await admin.from("profiles").select("role").eq("id",user.id).maybeSingle();
 if(profileError)return reply({error:"unavailable"},503);
 if(profile?.role!=="teacher")return reply({error:"teacher_only"},403);
 const {action,password,fresh,confirm}=await req.json();
 if(!["verify","change"].includes(action)||typeof password!=="string"||!password||password.length>1024)return reply({},400);
 if(action==="change"&&(typeof fresh!=="string"||fresh!==confirm||fresh===password||fresh.trim()!==fresh||fresh.length<12||new TextEncoder().encode(fresh).length>72))return reply({error:"requirements"},400);
 const signed=await client.auth.signInWithPassword({email:user.email,password});
 if(signed.error)return reply({ok:false,limited:signed.error.status===429});
 if(signed.data.user.id!==user.id){await client.auth.signOut({scope:"local"});return reply({},403)}
 const gate=await admin.rpc("account_password_change_gate",{actor:user.id,consume:action==="change"});
 if(gate.error){await client.auth.signOut({scope:"local"});return reply({error:"unavailable"},503)}
 if(!gate.data.allowed){await client.auth.signOut({scope:"local"});return reply({ok:false,cooldown:true,retry_seconds:gate.data.retry_seconds})}
 if(action==="verify"){await client.auth.signOut({scope:"local"});return reply({ok:true})}
 const {error}=await client.auth.updateUser({password:fresh,current_password:password});
 if(error){await client.auth.signOut({scope:"local"});return reply({ok:false,changeFailed:true})}
 const revoke=await client.auth.signOut({scope:"global"});
 return reply({ok:true,sessionsRevoked:!revoke.error});
 }catch{return reply({error:"unavailable"},503)}
});
