// Runs on every request served by Cloudflare Pages: adds security headers.
export async function onRequest({ request, next, env }) {
  const response = await next();
  const url = new URL(request.url);
  const headers = new Headers(response.headers);

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (url.protocol === "https:") headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");

  // Content Security Policy: the browser only runs code and loads data from these places.
  // (Our own site, the Supabase project, Cloudflare's security check, Google Fonts and YouTube.)
  if ((headers.get("content-type") || "").includes("text/html")) {
    const supabase = env.SUPABASE_URL ? new URL(env.SUPABASE_URL).origin : "";
    headers.set("Content-Security-Policy", [
      "default-src 'self'",
      "script-src 'self' https://challenges.cloudflare.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      `img-src 'self' data: blob: ${supabase}`,
      `connect-src 'self' ${supabase} https://challenges.cloudflare.com`,
      "frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "));
  }

  // Keep the admin area out of search engines.
  if (url.pathname.startsWith("/admin")) headers.set("X-Robots-Tag", "noindex, nofollow");

  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
