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
          .select("id")
          .eq("id", classroom)
          .eq("teacher_id", user.id)
          .eq("archived", false)
          .maybeSingle();
        if (!data)
          return reply(403, { error: "Select an active class you teach" });
      }
      const { count, error: limitError } = await db
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("created_by", user.id)
        .gte("created_at", new Date(Date.now() - 3600000).toISOString());
      if (limitError || count === null || count >= 60)
        return reply(429, { error: "Try again later" });
      const email =
        role === "student"
          ? "s" +
            crypto.randomUUID().replaceAll("-", "").slice(0, 16) +
            "@student.wordside.invalid"
          : input?.email;
      if (
        typeof email !== "string" ||
        email.length > 254 ||
        !/^\S+@\S+\.\S+$/.test(email)
      )
        return reply(400, { error: "Enter a valid email" });
      const password = crypto.randomUUID() + "Q!9";
      const result =
        role === "student"
          ? await db.auth.admin.createUser({
              email,
              password,
              email_confirm: true,
            })
          : await db.auth.admin.inviteUserByEmail(email);
      if (result.error || !result.data.user)
        return reply(409, {
          error: "Account creation failed. Check for an existing account.",
        });
      const account = result.data.user.id;
      const { error: registrationError } = await db.rpc("register_account", {
        actor: user.id,
        account,
        display_name: name,
        classroom,
      });
      if (registrationError) {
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



Deno.serve(provision("student"));
