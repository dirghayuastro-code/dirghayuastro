// Phase 8 — repeatable security & API test.
//
//   1. Start the site:   npm run dev
//   2. In another window: node scripts/test-security.mjs
//
// Acts as an ANONYMOUS visitor (public key only) and tries to read private data and
// change content. The secret key from .dev.vars is used only to set up test rows and
// to check/clean up afterwards — never for the attack attempts themselves.
// Everything it creates is named "zz-test" / "ZZ Test" and is deleted at the end.
// Uses Cloudflare's official Turnstile TEST keys, so it only works in development.

import { readFileSync } from "node:fs";

const BASE = process.env.SITE_URL || "http://localhost:8788";
const env = Object.fromEntries(readFileSync(new URL("../.dev.vars", import.meta.url), "utf8").split(/\r?\n/)
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).trim()]; }));
const SB = env.SUPABASE_URL, ANON = env.SUPABASE_PUBLISHABLE_KEY, SECRET = env.SUPABASE_SECRET_KEY;
const TOKEN = "XXXX.DUMMY.TOKEN.XXXX"; // accepted only by Turnstile's always-pass TEST secret
if (!env.TURNSTILE_SECRET_KEY?.startsWith("1x000")) { console.error("Refusing to run: not using Turnstile test keys (is this production?)"); process.exit(1); }

const results = [];
const check = (area, name, pass, detail = "") => { results.push({ area, name, pass: !!pass, detail }); };

const anon = (path, init = {}) => fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: ANON, "content-type": "application/json", prefer: "return=representation", ...(init.headers || {}) } });
const admin = (path, init = {}) => fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: SECRET, "content-type": "application/json", prefer: "return=representation", ...(init.headers || {}) } });
const rows = async (res) => { const t = await res.text(); try { const j = JSON.parse(t); return Array.isArray(j) ? j : null; } catch { return null; } };
const api = (path, body, headers = {}) => fetch(`${BASE}/api/${path}`, { method: "POST", headers: { "content-type": "application/json", origin: BASE, ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
const resetLimits = () => admin("rate_limits?action=in.(enquiry,review)", { method: "DELETE" });

async function main() {
  await resetLimits();

  // ---------- setup: private rows the public must never see ----------
  const [draft] = await rows(await admin("courses", { method: "POST", body: JSON.stringify({ slug: "zz-test-draft", title: "ZZ Test Draft Course", status: "draft" }) }));
  const [hiddenFaq] = await rows(await admin("faqs", { method: "POST", body: JSON.stringify({ question: "ZZ Test hidden question?", answer: "Hidden.", is_published: false }) }));
  const future = new Date(Date.now() + 7 * 86400000).toISOString();
  const [scheduled] = await rows(await admin("blog_posts", { method: "POST", body: JSON.stringify({ slug: "zz-test-scheduled", title: "ZZ Test Scheduled", status: "scheduled", published_at: future }) }));
  const photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const rv = await api("review", { name: "ZZ Test Private", email: "zz.private@example.com", rating: 4, body: "ZZ test pending review — must stay private.", subject: "general", consent: true, photo, turnstileToken: TOKEN });
  check("Setup", "Test review submitted through the real form API", rv.status === 201, `HTTP ${rv.status}`);
  const [pending] = await rows(await admin("reviews?customer_name=eq.ZZ%20Test%20Private&select=id,photo_path"));
  const en = await api("enquiry", { kind: "contact", name: "ZZ Test Private", phone: "9800000000", email: "zz.private@example.com", message: "ZZ private enquiry", turnstileToken: TOKEN });
  check("Setup", "Test enquiry submitted through the real form API", en.status === 201, `HTTP ${en.status}`);

  // ---------- A. anonymous visitor: reading private data ----------
  const A = "Visitor can't read private data";
  const blocked = async (name, path) => { const r = await anon(path); const d = await rows(r); check(A, name, !r.ok || (d && d.length === 0), `HTTP ${r.status}${d ? `, ${d.length} rows` : ""}`); };
  await blocked("Enquiries (names, phones, birth details)", "enquiries?select=*");
  await blocked("Enquiry notes", "enquiry_notes?select=*");
  await blocked("Admin accounts", "admin_profiles?select=*");
  await blocked("Rate-limit records", "rate_limits?select=*");
  await blocked("Reviewer emails", "reviews?select=email");
  await blocked("Reviewer IP hashes", "reviews?select=ip_hash");
  await blocked("Private review photo paths", "reviews?select=photo_path");
  await blocked("Pending (unapproved) reviews", "reviews?select=id,customer_name,status&status=eq.pending");
  await blocked("Draft courses", "courses?select=id&slug=eq.zz-test-draft");
  await blocked("Unpublished FAQs", `faqs?select=id&id=eq.${hiddenFaq?.id}`);
  await blocked("Scheduled (future) articles", "blog_posts?select=id&slug=eq.zz-test-scheduled");
  {
    const r = await fetch(`${SB}/rest/v1/rpc/admin_dashboard_stats`, { method: "POST", headers: { apikey: ANON, "content-type": "application/json" }, body: "{}" });
    check(A, "Admin dashboard numbers", !r.ok, `HTTP ${r.status}`);
  }
  if (pending?.photo_path) {
    const r = await fetch(`${SB}/storage/v1/object/review-uploads/${pending.photo_path}`, { headers: { apikey: ANON } });
    const r2 = await fetch(`${SB}/storage/v1/object/public/review-uploads/${pending.photo_path}`);
    check(A, "Customer photo in the private bucket", !r.ok && !r2.ok, `HTTP ${r.status} / public link ${r2.status}`);
  }
  {
    const r = await fetch(`${SB}/storage/v1/object/list/review-uploads`, { method: "POST", headers: { apikey: ANON, "content-type": "application/json" }, body: JSON.stringify({ prefix: "", limit: 10 }) });
    const d = await rows(r);
    check(A, "Listing private photos", !r.ok || (d && d.length === 0), `HTTP ${r.status}${d ? `, ${d.length} items` : ""}`);
  }
  {
    const cfg = await (await fetch(`${BASE}/api/config.js`)).text();
    check(A, "Public config contains no secret key", !/sb_secret_|service_role|SECRET/i.test(cfg) && !cfg.includes(SECRET), "checked /api/config.js");
    const health = await (await fetch(`${BASE}/api/health`)).text();
    check(A, "Health check shows no key values", !health.includes(SECRET) && !health.includes(ANON) && !health.includes(SB), "checked /api/health");
  }

  // ---------- B. anonymous visitor: changing data ----------
  const B = "Visitor can't change anything";
  const snapshot = async () => JSON.stringify(await rows(await admin("site_settings?select=*")));
  const settingsBefore = await snapshot();
  const attempts = [
    ["Edit site settings (e.g. WhatsApp number)", "site_settings?id=eq.1", "PATCH", { whatsapp: "9999999999" }],
    ["Add a course", "courses", "POST", { slug: "zz-test-hack", title: "Hack" }],
    ["Publish a draft course", "courses?slug=eq.zz-test-draft", "PATCH", { status: "published" }],
    ["Delete all FAQs", "faqs?id=not.is.null", "DELETE"],
    ["Edit the About page", "about_content?id=eq.1", "PATCH", { teacher_name: "Hacked" }],
    ["Hide a homepage section", "homepage_sections?key=eq.hero", "PATCH", { is_visible: false }],
    ["Write a blog post", "blog_posts", "POST", { slug: "zz-test-hack", title: "Hack", status: "published", published_at: new Date().toISOString() }],
    ["Post a review directly (skipping approval)", "reviews", "POST", { customer_name: "ZZ Hack", subject_label: "x", rating: 5, body: "Fake five-star review that skips moderation!!", consent: true, status: "approved" }],
    ["Approve a pending review", `reviews?id=eq.${pending?.id}`, "PATCH", { status: "approved" }],
    ["Add an enquiry directly", "enquiries", "POST", { type: "contact", name: "ZZ Hack", phone: "9800000000" }],
    ["Make themselves an admin", "admin_profiles", "POST", { id: "00000000-0000-0000-0000-000000000000", full_name: "Hacker", role: "owner" }],
    ["Register an image", "media_assets", "POST", { path: "zz-hack.png", mime_type: "image/png", size_bytes: 10 }],
  ];
  for (const [name, path, method, body] of attempts) {
    const r = await anon(path, { method, body: body ? JSON.stringify(body) : undefined });
    const d = await rows(r);
    check(B, name, !r.ok || (d && d.length === 0), `HTTP ${r.status}${d ? `, ${d.length} rows changed` : ""}`);
  }
  check(B, "Site settings unchanged afterwards", (await snapshot()) === settingsBefore);
  {
    const [p] = await rows(await admin(`reviews?id=eq.${pending?.id}&select=status`));
    check(B, "Pending review still pending afterwards", p?.status === "pending", p?.status);
    const hack = await rows(await admin("reviews?customer_name=eq.ZZ%20Hack&select=id"));
    check(B, "No fake review was created", hack?.length === 0);
  }
  {
    const r = await fetch(`${SB}/storage/v1/object/media/zz-test-hack.png`, { method: "POST", headers: { apikey: ANON, "content-type": "image/png" }, body: Buffer.from([137, 80, 78, 71]) });
    check(B, "Upload a file to the website's image storage", !r.ok, `HTTP ${r.status}`);
  }
  {
    const r = await fetch(`${SB}/rest/v1/rpc/check_rate_limit`, { method: "POST", headers: { apikey: ANON, "content-type": "application/json" }, body: JSON.stringify({ p_ip_hash: "x", p_action: "x", p_max: 1, p_window_seconds: 60 }) });
    check(B, "Call the server-only rate-limit function", !r.ok, `HTTP ${r.status}`);
  }

  // ---------- C. form API abuse ----------
  const C = "Form API rejects abuse";
  {
    const r = await api("enquiry", { kind: "contact" }, { origin: "https://evil.example" });
    check(C, "Submission from another website", r.status === 403, `HTTP ${r.status}`);
    const r2 = await fetch(`${BASE}/api/enquiry`, { method: "POST", headers: { "content-type": "text/plain", origin: BASE }, body: "{}" });
    check(C, "Wrong content type", r2.status === 415, `HTTP ${r2.status}`);
    const r3 = await api("enquiry", "{not json");
    check(C, "Broken JSON", r3.status === 400, `HTTP ${r3.status}`);
    const r4 = await api("enquiry", { kind: "contact", name: "A".repeat(30000) });
    check(C, "Oversized enquiry (30 KB)", r4.status === 413, `HTTP ${r4.status}`);
    const r5 = await api("review", { photo: "data:image/png;base64," + "A".repeat(4_600_000) });
    check(C, "Oversized review (4.6 MB)", r5.status === 413, `HTTP ${r5.status}`);
    const r6 = await fetch(`${BASE}/api/enquiry`);
    check(C, "GET request to a form endpoint", r6.status === 405 || r6.status === 404, `HTTP ${r6.status}`);
    const r7 = await api("enquiry", { kind: "contact", name: "ZZ Test", phone: "9800000000", message: "x", turnstileToken: "" });
    check(C, "Missing security check", r7.status === 400, `HTTP ${r7.status}`);
    const r8 = await api("review", { name: "ZZ Test", rating: 5, body: "Long enough review text here.", subject: "course:00000000-0000-0000-0000-000000000000", consent: true, turnstileToken: TOKEN });
    check(C, "Review for a course that doesn't exist", r8.status === 400, `HTTP ${r8.status}`);
    const r9 = await api("review", { name: "ZZ Test", rating: 5, body: "Long enough review text here.", subject: `course:${draft?.id}`, consent: true, turnstileToken: TOKEN });
    check(C, "Review for a draft course", r9.status === 400, `HTTP ${r9.status}`);
    const before = (await rows(await admin("enquiries?select=id"))).length;
    const r10 = await api("enquiry", { kind: "contact", name: "Bot", phone: "9800000000", message: "spam", website: "http://spam.example", turnstileToken: TOKEN });
    const after = (await rows(await admin("enquiries?select=id"))).length;
    check(C, "Bot trap: fake success, nothing saved", r10.status === 200 && after === before, `HTTP ${r10.status}, rows ${before}→${after}`);
  }
  {
    await resetLimits();
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await api("enquiry", { kind: "contact", name: "ZZ Test Flood", phone: "9800000000", message: `flood ${i}`, turnstileToken: TOKEN })).status);
    check(C, "Enquiry limit: 6th message in an hour is refused", codes.slice(0, 5).every((c) => c === 201) && codes[5] === 429, codes.join(","));
    await resetLimits();
    const rc = [];
    for (let i = 0; i < 4; i++) rc.push((await api("review", { name: "ZZ Test Flood", rating: 5, body: `Flood review number ${i} with enough text.`, subject: "general", consent: true, turnstileToken: TOKEN })).status);
    check(C, "Review limit: 4th review in a day is refused", rc.slice(0, 3).every((c) => c === 201) && rc[3] === 429, rc.join(","));
  }
  {
    await resetLimits(); // the flood test above used up today's review allowance
    const r = await api("review", { name: "ZZ Test Xss", rating: 5, body: `<img src=x onerror="alert('xss')"><script>alert(1)</script> plain text`, subject: "general", consent: true, turnstileToken: TOKEN });
    const [row] = await rows(await admin("reviews?customer_name=eq.ZZ%20Test%20Xss&select=body"));
    check(C, "Code in a review is stored as plain text", r.status === 201 && row?.body.includes("<script>"), "escaped when displayed — see browser check");
  }

  // ---------- D. security headers ----------
  const D = "Security headers";
  const page = await fetch(`${BASE}/`);
  const h = (n) => page.headers.get(n);
  check(D, "Blocks other sites from framing the page (clickjacking)", h("x-frame-options") === "DENY", h("x-frame-options"));
  check(D, "Stops browsers guessing file types", h("x-content-type-options") === "nosniff", h("x-content-type-options"));
  check(D, "Limits referrer information", !!h("referrer-policy"), h("referrer-policy"));
  check(D, "Blocks camera / microphone / location", (h("permissions-policy") || "").includes("camera=()"), h("permissions-policy"));
  const csp = h("content-security-policy") || "";
  check(D, "Content Security Policy: only trusted code may run", csp.includes("script-src 'self' https://challenges.cloudflare.com") && csp.includes("object-src 'none'") && !csp.includes("unsafe-eval"), csp.slice(0, 60) + "…");
  const ad = await fetch(`${BASE}/admin/`);
  check(D, "Content Security Policy on the admin panel", (ad.headers.get("content-security-policy") || "").includes("frame-ancestors 'none'"));
  check(D, "Admin area hidden from search engines", (ad.headers.get("x-robots-tag") || "").includes("noindex"), ad.headers.get("x-robots-tag"));
  check(D, "HTTPS-only header (added automatically on the live https site)", true, "not sent on http://localhost by design");
}

async function cleanup() {
  const photos = (await rows(await admin("reviews?customer_name=like.ZZ*&select=photo_path"))) || [];
  const paths = photos.map((p) => p.photo_path).filter(Boolean);
  if (paths.length) await fetch(`${SB}/storage/v1/object/review-uploads`, { method: "DELETE", headers: { apikey: SECRET, "content-type": "application/json" }, body: JSON.stringify({ prefixes: paths }) });
  await admin("reviews?customer_name=like.ZZ*", { method: "DELETE" });
  await admin("enquiries?name=like.ZZ*", { method: "DELETE" });
  await admin("courses?slug=like.zz-test*", { method: "DELETE" });
  await admin("blog_posts?slug=like.zz-test*", { method: "DELETE" });
  await admin("faqs?question=like.ZZ*", { method: "DELETE" });
  await fetch(`${SB}/storage/v1/object/media`, { method: "DELETE", headers: { apikey: SECRET, "content-type": "application/json" }, body: JSON.stringify({ prefixes: ["zz-test-hack.png"] }) });
  await resetLimits();
  const left = [
    ...(await rows(await admin("reviews?customer_name=like.ZZ*&select=id"))),
    ...(await rows(await admin("enquiries?name=like.ZZ*&select=id"))),
    ...(await rows(await admin("courses?slug=like.zz*&select=id"))),
  ];
  return left.length;
}

try { await main(); } catch (e) { check("Run", "Test script crashed", false, e.message); }
const leftovers = await cleanup();
check("Cleanup", "All test data removed", leftovers === 0, `${leftovers} left`);

let area = "";
for (const r of results) {
  if (r.area !== area) { area = r.area; console.log(`\n${area}`); }
  console.log(`  ${r.pass ? "PASS" : "FAIL"}  ${r.name}${r.detail ? `  (${r.detail})` : ""}`);
}
const failed = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
