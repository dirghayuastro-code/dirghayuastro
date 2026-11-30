// Minimal server-side Supabase REST client (no npm dependency).
// Uses the SECRET (service-role) key, which exists only as a Cloudflare secret
// and is never sent to the browser.

function serverHeaders(env, extra = {}) {
  const key = env.SUPABASE_SECRET_KEY;
  if (!env.SUPABASE_URL || !key) throw new Error("Supabase server credentials are not configured");
  const h = { apikey: key, "content-type": "application/json", ...extra };
  // Legacy service_role keys are JWTs and also go in Authorization; new sb_secret_ keys must not.
  if (key.startsWith("eyJ")) h.authorization = `Bearer ${key}`;
  return h;
}

async function request(env, path, init = {}) {
  const res = await fetch(`${env.SUPABASE_URL}${path}`, { ...init, headers: serverHeaders(env, init.headers) });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const err = new Error(`Supabase ${res.status}: ${data?.message || text}`);
    err.status = res.status; err.code = data?.code;
    throw err;
  }
  return data;
}

/** Insert one row and return it. */
export const insert = (env, table, row) =>
  request(env, `/rest/v1/${table}`, {
    method: "POST",
    headers: { prefer: "return=representation" },
    body: JSON.stringify(row),
  }).then((rows) => rows?.[0]);

/** Simple select, e.g. select(env, "courses", "id,title", { status: "eq.published" }). */
export const select = (env, table, columns = "*", filters = {}) => {
  const qs = new URLSearchParams({ select: columns, ...filters });
  return request(env, `/rest/v1/${table}?${qs}`);
};

/** Call a Postgres function. */
export const rpc = (env, fn, args = {}) =>
  request(env, `/rest/v1/rpc/${fn}`, { method: "POST", body: JSON.stringify(args) });

/** Upload a file to Storage. */
export const upload = (env, bucket, path, bytes, contentType) =>
  request(env, `/storage/v1/object/${bucket}/${path}`, {
    method: "POST",
    headers: { "content-type": contentType, "x-upsert": "false" },
    body: bytes,
  });
