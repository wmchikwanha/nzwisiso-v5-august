import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { isReadOnlyAuditor } from "./auditorAccessPolicy.ts";

/** Preserve existing public intake contracts, but deny signed-in auditors operational calls. */
export async function rejectAuditorOperation(req: Request, cors: Record<string, string>): Promise<Response | null> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const failure = (status: number, error: string) => new Response(JSON.stringify({ error }), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (!url || !key) return failure(503, "Access verification unavailable");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user } } = await db.auth.getUser(token);
  // Public self-assessment can use the existing anonymous credential.
  if (!user) return null;
  const { data: roles, error } = await db.from("user_roles").select("role").eq("user_id", user.id);
  if (error) return failure(503, "Access verification unavailable");
  return isReadOnlyAuditor((roles ?? []).map((row) => row.role)) ? failure(403, "Ethics Auditor access is read-only; clinical processing is not permitted") : null;
}