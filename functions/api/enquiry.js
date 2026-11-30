// POST /api/enquiry — store website enquiries for the admin panel.
//
// Body (JSON), common: kind ("contact" | "enrolment" | "consultation"), name, phone, email?,
//   message?, source_page?, turnstileToken, website (honeypot — must be empty)
// contact:      topic?, message (required)
// enrolment:    course (slug), message?
// consultation: service (slug), birth_date (YYYY-MM-DD), birth_time? (HH:MM), birth_place,
//               partner_name / partner_birth_date / partner_birth_time? / partner_birth_place
//               (required when the service needs a partner's chart — stored as type "compatibility")
import { handle, readJson, assertSameOrigin, json, HttpError } from "../_lib/http.js";
import { hashIp, verifyTurnstile, enforceRateLimit, isHoneypotTripped } from "../_lib/security.js";
import { insert, select } from "../_lib/supabase.js";

const clean = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max) : "");
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s && s >= "1900-01-01" && d <= new Date(Date.now() + 86400000);
}
const validTime = (s) => /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(s);

export const onRequestPost = handle(async ({ request, env }) => {
  assertSameOrigin(request);
  const body = await readJson(request);

  // Bots that fill the hidden field get a fake success and nothing is stored.
  if (isHoneypotTripped(body)) return json({ ok: true });

  // ---- validate before spending a CAPTCHA check or a rate-limit slot ----
  const errors = {};
  const kind = clean(body.kind, 20);
  if (!["contact", "enrolment", "consultation"].includes(kind)) throw new HttpError(400, "Unknown form.");

  const name = clean(body.name, 120).replace(/\s+/g, " ");
  if (name.length < 2) errors.name = "Please enter your name.";

  const phone = clean(body.phone, 25) || null;
  if (phone && !/^[0-9+()\-\s]{6,25}$/.test(phone)) errors.phone = "Please enter a valid phone number (digits, spaces, + and - only).";

  const email = clean(body.email, 200).toLowerCase() || null;
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.email = "Please enter a valid email address, or leave it empty.";
  if (!phone && !email) errors.phone = "Please give a phone number or an email so we can reply.";

  const message = clean(body.message, 4000);
  const row = {
    name, phone, email, message,
    topic: clean(body.topic, 160),
    source_page: clean(body.source_page, 200),
  };

  if (kind === "contact") {
    row.type = "contact";
    if (!message) errors.message = "Please write your message.";
  }

  if (kind === "enrolment") {
    row.type = "course_enrolment";
    const slug = clean(body.course, 120);
    if (!SLUG.test(slug)) errors.course = "Please choose a course.";
    row._courseSlug = slug;
  }

  if (kind === "consultation") {
    const slug = clean(body.service, 120);
    if (!SLUG.test(slug)) errors.service = "Please choose a service.";
    row._serviceSlug = slug;
    row.birth_date = clean(body.birth_date, 10);
    if (!validDate(row.birth_date)) errors.birth_date = "Please enter a valid date of birth.";
    row.birth_time = clean(body.birth_time, 8) || null;
    if (row.birth_time && !validTime(row.birth_time)) errors.birth_time = "Please enter a valid time of birth, or leave it empty.";
    row.birth_place = clean(body.birth_place, 200);
    if (row.birth_place.length < 2) errors.birth_place = "Please enter the place of birth.";
  }

  if (Object.keys(errors).length) throw new HttpError(400, "Please check the form.", errors);

  // ---- abuse protection ----
  await verifyTurnstile(body.turnstileToken, request, env);
  const ipHash = await hashIp(request, env);
  await enforceRateLimit(env, ipHash, "enquiry", 5, 3600); // 5 per hour per visitor

  // ---- link to the course / service (published only) ----
  if (row._courseSlug) {
    const [c] = await select(env, "courses", "id,title", { slug: `eq.${row._courseSlug}`, status: "eq.published", limit: "1" });
    if (!c) throw new HttpError(400, "Please check the form.", { course: "That course is not available." });
    row.course_id = c.id; row.subject_label = c.title.slice(0, 160);
  }
  if (row._serviceSlug) {
    const [s] = await select(env, "consultation_services", "id,title,requires_partner", { slug: `eq.${row._serviceSlug}`, status: "eq.published", limit: "1" });
    if (!s) throw new HttpError(400, "Please check the form.", { service: "That service is not available." });
    row.service_id = s.id; row.subject_label = s.title.slice(0, 160);
    row.type = s.requires_partner ? "compatibility" : "consultation";
    if (s.requires_partner) {
      const pe = {};
      row.partner_name = clean(body.partner_name, 120);
      if (row.partner_name.length < 2) pe.partner_name = "Please enter the partner's name.";
      row.partner_birth_date = clean(body.partner_birth_date, 10);
      if (!validDate(row.partner_birth_date)) pe.partner_birth_date = "Please enter the partner's date of birth.";
      row.partner_birth_time = clean(body.partner_birth_time, 8) || null;
      if (row.partner_birth_time && !validTime(row.partner_birth_time)) pe.partner_birth_time = "Please enter a valid time, or leave it empty.";
      row.partner_birth_place = clean(body.partner_birth_place, 200);
      if (row.partner_birth_place.length < 2) pe.partner_birth_place = "Please enter the partner's place of birth.";
      if (Object.keys(pe).length) throw new HttpError(400, "Please check the partner's details.", pe);
    }
  }
  // Contact form: link the course if the topic names one (helps filtering in the admin panel).
  if (row.type === "contact" && row.topic) {
    const [c] = await select(env, "courses", "id,title", { title: `eq.${row.topic}`, status: "eq.published", limit: "1" });
    if (c) row.course_id = c.id;
    row.subject_label = row.topic;
  }
  delete row._courseSlug; delete row._serviceSlug;

  await insert(env, "enquiries", { ...row, status: "new", ip_hash: ipHash });
  return json({ ok: true, message: "Thank you! Your message has been received. We will get back to you soon." }, 201);
});
