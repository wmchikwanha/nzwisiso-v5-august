// Sandbox one-click login: ensures a demo account exists for the chosen role
// and returns its credentials. Demo data is synthetic-only (pilot mode).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DEMO: Record<string, { email: string; name: string; role: string }> = {
  admin: { email: "demo.admin@nzwisiso.test", name: "Demo Administrator", role: "admin" },
  clinician: { email: "demo.clinician@nzwisiso.test", name: "Dr Demo Clinician", role: "psychiatrist" },
  nurse: { email: "demo.nurse@nzwisiso.test", name: "Demo MH Nurse", role: "mh_nurse" },
  chw: { email: "demo.chw@nzwisiso.test", name: "Demo Community Health Worker", role: "chw" },
  auditor: { email: "demo.auditor@nzwisiso.test", name: "Demo Ethics Auditor", role: "ethics_auditor" },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const { persona } = await req.json();
    const d = DEMO[persona];
    if (!d) throw new Error("Unknown persona");
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) throw new Error("Sandbox unavailable");
    const admin = createClient(url, key);
    const { data: config, error: configError } = await admin.from("pilot_config").select("pilot_mode,allow_real_data").limit(1).maybeSingle();
    const { count: realPatients, error: patientsError } = await admin.from("patients").select("id", { count: "exact", head: true }).eq("synthetic", false);
    if (configError || patientsError || !config?.pilot_mode || config.allow_real_data || realPatients !== 0) throw new Error("Public sandbox login is available only with synthetic data");
    const password = crypto.randomUUID() + crypto.randomUUID();

    const { data: prof } = await admin.from("profiles").select("id").eq("email", d.email).maybeSingle();
    let id = prof?.id as string | undefined;
    if (!id) {
      const { data, error } = await admin.auth.admin.createUser({
        email: d.email, password, email_confirm: true,
        user_metadata: { full_name: d.name, intended_role: d.role === "admin" || d.role === "ethics_auditor" ? "viewer" : d.role },
      });
      if (error) throw error;
      if (!data.user) throw new Error("Sandbox account unavailable");
      id = data.user.id;
    } else {
      const { error } = await admin.auth.admin.updateUserById(id, { password });
      if (error) throw error;
    }
    // The demo auditor must never inherit another role from account creation or reuse.
    if (d.role === "ethics_auditor") {
      const { error } = await admin.from("user_roles").delete().eq("user_id", id).neq("role", "ethics_auditor");
      if (error) throw error;
    }
    const { error: roleError } = await admin.from("user_roles").upsert({ user_id: id, role: d.role }, { onConflict: "user_id,role" });
    if (roleError) throw roleError;
    const { error: profileError } = await admin.from("profiles").update({ status: "active" }).eq("id", id);
    if (profileError) throw profileError;

    return new Response(JSON.stringify({ email: d.email, password }), {
      headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error).message ?? e) }), {
      status: 400, headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
