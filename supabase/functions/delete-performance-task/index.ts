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
      updateUserById(id: string, attrs: { password: string }): Promise<{ error: unknown }>;
    };
  };
  rpc(name: string, params: Record<string, unknown>): PromiseLike<{ data: unknown; error: DbError | null }>;
};
function temporaryPassword() {
  // Random UUID plus character classes; no teacher/learner data is used.
  return crypto.randomUUID() + "Aa9!";
}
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
        const password = temporaryPassword();
        const { error: passwordError } = await db.auth.admin.updateUserById(authorized_student, { password });
        if (passwordError) return reply(409, { error: "Password reset could not be completed" });
        return reply(200, { ok: true, temporary_password: password });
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



Deno.serve(manage("delete-performance-task"));
