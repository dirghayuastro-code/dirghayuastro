// GET /api/config.js — public browser configuration.
// Only PUBLIC values belong here: the Supabase URL, the publishable (anon) key
// and the Turnstile site key. Secret keys must never be added.
export function onRequestGet({ env }) {
  const config = {
    supabaseUrl: env.SUPABASE_URL || "",
    supabaseKey: env.SUPABASE_PUBLISHABLE_KEY || "",
    turnstileSiteKey: env.TURNSTILE_SITE_KEY || "",
    dataSource: env.DATA_SOURCE || "json",   // "json" (v1 files) until Phase 7 cut-over, then "supabase"
  };
  return new Response(`window.DA_CONFIG = Object.freeze(${JSON.stringify(config)});\n`, {
    headers: {
      "content-type": "application/javascript; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
}
