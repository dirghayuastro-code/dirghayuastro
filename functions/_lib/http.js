// Shared HTTP helpers for Cloudflare Pages Functions.

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });

export const error = (status, message, details) =>
  json({ ok: false, error: message, ...(details ? { details } : {}) }, status);

/** Read a JSON body with a hard size cap (defends against oversized payloads). */
export async function readJson(request, maxBytes = 20_000) {
  const type = request.headers.get("content-type") || "";
  if (!type.includes("application/json")) throw new HttpError(415, "Expected application/json");
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, "Request too large");
  try { return JSON.parse(text); } catch { throw new HttpError(400, "Invalid JSON"); }
}

/** Only accept same-origin browser submissions. */
export function assertSameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return; // non-browser clients are still subject to CAPTCHA + rate limits
  if (origin !== new URL(request.url).origin) throw new HttpError(403, "Cross-origin request blocked");
}

export class HttpError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

/** Wrap a handler so thrown HttpErrors become clean JSON responses and nothing leaks. */
export const handle = (fn) => async (ctx) => {
  try {
    return await fn(ctx);
  } catch (e) {
    if (e instanceof HttpError) return error(e.status, e.message, e.details);
    console.error(e);
    return error(500, "Something went wrong. Please try again or contact us on WhatsApp.");
  }
};
