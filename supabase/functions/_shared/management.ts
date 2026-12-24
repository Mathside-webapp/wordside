import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { managementHandler, type Operation } from "./management-handler.ts";
export function manage(operation: Operation) {
  return managementHandler(operation, () => createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  ));
}
