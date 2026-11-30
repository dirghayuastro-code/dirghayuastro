// POST /api/review — submit a customer review. Always stored as 'pending':
// nothing appears on the website until an admin approves it.
//
// Body (JSON):
//   name, email?, rating (1–5), body (20–2000 chars), consent: true,
//   subject: "course:<uuid>" | "service:<uuid>" | "general",
//   photo?: "data:image/(jpeg|png|webp);base64,…" (max 3 MB),
//   turnstileToken, website (honeypot — must be empty)
import { handle, readJson, assertSameOrigin, json, HttpError } from "../_lib/http.js";
import { hashIp, verifyTurnstile, enforceRateLimit, isHoneypotTripped } from "../_lib/security.js";
import { insert, select, upload } from "../_lib/supabase.js";

const MAX_PHOTO = 3 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GENERAL_LABEL = "Dirghayu Astro (general)";

const clean = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max) : "");

export const onRequestPost = handle(async ({ request, env }) => {
  assertSameOrigin(request);
  const body = await readJson(request, 4_500_000); // room for a ~3 MB photo as base64

  // Bots that fill the hidden field get a fake success and nothing is stored.
  if (isHoneypotTripped(body)) return json({ ok: true });

  // ---- validate before spending a CAPTCHA check or a rate-limit slot ----
  const errors = {};
  const name = clean(body.name, 80).replace(/\s+/g, " ");
  if (name.length < 2) errors.name = "Please enter your name.";
  if (/https?:\/\/|www\./i.test(name)) errors.name = "Please enter just your name.";

  const email = clean(body.email, 200).toLowerCase() || null;
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.email = "Please enter a valid email address, or leave it empty.";

  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = "Please choose a star rating.";

  const text = clean(body.body, 2000).replace(/\n{3,}/g, "\n\n");
  if (text.length < 20) errors.body = "Please write at least 20 characters.";
  if ((text.match(/https?:\/\//gi) || []).length > 1) errors.body = "Please remove the links from your review.";

  if (body.consent !== true) errors.consent = "Please confirm that we may publish your review.";

  const subject = clean(body.subject, 60);
  const [kind, id] = subject.split(":");
  if (!(subject === "general" || ((kind === "course" || kind === "service") && UUID.test(id || "")))) errors.subject = "Please choose what you are reviewing.";

  let photo = null;
  if (body.photo) {
    photo = decodePhoto(body.photo);
    if (!photo) errors.photo = "The photo must be a JPEG, PNG or WebP image under 3 MB.";
  }

  if (Object.keys(errors).length) throw new HttpError(400, "Please check the form.", errors);

  // ---- abuse protection ----
  await verifyTurnstile(body.turnstileToken, request, env);
  const ipHash = await hashIp(request, env);
  await enforceRateLimit(env, ipHash, "review", 3, 86400); // 3 per day per visitor

  // ---- resolve what is being reviewed (published items only) ----
  let course_id = null, service_id = null, subject_label = GENERAL_LABEL;
  if (kind === "course" || kind === "service") {
    const table = kind === "course" ? "courses" : "consultation_services";
    const [row] = await select(env, table, "id,title", { id: `eq.${id}`, status: "eq.published", limit: "1" });
    if (!row) throw new HttpError(400, "Please check the form.", { subject: "That course or service is not available." });
    if (kind === "course") course_id = row.id; else service_id = row.id;
    subject_label = row.title.slice(0, 160);
  }

  // ---- optional photo → PRIVATE bucket (copied to public only if approved) ----
  let photo_path = null;
  if (photo) {
    photo_path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${photo.ext}`;
    await upload(env, "review-uploads", photo_path, photo.bytes, photo.type);
  }

  await insert(env, "reviews", {
    customer_name: name, email, rating, body: text, consent: true,
    course_id, service_id, subject_label, photo_path,
    status: "pending",
    ip_hash: ipHash,
    user_agent: (request.headers.get("user-agent") || "").slice(0, 400) || null,
  });

  return json({ ok: true, message: "Your review has been received and will appear on the website once it has been checked." }, 201);
});

/** Decode a base64 data URL and confirm the real file type from its first bytes. */
function decodePhoto(dataUrl) {
  if (typeof dataUrl !== "string") return null;
  const m = dataUrl.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  let bin;
  try { bin = atob(m[2]); } catch { return null; }
  if (bin.length === 0 || bin.length > MAX_PHOTO) return null;
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const sig = (i, ...b) => b.every((x, k) => bytes[i + k] === x);
  if (sig(0, 0xff, 0xd8, 0xff)) return { bytes, type: "image/jpeg", ext: "jpg" };
  if (sig(0, 0x89, 0x50, 0x4e, 0x47)) return { bytes, type: "image/png", ext: "png" };
  if (sig(0, 0x52, 0x49, 0x46, 0x46) && sig(8, 0x57, 0x45, 0x42, 0x50)) return { bytes, type: "image/webp", ext: "webp" };
  return null;
}
