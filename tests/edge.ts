import { provision } from "../supabase/functions/_shared/provision.ts";
import assert from "node:assert/strict";
Deno.test(
  "Account endpoints authenticate, check role and class, and constrain account data",
  async () => {
    const original = globalThis.fetch;
    Deno.env.set("SUPABASE_URL", "https://test.invalid");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "local-test");
    let role = "student",
      owns = false,
      registered = false;
    const actor = crypto.randomUUID(),
      id = crypto.randomUUID(),
      cid = crypto.randomUUID();
    globalThis.fetch = async (input, init) => {
      const req = new Request(input, init);
      const url = new URL(req.url);
      switch (url.pathname) {
        case "/auth/v1/user":
          return Response.json({ id: actor });
        case "/rest/v1/profiles":
          return req.method === "HEAD"
            ? new Response(null, { headers: { "content-range": "*/0" } })
            : Response.json({ role });
        case "/rest/v1/classes":
          return Response.json(owns ? [{ id: cid }] : []);
        case "/auth/v1/admin/users": {
          const input = await req.json();
          assert(input.email.endsWith("@student.wordside.invalid"));
          assert(input.password.length > 20);
          return Response.json({ id });
        }
        case "/rest/v1/rpc/register_account": {
          assert.deepEqual(await req.json(), {
            actor,
            account: id,
            display_name: "Test",
            classroom: cid,
          });
          registered = true;
          return new Response(null, { status: 204 });
        }
        default:
          throw Error(url.pathname);
      }
    };
    try {
      const invoke = (endpoint: "student" | "teacher", auth = true) =>
        provision(endpoint)(
          new Request("https://local.invalid", {
            method: "POST",
            headers: auth ? { authorization: "Bearer mock" } : {},
            body: JSON.stringify({
              class_id: cid,
              name: "Test",
              role: "admin",
              email: "test@example.com",
            }),
          }),
        );
      assert.equal((await invoke("student", false)).status, 401);
      assert.equal((await invoke("student")).status, 403);
      role = "teacher";
      assert.equal((await invoke("teacher")).status, 403);
      assert.equal((await invoke("student")).status, 403);
      owns = true;
      assert.equal((await invoke("student")).status, 201);
      assert(registered);
    } finally {
      globalThis.fetch = original;
    }
  },
);
