// GET /api/health — reports which settings are configured (never their values)
// and whether the database is reachable. Used during setup and testing.
import { json } from "../_lib/http.js";
import { select } from "../_lib/supabase.js";

export async function onRequestGet({ env }) {
  const configured = {
    SUPABASE_URL: !!env.SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: !!env.SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_SECRET_KEY: !!env.SUPABASE_SECRET_KEY,
    TURNSTILE_SITE_KEY: !!env.TURNSTILE_SITE_KEY,
    TURNSTILE_SECRET_KEY: !!env.TURNSTILE_SECRET_KEY,
    IP_HASH_SALT: !!env.IP_HASH_SALT,
  };
  let database = "not configured";
  if (configured.SUPABASE_URL && configured.SUPABASE_SECRET_KEY) {
    try {
      await select(env, "site_settings", "id", { limit: "1" });
      database = "ok";
    } catch (e) {
      // The message never contains keys; it helps diagnose setup problems.
      database = e.status ? `error (${e.status}${e.code ? " " + e.code : ""})` : `error (network: ${String(e.message).slice(0, 120)})`;
    }
  }
  return json({ ok: database === "ok" && Object.values(configured).every(Boolean), database, configured });
}
