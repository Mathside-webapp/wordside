import { createStudentIdentity, temporaryPassword } from "./credentials.js";
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (status: number, data: object) =>
  Response.json(data, { status, headers });
export function provision(role: "student" | "teacher") {
  return async (req: Request) => {
    if (req.method === "OPTIONS") return new Response(null, { headers });
    if (req.method !== "POST") return reply(405, { error: "POST required" });
    const token = req.headers
      .get("Authorization")
      ?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return reply(401, { error: "Sign in required" });
    try {
      const db = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
        { auth: { persistSession: false, autoRefreshToken: false } },
      );
      const {
        data: { user },
        error,
      } = await db.auth.getUser(token);
      if (error || !user) return reply(401, { error: "Invalid session" });
      const { data: profile } = await db
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();
      if (profile?.role !== (role === "teacher" ? "admin" : "teacher"))
        return reply(403, { error: "Permission denied" });
      const input = await req.json().catch(() => null);
      const name = typeof input?.name === "string" ? input.name.trim() : "";
      const classroom = role === "student" ? input?.class_id : null;
      let grade=0;
      if (!name || name.length > 100)
        return reply(400, { error: "Enter a name" });
      if (role === "student") {
        if (
          typeof classroom !== "string" ||
          !/^[a-f0-9-]{36}$/i.test(classroom)
        )
          return reply(400, { error: "Class required" });
        const { data } = await db
          .from("classes")
          .select("id,grade")
          .eq("id", classroom)
          .eq("teacher_id", user.id)
          .eq("archived", false)
          .maybeSingle();
        if (!data)
          return reply(403, { error: "Select an active class you teach" });
        grade=data.grade;
      }
      const details={actor:user.id,display_name:name,classroom,learner_no:input.lrn||null,sex:input.gender||'Not specified'};
      if(details.learner_no&&!/^\d{12}$/.test(details.learner_no))return reply(400,{error:"Invalid LRN"});
      if(details.learner_no){
        const check=await db.rpc("register_roster_member",{...details,account:null});
        if(check.error||check.data==="mismatch")return reply(409,{error:"Check this LRN and name before enrolling."});
        if(check.data==="existing")return reply(200,{existing:true});
      }
      // Student provisioning has no application-imposed hourly creation cap.
      // Preserve the existing administrator invitation safeguard.
      if (role === "teacher") {
        const { count, error: limitError } = await db.from("profiles")
          .select("id", { count: "exact", head: true }).eq("created_by", user.id)
          .gte("created_at", new Date(Date.now() - 3600000).toISOString());
        if (limitError || count === null)
          return reply(503, { error: "Could not check the invitation limit. Please retry shortly." });
        if (count >= 60)
          return reply(429, { error: "Invitation limit reached. Try again later." });
      }
      const invitedEmail=input?.email;
      if(role==="teacher"&&(typeof invitedEmail!=="string"||invitedEmail.length>254||!/^\S+@\S+\.\S+$/.test(invitedEmail)))
        return reply(400,{error:"Enter a valid email"});
      const password=temporaryPassword();
      const result=role==="student"
        ?await createStudentIdentity(db.auth.admin,grade,name,password)
        :await db.auth.admin.inviteUserByEmail(invitedEmail);
      if (Number((result.error as {status?:number}|null)?.status) === 429)
        return reply(429, {error:"Account service is temporarily rate limited. Wait a few minutes and retry the remaining learners."});
      if (result.error || !result.data.user)
        return reply(409, {
          error: "Account creation failed. Check for an existing account.",
        });
      const account = result.data.user.id;
      const email = result.data.user.email ?? invitedEmail;
      const registration=await db.rpc("register_roster_member",{...details,account});
      if(registration.error||registration.data!=="created"){
        // Only remove a synthetic account freshly created here, never an invited email identity.
        if (role === "student") await db.auth.admin.deleteUser(account);
        return reply(409, {
          error: "Registration incomplete. Contact your administrator.",
        });
      }
      return reply(
        201,
        role === "student"
          ? { username: email.split("@")[0], password }
          : { invited: true },
      );
    } catch {
      return reply(500, { error: "Account service unavailable" });
    }
  };
}


const studentBatch = (() => {
// Bulk adapters reuse the single-student handlers. No role, identity, or
// password is accepted from the browser. Each child request is separately authorized.
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const json = (body: object,status=200) => Response.json(body,{status,headers});
const uuid = (v: unknown): v is string =>
  typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
function studentBatch(
  kind: "create" | "reset", single: (request: Request) => Promise<Response>,
) {
  return async (req: Request) => {
    if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
    if(req.method!=="POST")return json({error:"POST required"},405);
    const auth=req.headers.get("authorization");
    if(!auth?.match(/^Bearer \S+$/i))return json({error:"Sign in required"},401);
    const input=await req.json().catch(()=>null);
    if(!input||!uuid(input.class_id)||input.confirm!==true)
      return json({error:"Confirm a valid class and batch operation"},400);
    const list=kind==="create"?input.students:input.student_ids;
    if(!Array.isArray(list)||!list.length||list.length>20)
      return json({error:"Select one to twenty students per batch"},400);
    if(kind==="create"&&!list.every(r=>typeof r?.name==="string"&&r.name.trim().length>=1&&r.name.trim().length<=100))
      return json({error:"Enter valid names for all students"},400);
    if(kind==="reset"&&(!list.every(uuid)||new Set(list.map((id:string)=>id.toLowerCase())).size!==list.length))
      return json({error:"Select distinct, valid student accounts"},400);
    const results=[];
    // Process sequentially to avoid spamming Auth; partial failures are returned
    // explicitly. Do not retry successful creations, since each creates a new account.
    for(let i=0;i<list.length;i++){
      const detail=kind==="create"?{name:list[i].name.trim(),lrn:list[i].lrn,gender:list[i].gender}:{student_id:list[i]};
      try{
        const response=await single(new Request(req.url,{method:"POST",
          headers:{authorization:auth,"content-type":"application/json"},
          body:JSON.stringify({...detail,class_id:input.class_id,confirm:true})}));
        const data=await response.json().catch(()=>({}));
        if(response.status===401&&i===0) return json({error:"Invalid session"},401);
        results.push({index:i,ok:response.ok,status:response.status,...(response.ok
          ?kind==="create"?{username:data.username,password:data.password,existing:data.existing}:{temporary_password:data.temporary_password}
          :{error:data.error??"Student operation failed"})});
        if(response.status===401||(kind==="create"&&[403,429,503].includes(response.status)))break;
      }catch{
        results.push({index:i,...detail,ok:false,status:500,error:"Student operation unavailable; check the roster before retrying."});
        break;
      }
    }
    const complete=results.length===list.length&&results.every(r=>r.ok);
    return json({ok:complete,requested:list.length,processed:results.length,results},complete?200:207);
  };
}

return studentBatch;
})();



Deno.serve(studentBatch("create",provision("student")));
