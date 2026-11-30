// Dirghayu Admin — tiny Supabase client (Auth + REST + Storage) using fetch.
// Uses ONLY the public (publishable) key plus the signed-in admin's session.
// Every permission is enforced by Row Level Security in the database.

const CFG = window.DA_CONFIG || {};
const URL_ = (CFG.supabaseUrl || "").replace(/\/+$/, "");
const KEY = CFG.supabaseKey || "";
const STORE = "da_admin_session";

export const configured = Boolean(URL_ && KEY);
export const publicUrl = (path) => `${URL_}/storage/v1/object/public/media/${path.split("/").map(encodeURIComponent).join("/")}`;

export class ApiError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code; }
}

// ---------- session ----------
let session = null;
try { session = JSON.parse(localStorage.getItem(STORE) || "null"); } catch { session = null; }

function saveSession(s) {
  session = s ? {
    access_token: s.access_token,
    refresh_token: s.refresh_token,
    expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600),
    user: { id: s.user?.id, email: s.user?.email },
  } : null;
  try { session ? localStorage.setItem(STORE, JSON.stringify(session)) : localStorage.removeItem(STORE); } catch { /* private mode */ }
}
export const currentUser = () => session?.user || null;

async function authFetch(path, body, { method = "POST", token } = {}) {
  const res = await fetch(`${URL_}/auth/v1/${path}`, {
    method,
    headers: { apikey: KEY, "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(friendlyAuthError(data), res.status, data.error_code || data.code);
  return data;
}

function friendlyAuthError(d) {
  const m = d.error_description || d.msg || d.message || d.error || "";
  if (/invalid login credentials/i.test(m)) return "Wrong email or password.";
  if (/email not confirmed/i.test(m)) return "This email address has not been confirmed yet.";
  if (/rate limit|too many/i.test(m)) return "Too many attempts. Please wait a few minutes and try again.";
  if (/should be different/i.test(m)) return "The new password must be different from the old one.";
  if (/password/i.test(m) && /least|short|weak/i.test(m)) return "That password is too weak. Use at least 10 characters.";
  return m || "Something went wrong. Please try again.";
}

export async function signIn(email, password) {
  saveSession(await authFetch("token?grant_type=password", { email, password }));
  return session.user;
}

let refreshing = null;
async function refresh() {
  if (!session?.refresh_token) throw new ApiError("Your session has ended. Please log in again.", 401);
  refreshing ||= authFetch("token?grant_type=refresh_token", { refresh_token: session.refresh_token })
    .then(saveSession)
    .catch((e) => { saveSession(null); throw new ApiError("Your session has ended. Please log in again.", 401, e.code); })
    .finally(() => { refreshing = null; });
  return refreshing;
}

/** A valid access token, refreshing it shortly before it expires. */
export async function token() {
  if (!session) throw new ApiError("Please log in.", 401);
  if (session.expires_at - 60 < Date.now() / 1000) await refresh();
  return session.access_token;
}

export async function signOut() {
  const t = session?.access_token;
  saveSession(null);
  if (t) await authFetch("logout", null, { token: t }).catch(() => {});
}

export const requestPasswordReset = (email) =>
  authFetch(`recover?redirect_to=${encodeURIComponent(location.origin + "/admin/reset")}`, { email });

/** Called when Supabase sends the admin back from a reset / invite email (#access_token=…). */
export function takeSessionFromUrl() {
  const p = new URLSearchParams(location.hash.replace(/^#/, ""));
  if (p.get("error_description")) throw new ApiError(p.get("error_description").replace(/\+/g, " "), 400);
  if (!p.get("access_token")) return null;
  saveSession({
    access_token: p.get("access_token"),
    refresh_token: p.get("refresh_token"),
    expires_at: Number(p.get("expires_at")) || undefined,
    expires_in: Number(p.get("expires_in")) || 3600,
    user: {},
  });
  history.replaceState(null, "", location.pathname);
  return p.get("type");
}

export async function loadUser() {
  const u = await authFetch("user", null, { method: "GET", token: await token() });
  session.user = { id: u.id, email: u.email };
  saveSession(session);
  return session.user;
}

export const updatePassword = async (password) =>
  authFetch("user", { password }, { method: "PUT", token: await token() });

// ---------- REST (PostgREST) ----------
async function rest(path, { method = "GET", body, prefer, headers = {} } = {}, retried = false) {
  const res = await fetch(`${URL_}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: KEY,
      authorization: `Bearer ${await token()}`,
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...(prefer ? { prefer } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && !retried) { await refresh(); return rest(path, { method, body, prefer, headers }, true); }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(friendlyDbError(data, res.status), res.status, data?.code);
  return { data, count: Number((res.headers.get("content-range") || "").split("/")[1]) || 0 };
}

function friendlyDbError(d, status) {
  const m = d?.message || "";
  if (d?.code === "23505") return "That slug (web address) is already used. Please choose another.";
  if (d?.code === "23503") return "This item is still in use somewhere else, so it can't be removed.";
  if (d?.code === "23514") {
    const c = (m.match(/check constraint "([^"]+)"/) || [])[1] || "";
    const field = c.replace(/^[a-z]+?_/, "").replace(/_check$/, "").replace(/_/g, " ");
    return field ? `Please check the “${field}” field. Its value isn't allowed.` : "One of the values isn't allowed. Please check the form.";
  }
  if (d?.code === "23502") return `Please fill in “${(m.match(/column "([^"]+)"/) || [])[1]?.replace(/_/g, " ") || "the required fields"}”.`;
  if (d?.code === "42501" || status === 403) return "You don't have permission to do that.";
  return m || `Request failed (${status}).`;
}

const qs = (o = {}) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== "")).toString();

export const db = {
  list: async (table, params = {}) => (await rest(`${table}?${qs({ select: "*", ...params })}`)).data,
  page: async (table, params = {}) => rest(`${table}?${qs({ select: "*", ...params })}`, { prefer: "count=exact" }),
  get: async (table, match, select = "*") => (await rest(`${table}?${qs({ select, ...match, limit: 1 })}`)).data[0] || null,
  insert: async (table, row) => (await rest(table, { method: "POST", body: row, prefer: "return=representation" })).data,
  update: async (table, match, patch) => (await rest(`${table}?${qs(match)}`, { method: "PATCH", body: patch, prefer: "return=representation" })).data,
  upsert: async (table, rows, onConflict) =>
    (await rest(`${table}?${qs({ on_conflict: onConflict })}`, { method: "POST", body: rows, prefer: "return=representation,resolution=merge-duplicates" })).data,
  remove: async (table, match) => (await rest(`${table}?${qs(match)}`, { method: "DELETE", prefer: "return=representation" })).data,
  rpc: async (fn, args = {}) => (await rest(`rpc/${fn}`, { method: "POST", body: args })).data,
};

// ---------- Storage ----------
export async function uploadFile(bucket, path, blob, cacheSeconds = 31536000) {
  const res = await fetch(`${URL_}/storage/v1/object/${bucket}/${path}`, {
    method: "POST",
    headers: { apikey: KEY, authorization: `Bearer ${await token()}`, "content-type": blob.type, "x-upsert": "false", "cache-control": String(cacheSeconds) },
    body: blob,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.message || data.error || "Upload failed.", res.status);
  return data;
}

export async function removeFile(bucket, path) {
  const res = await fetch(`${URL_}/storage/v1/object/${bucket}`, {
    method: "DELETE",
    headers: { apikey: KEY, authorization: `Bearer ${await token()}`, "content-type": "application/json" },
    body: JSON.stringify({ prefixes: [path] }),
  });
  if (!res.ok) throw new ApiError("Could not delete the file from storage.", res.status);
}

/** Download a file the admin is allowed to read (works for private buckets). */
export async function downloadFile(bucket, path) {
  const res = await fetch(`${URL_}/storage/v1/object/authenticated/${bucket}/${path}`, {
    headers: { apikey: KEY, authorization: `Bearer ${await token()}` },
  });
  if (!res.ok) throw new ApiError("Could not read the photo from storage.", res.status);
  return res.blob();
}

export async function signedUrl(bucket, path, expiresIn = 600) {
  const res = await fetch(`${URL_}/storage/v1/object/sign/${bucket}/${path}`, {
    method: "POST",
    headers: { apikey: KEY, authorization: `Bearer ${await token()}`, "content-type": "application/json" },
    body: JSON.stringify({ expiresIn }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.signedURL) return null;
  return `${URL_}/storage/v1${data.signedURL}`;
}
