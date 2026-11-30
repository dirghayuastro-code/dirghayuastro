// Abuse protection: IP hashing, Cloudflare Turnstile verification, rate limiting.
import { HttpError } from "./http.js";
import { rpc } from "./supabase.js";

/** Salted SHA-256 of the client IP. Raw IPs are never stored. */
export async function hashIp(request, env) {
  const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const data = new TextEncoder().encode(`${env.IP_HASH_SALT || "dev-salt"}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Verify a Turnstile token server-side. https://developers.cloudflare.com/turnstile/get-started/server-side-validation/ */
export async function verifyTurnstile(token, request, env) {
  if (!env.TURNSTILE_SECRET_KEY) throw new Error("TURNSTILE_SECRET_KEY is not configured");
  if (!token || typeof token !== "string" || token.length > 2048) throw new HttpError(400, "Please complete the security check.");
  const body = new FormData();
  body.append("secret", env.TURNSTILE_SECRET_KEY);
  body.append("response", token);
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) body.append("remoteip", ip);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  const out = await res.json().catch(() => ({}));
  if (!out.success) throw new HttpError(400, "Security check failed. Please refresh the page and try again.");
}

/** Throws 429 when the caller exceeded `max` actions in the window. */
export async function enforceRateLimit(env, ipHash, action, max, windowSeconds) {
  const allowed = await rpc(env, "check_rate_limit", {
    p_ip_hash: ipHash, p_action: action, p_max: max, p_window_seconds: windowSeconds,
  });
  if (allowed !== true) throw new HttpError(429, "Too many submissions. Please try again later.");
}

/** Hidden "website" field: humans leave it empty, bots usually fill it. */
export function isHoneypotTripped(body) {
  return typeof body?.website === "string" && body.website.trim() !== "";
}
