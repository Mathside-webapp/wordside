import { temporaryPassword } from "./credentials.js";
// Dependency-free request logic, tested with a fake Supabase service client.
// Real client construction is in management.ts; no service key is sent to callers.
export type Operation =
  | "delete-class" | "delete-student" | "remove-student"
  | "delete-assignment" | "delete-activity" | "delete-performance-task"
  | "reset-student-password" | "retry-student-deletions";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (status: number, body: object) => Response.json(body, { status, headers });
const uuid = (v: unknown): v is string =>
  typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

// The DB returns these fields only for a service request after ownership checks.
type Result = {
  pending_auth_ids?: string[];
  pending_auth_count?: number;
  authorized_student?: string;
  [key: string]: unknown;
};
type DbError = { code?: string; message?: string };
type ServiceClient = {
  auth: {
    getUser(token: string): Promise<{ data: { user: { id: string } | null }; error: unknown }>;
    admin: {
      deleteUser(id: string): Promise<unknown>;
      updateUserById(id: string, attrs: { password: string }): Promise<{ data?: {user?: {email?:string}|null}; error: unknown }>;
    };
  };
  rpc(name: string, params: Record<string, unknown>): PromiseLike<{ data: unknown; error: DbError | null }>;
};

export function managementHandler(operation: Operation, createService: () => ServiceClient) {
  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (req.method !== "POST") return reply(405, { error: "POST required" });
    const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return reply(401, { error: "Sign in required" });
    try {
      const db = createService();
      const { data: auth, error: authError } = await db.auth.getUser(token);
      if (authError || !auth.user || !uuid(auth.user.id)) return reply(401, { error: "Invalid session" });
      const actor = auth.user.id; // never accept actor, role, or permissions from JSON
      const input = await req.json().catch(() => null);
      if (!input || typeof input !== "object" || Array.isArray(input))
        return reply(400, { error: "A JSON object is required" });

      let action = operation;
      let target: string | null = null, classroom: string | null = null;
      let deleteAccounts = false;

      if (operation === "delete-class") {
        if (!uuid(input.class_id) || typeof input.delete_accounts !== "boolean" || input.confirm !== true)
          return reply(400, { error: "Confirm class deletion and choose whether to delete student accounts" });
        target = input.class_id;
        deleteAccounts = input.delete_accounts;
      } else if (operation === "delete-student" || operation === "remove-student") {
        if (!uuid(input.student_id) || input.confirm !== true)
          return reply(400, { error: "Confirm the student and removal choice" });
        if (operation === "delete-student" && typeof input.delete_account !== "boolean")
          return reply(400, { error: "Choose whether to permanently delete the account" });
        action = operation === "remove-student" || input.delete_account === false ? "remove-student" : "delete-student";
        if (action === "remove-student" && !uuid(input.class_id))
          return reply(400, { error: "A class is required to remove a student without deleting the account" });
        if (input.class_id != null && !uuid(input.class_id)) return reply(400, { error: "Invalid class" });
        target = input.student_id;
        classroom = input.class_id ?? null;
      } else if (operation === "reset-student-password") {
        if (!uuid(input.student_id) || input.confirm !== true)
          return reply(400, { error: "Confirm the student password reset" });
        if (input.class_id != null && !uuid(input.class_id)) return reply(400, { error: "Invalid class" });
        target = input.student_id;
        classroom = input.class_id ?? null;
      } else if (operation === "retry-student-deletions") {
        if (input.confirm !== true) return reply(400, { error: "Confirm retry of pending Auth deletions" });
      } else {
        if (!uuid(input.assignment_id) || input.confirm !== true)
          return reply(400, { error: "Confirm assignment deletion" });
        target = input.assignment_id;
      }

      const { data, error } = await db.rpc("wordside_manage_classroom", {
        p_actor: actor, p_operation: action, p_target: target,
        p_classroom: classroom, p_delete_accounts: deleteAccounts,
      });
      if (error) {
        if (error.code === "42501") return reply(403, { error: "Record not found or permission denied" });
        if (error.code === "22023") return reply(400, { error: "Invalid operation" });
        if (["23503", "40001", "40P01"].includes(error.code ?? ""))
          return reply(409, { error: "Records changed during this request. Please retry." });
        return reply(500, { error: "Classroom management unavailable. Verify the Wordside SQL is installed." });
      }
      if (!data || typeof data !== "object" || Array.isArray(data))
        return reply(500, { error: "Invalid management response" });
      const { pending_auth_ids = [], pending_auth_count = 0, authorized_student, ...result } = data as Result;
      if (action === "reset-student-password") {
        if (!uuid(authorized_student) || authorized_student !== target)
          return reply(403, { error: "Permission denied" });
        const password = input.batchPassword ?? temporaryPassword();
        if(typeof password!=="string"||password.trim()!==password||password.length<12||new TextEncoder().encode(password).length>72)
          return reply(400,{error:"Use passwords of 12 characters to 72 bytes without surrounding spaces."});
        const { data: accountData,error: passwordError } = await db.auth.admin.updateUserById(authorized_student, { password });
        if (passwordError) return reply(409, { error: "Password reset could not be completed" });
        const email=accountData?.user?.email||"";
        return reply(200, { ok: true, username:email.endsWith("@student.wordside.invalid")?email.split("@")[0]:"",temporary_password: password });
      }

      // Auth deletions are based solely on IDs authorized and queued by the DB.
      // Always ask the DB to confirm absence, including when Auth reports not found.
      let completed = 0;
      if (!Array.isArray(pending_auth_ids) || pending_auth_ids.length > 10 ||
          !pending_auth_ids.every(uuid) || !Number.isSafeInteger(pending_auth_count) ||
          pending_auth_count < pending_auth_ids.length)
        return reply(500, { error: "Invalid queued deletion response" });
      for (const student of pending_auth_ids) {
        try {
          await db.auth.admin.deleteUser(student);
          const ack = await db.rpc("wordside_ack_student_deletion", { p_actor: actor, p_student: student });
          if (!ack.error && ack.data === true) completed++;
        } catch { /* keep durable queue for a later retry */ }
      }
      const remaining = Math.max(0, pending_auth_count - completed);
      return reply(remaining ? 202 : 200, {
        ...result, ok: remaining === 0, auth_deleted_count: completed,
        pending_auth_count: remaining, retry_required: remaining > 0,
      });
    } catch {
      return reply(500, { error: "Classroom management unavailable" });
    }
  };
}


import { createClient } from "npm:@supabase/supabase-js@2.121.0";

export function manage(operation: Operation) {
  return managementHandler(operation, () => createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  ));
}



const studentBatch = (() => {
// Validate chosen passwords before changes. Each child request is separately authorized.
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
    const chosen=input.passwords;
    if(chosen!==undefined&&(!Array.isArray(chosen)||chosen.length!==list.length||!chosen.every((p:unknown)=>typeof p==="string"&&p.trim()===p&&p.length>=12&&new TextEncoder().encode(p).length<=72)))
      return json({error:"Use passwords of 12 characters to 72 bytes without surrounding spaces."},400);
    const results=[];
    // Process sequentially to avoid spamming Auth; partial failures are returned
    // explicitly. Do not retry successful creations, since each creates a new account.
    const batchPassword=kind==="reset" && input.shared===true ? temporaryPassword() : undefined;
    for(let i=0;i<list.length;i++){
      const detail=kind==="create"?{name:list[i].name.trim()}:{student_id:list[i]};
      try{
        const response=await single(new Request(req.url,{method:"POST",
          headers:{authorization:auth,"content-type":"application/json"},
          body:JSON.stringify({...detail,batchPassword:chosen?.[i]??batchPassword,class_id:input.class_id,confirm:true})}));
        const data=await response.json().catch(()=>({}));
        if(response.status===401&&i===0) return json({error:"Invalid session"},401);
        results.push({index:i,...detail,ok:response.ok,status:response.status,...(response.ok
          ?kind==="create"?{username:data.username,password:data.password}:{username:data.username,temporary_password:data.temporary_password}
          :{error:data.error??"Student operation failed"})});
        if(response.status===401||(kind==="create"&&[403,429].includes(response.status)))break;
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
Deno.serve(studentBatch("reset",manage("reset-student-password")));
