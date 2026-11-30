// Dirghayu Admin — screens.
import { db, publicUrl, removeFile, signedUrl, updatePassword, downloadFile, uploadFile } from "./api.js";
import { $, $$, h, esc, toast, busy, confirmBox, buildForm, fmtDate, stars, chip, statusChip, slugify, uploadMedia } from "./ui.js";
import { refreshBadges } from "./app.js";

export const NAV = [
  { id: "dashboard", label: "Dashboard", icon: "▣" },
  { id: "homepage", label: "Homepage", icon: "⌂" },
  { id: "about", label: "About", icon: "☺" },
  { id: "courses", label: "Courses", icon: "◈" },
  { id: "consultations", label: "Consultations", icon: "☽" },
  { id: "blog", label: "Blog", icon: "✎" },
  { id: "reviews", label: "Reviews", icon: "★" },
  { id: "faq", label: "FAQ", icon: "?" },
  { id: "enquiries", label: "Enquiries", icon: "✉" },
  { id: "media", label: "Media", icon: "▤" },
  { id: "settings", label: "Settings", icon: "⚙" },
];

const STATUS = [["draft", "Draft (hidden)"], ["published", "Published (visible)"], ["archived", "Archived (hidden)"]];
const go = (hash) => { location.hash = hash; };
/** Replace the view element so old event listeners never pile up. */
function fresh(view) { const n = view.cloneNode(false); view.replaceWith(n); return n; }

// Reminder at the top of content screens.
const liveNote = `<div class="note-bar">Changes go live on the website as soon as you save. Visitors see them the next time they open or refresh a page.</div>`;

function reviewBar(row) {
  if (!row?.needs_review?.length) return "";
  return `<div class="note-bar warn"><strong>Please check the fields marked “Check this”.</strong> They still hold placeholder values from the first version of the site.
    <label class="switch inline"><input type="checkbox" id="reviewed"><span></span> I've checked them</label></div>`;
}
const reviewedValue = (row, view) => ($("#reviewed", view)?.checked ? [] : row?.needs_review || []);

/** Swap sort_order between two rows and save both. */
async function swapOrder(table, a, b) {
  await db.update(table, { id: `eq.${a.id}` }, { sort_order: b.sort_order });
  await db.update(table, { id: `eq.${b.id}` }, { sort_order: a.sort_order });
}
/** Give rows clean 1..n sort orders (fixes ties) and return them. */
async function normaliseOrder(table, rows, keyCol = "id") {
  for (const [i, r] of rows.entries()) if (r.sort_order !== i + 1) { r.sort_order = i + 1; await db.update(table, { [keyCol]: `eq.${r[keyCol]}` }, { sort_order: i + 1 }); }
  return rows;
}

// =====================================================================
// Dashboard
// =====================================================================
async function dashboard(view) {
  view = fresh(view);
  const [s, enq, rev] = await Promise.all([
    db.rpc("admin_dashboard_stats"),
    db.list("enquiries", { select: "id,name,type,status,created_at", order: "created_at.desc", limit: 6 }),
    db.list("reviews", { select: "id,customer_name,subject_label,rating,body,created_at", status: "eq.pending", order: "created_at.asc", limit: 5 }),
  ]);
  const card = (label, value, href, tone = "") => `<a class="stat ${tone}" href="${href}"><span>${esc(label)}</span><strong>${value ?? "—"}</strong></a>`;
  view.innerHTML = `
    <div class="stats">
      ${card("Courses", s.courses_total, "#/courses")}
      ${card("Published courses", s.courses_published, "#/courses")}
      ${card("Articles", s.posts_total, "#/blog")}
      ${card("Published articles", s.posts_published, "#/blog")}
      ${card("Consultation services", s.services_total, "#/consultations")}
      ${card("Reviews", s.reviews_total, "#/reviews")}
      ${card("Reviews to check", s.reviews_pending, "#/reviews", s.reviews_pending ? "warn" : "")}
      ${card("Average rating", s.reviews_avg_approved ? `${Number(s.reviews_avg_approved).toFixed(1)} ★` : "—", "#/reviews")}
      ${card("New enquiries", s.enquiries_new, "#/enquiries", s.enquiries_new ? "warn" : "")}
      ${card("Open consultation requests", s.consultations_pending, "#/enquiries")}
    </div>
    <div class="two">
      <div class="card"><div class="row between"><h2>Recent enquiries</h2><a href="#/enquiries">See all</a></div>
        ${enq.length ? `<table class="table"><tbody>${enq.map((e) => `<tr class="click" data-href="#/enquiries/${e.id}">
          <td>${esc(e.name)}</td><td>${esc(TYPE_LABEL[e.type])}</td><td>${statusChip(e.status)}</td><td class="muted">${fmtDate(e.created_at)}</td></tr>`).join("")}</tbody></table>`
          : `<p class="muted">No enquiries yet. Messages sent from the Contact and Consultation forms will appear here.</p>`}</div>
      <div class="card"><div class="row between"><h2>Reviews waiting for approval</h2><a href="#/reviews">See all</a></div>
        ${rev.length ? rev.map((r) => `<div class="mini-review">${stars(r.rating)} <strong>${esc(r.customer_name)}</strong> · ${esc(r.subject_label)}
          <p>${esc(r.body.slice(0, 160))}${r.body.length > 160 ? "…" : ""}</p></div>`).join("")
          : `<p class="muted">Nothing to check. New reviews from students will appear here.</p>`}</div>
    </div>`;
  view.addEventListener("click", (e) => { const tr = e.target.closest("[data-href]"); if (tr) go(tr.dataset.href); });
}

// =====================================================================
// Homepage
// =====================================================================
const SECTION_LABEL = {
  hero: "Hero (top of the page)", learning_path: "Learning path", featured_courses: "Featured courses", teacher: "Meet the teacher",
  outcomes: "What you will learn", latest_content: "Latest articles & videos", consultations: "Consultations", reviews: "Reviews",
  faq: "FAQ", cta: "Final call to action",
};
const SECTION_EXTRA = {
  hero: [{ name: "highlights", label: "Highlights (small ticks under the heading)", type: "items", itemLabel: "highlight" }],
  outcomes: [{ name: "items", label: "Topics", type: "items", itemLabel: "topic", fields: [{ name: "title", label: "Title" }, { name: "text", label: "Text", type: "textarea" }] }],
  consultations: [{ name: "steps", label: "Booking steps", type: "items", itemLabel: "step", fields: [{ name: "title", label: "Title" }, { name: "text", label: "Text", type: "textarea" }] }],
};

async function homepage(view, [key]) {
  view = fresh(view);
  if (key) return homepageSection(view, key);
  const rows = await normaliseOrder("homepage_sections", await db.list("homepage_sections", { order: "sort_order.asc,key.asc" }), "key");
  view.innerHTML = `${liveNote}<div class="card"><p class="muted">Sections appear on the homepage in this order. Hidden sections are not shown.</p>
    <table class="table"><thead><tr><th>Section</th><th>Heading</th><th>Visible</th><th></th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr><td><strong>${esc(SECTION_LABEL[r.key])}</strong></td><td class="muted">${esc(r.title || r.eyebrow || "—")}</td>
      <td><label class="switch"><input type="checkbox" data-vis="${r.key}" ${r.is_visible ? "checked" : ""}><span></span></label></td>
      <td class="actions"><button class="icon" data-up="${i}" ${i ? "" : "disabled"} title="Move up">↑</button>
      <button class="icon" data-down="${i}" ${i < rows.length - 1 ? "" : "disabled"} title="Move down">↓</button>
      <a class="btn ghost sm" href="#/homepage/${r.key}">Edit</a></td></tr>`).join("")}</tbody></table></div>`;
  view.addEventListener("change", async (e) => {
    const k = e.target.dataset.vis; if (!k) return;
    await busy(null, async () => { await db.update("homepage_sections", { key: `eq.${k}` }, { is_visible: e.target.checked }); toast(e.target.checked ? "Section shown" : "Section hidden"); });
  });
  view.addEventListener("click", async (e) => {
    const up = e.target.dataset.up, down = e.target.dataset.down;
    if (up === undefined && down === undefined) return;
    const i = Number(up ?? down), j = up !== undefined ? i - 1 : i + 1;
    await busy(e.target, async () => {
      await db.update("homepage_sections", { key: `eq.${rows[i].key}` }, { sort_order: rows[j].sort_order });
      await db.update("homepage_sections", { key: `eq.${rows[j].key}` }, { sort_order: rows[i].sort_order });
      homepage(view, []);
    });
  });
}

async function homepageSection(view, key) {
  view = fresh(view);
  const row = await db.get("homepage_sections", { key: `eq.${key}` });
  if (!row) throw new Error("Section not found.");
  const extra = SECTION_EXTRA[key] || [];
  const form = buildForm([
    { name: "eyebrow", label: "Small label above the heading", max: 80 },
    { name: "title", label: "Heading", max: 200, full: true },
    { name: "subtitle", label: "Text under the heading", type: "textarea", max: 600, rows: 3 },
    ...extra,
    { name: "image_id", label: "Image (optional)", type: "image" },
    { name: "is_visible", label: "Show this section", type: "bool", on: "Visible on the homepage" },
  ], { ...row, ...row.content }, ctxRef);
  view.innerHTML = `${liveNote}<div class="card"><a href="#/homepage" class="back">← All sections</a><h2>${esc(SECTION_LABEL[key])}</h2><div class="slot"></div>
    <div class="row end sticky-actions"><button class="btn primary" id="save">Save</button></div></div>`;
  $(".slot", view).append(form.el);
  $("#save", view).addEventListener("click", (e) => busy(e.currentTarget, async () => {
    const v = form.read();
    const content = { ...row.content };
    for (const f of extra) { content[f.name] = v[f.name]; delete v[f.name]; }
    await db.update("homepage_sections", { key: `eq.${key}` }, { ...v, content });
    toast("Saved");
  }));
}

// =====================================================================
// About
// =====================================================================
async function about(view) {
  view = fresh(view);
  const row = await db.get("about_content", { id: "eq.1" });
  if (!row) throw new Error("About content is missing. Run the content seed file in Supabase.");
  const form = buildForm([
    { name: "teacher_name", label: "Teacher's name", required: true, max: 120 },
    { name: "role", label: "Role / title", max: 160 },
    { name: "short_intro", label: "Short introduction (homepage)", type: "textarea", max: 800 },
    { name: "biography", label: "Biography paragraphs (About page)", type: "items", itemLabel: "paragraph", multiline: true },
    { name: "qualifications", label: "Qualifications & experience", type: "items", itemLabel: "qualification",
      fields: [{ name: "title", label: "Title" }, { name: "detail", label: "Detail" }, { name: "year", label: "Year (optional)" }] },
    { name: "approach", label: "Teaching approach", type: "list" },
    { name: "philosophy", label: "Philosophy cards", type: "items", itemLabel: "card", fields: [{ name: "title", label: "Title" }, { name: "text", label: "Text", type: "textarea" }] },
    { name: "expectations", label: "What students can expect", type: "list" },
    { name: "portrait_id", label: "Portrait photo", type: "image", help: "If no photo is chosen, the current portrait on the website is used." },
  ], row, ctxRef);
  view.innerHTML = `${liveNote}<div class="card"><div class="slot"></div><div class="row end sticky-actions"><button class="btn primary" id="save">Save</button></div></div>`;
  $(".slot", view).append(form.el);
  $("#save", view).addEventListener("click", (e) => busy(e.currentTarget, async () => {
    await db.update("about_content", { id: "eq.1" }, form.read()); toast("Saved");
  }));
}

// =====================================================================
// Courses & consultation services (shared list/editor)
// =====================================================================
const COURSE_FIELDS = [
  { name: "title", label: "Course title", required: true, max: 160 },
  { name: "slug", label: "Web address (slug)", type: "slug", required: true, help: "Lowercase words with dashes, e.g. basic-astrology" },
  { name: "level", label: "Level", max: 60, placeholder: "Beginner / Intermediate / Advanced" },
  { name: "step", label: "Step in the learning path", type: "number", min: 1, max: 99, default: 1, required: true },
  { name: "summary", label: "Short summary (course cards)", type: "textarea", max: 400, rows: 2 },
  { name: "for_who", label: "Who it is for", type: "textarea", max: 400, rows: 2 },
  { name: "overview", label: "Overview", type: "textarea", max: 4000, rows: 5 },
  { name: "key_topics", label: "Key topics", type: "list" },
  { name: "modules", label: "Syllabus modules", type: "items", itemLabel: "module", fields: [{ name: "title", label: "Module title" }, { name: "topics", label: "Topics", type: "list" }] },
  { name: "format", label: "Class format", max: 160 },
  { name: "language", label: "Language", max: 80 },
  { name: "duration", label: "Duration", max: 80 },
  { name: "access_validity", label: "Access / recordings", max: 160 },
  { name: "support", label: "Support", max: 300 },
  { name: "fee_display", label: "Fee (as shown to visitors)", max: 120, placeholder: "e.g. NPR 15,000" },
  { name: "fee_amount", label: "Fee amount (number, optional)", type: "number", step: "0.01", min: 0, nullable: true },
  { name: "currency", label: "Currency", type: "select", options: [["NPR", "NPR"], ["INR", "INR"], ["USD", "USD"]] },
  { name: "payment_instructions", label: "Payment instructions", type: "textarea", max: 2000, rows: 3 },
  { name: "enrolment_instructions", label: "Enrolment instructions", type: "textarea", max: 2000, rows: 3 },
  { name: "image_id", label: "Course image", type: "image" },
  { name: "is_featured", label: "Featured", type: "bool", on: "Show on the homepage" },
  { name: "status", label: "Status", type: "select", options: STATUS },
  { name: "seo_title", label: "Google title (optional)", max: 70 },
  { name: "seo_description", label: "Google description (optional)", type: "textarea", max: 170, rows: 2 },
];
const SERVICE_FIELDS = [
  { name: "title", label: "Service title", required: true, max: 160 },
  { name: "slug", label: "Web address (slug)", type: "slug", required: true },
  { name: "icon", label: "Icon", type: "select", options: [["sun", "Sun"], ["moon", "Moon"], ["rings", "Rings"], ["star", "Star"], ["lotus", "Lotus"]] },
  { name: "summary", label: "Summary", type: "textarea", max: 600, rows: 3 },
  { name: "covers", label: "What it covers", type: "list" },
  { name: "required_info", label: "Information the client must send", type: "list" },
  { name: "requires_partner", label: "Partner details", type: "bool", on: "Ask for a second person's birth details" },
  { name: "format", label: "Format", max: 200 },
  { name: "duration", label: "Duration", max: 80 },
  { name: "price_display", label: "Price (as shown to visitors)", max: 120 },
  { name: "price_amount", label: "Price amount (number, optional)", type: "number", step: "0.01", min: 0, nullable: true },
  { name: "currency", label: "Currency", type: "select", options: [["NPR", "NPR"], ["INR", "INR"], ["USD", "USD"]] },
  { name: "booking_instructions", label: "Booking instructions", type: "textarea", max: 2000, rows: 3 },
  { name: "status", label: "Status", type: "select", options: STATUS },
];

const RESOURCES = {
  courses: { table: "courses", noun: "course", fields: COURSE_FIELDS, cols: (r) => [`<strong>${esc(r.title)}</strong><div class="muted small">${esc(r.level)}</div>`, statusChip(r.status), r.is_featured ? chip("featured", "info") : "", r.needs_review?.length ? chip("check fields", "warn") : ""] },
  consultations: { table: "consultation_services", noun: "service", fields: SERVICE_FIELDS, cols: (r) => [`<strong>${esc(r.title)}</strong>`, statusChip(r.status), r.requires_partner ? chip("partner details") : "", r.needs_review?.length ? chip("check fields", "warn") : ""] },
};

async function resourceList(view, kind) {
  view = fresh(view);
  const R = RESOURCES[kind];
  const rows = await normaliseOrder(R.table, await db.list(R.table, { order: "sort_order.asc,created_at.asc" }));
  view.innerHTML = `${liveNote}<div class="card"><div class="row between"><p class="muted">The order here is the order on the website.</p>
    <a class="btn primary" href="#/${kind}/new">+ New ${R.noun}</a></div>
    ${rows.length ? `<table class="table"><tbody>${rows.map((r, i) => `<tr>
      ${R.cols(r).map((c) => `<td>${c}</td>`).join("")}
      <td class="actions"><button class="icon" data-up="${i}" ${i ? "" : "disabled"} title="Move up">↑</button>
      <button class="icon" data-down="${i}" ${i < rows.length - 1 ? "" : "disabled"} title="Move down">↓</button>
      <a class="btn ghost sm" href="#/${kind}/${r.id}">Edit</a></td></tr>`).join("")}</tbody></table>`
      : `<p class="muted">No ${R.noun}s yet.</p>`}</div>`;
  view.addEventListener("click", async (e) => {
    const up = e.target.dataset.up, down = e.target.dataset.down;
    if (up === undefined && down === undefined) return;
    const i = Number(up ?? down), j = up !== undefined ? i - 1 : i + 1;
    await busy(e.target, async () => { await swapOrder(R.table, rows[i], rows[j]); resourceList(view, kind); });
  });
}

async function resourceEdit(view, kind, id) {
  view = fresh(view);
  const R = RESOURCES[kind];
  const isNew = id === "new";
  let row = isNew ? { status: "draft", currency: "NPR" } : await db.get(R.table, { id: `eq.${id}` });
  if (!row) throw new Error(`This ${R.noun} no longer exists.`);
  if (kind === "courses" && !isNew) row.modules = (await db.list("course_modules", { course_id: `eq.${id}`, order: "sort_order.asc" })).map((m) => ({ title: m.title, topics: m.topics }));
  const form = buildForm(R.fields, row, ctxRef);
  view.innerHTML = `${liveNote}${reviewBar(row)}<div class="card"><a href="#/${kind}" class="back">← All ${R.noun}s</a>
    <h2>${isNew ? `New ${R.noun}` : esc(row.title)}</h2><div class="slot"></div>
    <div class="row between sticky-actions">
      ${isNew ? "<span></span>" : `<button class="btn danger ghost" id="del">Delete</button>`}
      <div class="row">${!isNew && row.status === "published" && kind === "courses" ? `<a class="btn ghost" href="/course.html?id=${esc(row.slug)}" target="_blank" rel="noopener">View on site ↗</a>` : ""}
      <button class="btn primary" id="save">Save</button></div></div></div>`;
  $(".slot", view).append(form.el);

  $("#save", view).addEventListener("click", (e) => busy(e.currentTarget, async () => {
    const v = form.read();
    const modules = v.modules; delete v.modules;
    v.needs_review = reviewedValue(row, view);
    if (isNew) {
      const max = (await db.list(R.table, { select: "sort_order", order: "sort_order.desc", limit: 1 }))[0]?.sort_order || 0;
      [row] = await db.insert(R.table, { ...v, sort_order: max + 1 });
    } else [row] = await db.update(R.table, { id: `eq.${row.id}` }, v);
    if (modules) {
      await db.remove("course_modules", { course_id: `eq.${row.id}` });
      if (modules.length) await db.insert("course_modules", modules.map((m, i) => ({ course_id: row.id, title: m.title || `Module ${i + 1}`, topics: m.topics || [], sort_order: i + 1 })));
    }
    toast("Saved");
    if (isNew) go(`#/${kind}/${row.id}`); else resourceEdit(view, kind, row.id);
  }));
  $("#del", view)?.addEventListener("click", async (e) => {
    if (!(await confirmBox(`Delete “${row.title}”? This can't be undone. Tip: set the status to Archived instead to hide it but keep it.`))) return;
    await busy(e.target, async () => { await db.remove(R.table, { id: `eq.${row.id}` }); toast("Deleted"); go(`#/${kind}`); });
  });
}

const courses = (view, [id]) => (id ? resourceEdit(view, "courses", id) : resourceList(view, "courses"));
const consultations = (view, [id]) => (id ? resourceEdit(view, "consultations", id) : resourceList(view, "consultations"));

// =====================================================================
// Blog
// =====================================================================
/** Remove tags that no article uses any more. */
async function pruneTags() {
  const tags = await db.list("blog_tags", { select: "id,blog_post_tags(post_id)" });
  const unused = tags.filter((t) => !t.blog_post_tags?.length).map((t) => t.id);
  if (unused.length) await db.remove("blog_tags", { id: `in.(${unused.join(",")})` });
}

const POST_STATUS = [["draft", "Draft (hidden)"], ["scheduled", "Scheduled (goes live at the date below)"], ["published", "Published"], ["archived", "Archived (hidden)"]];

async function blog(view, [id]) {
  view = fresh(view);
  if (id) return postEdit(view, id);
  const [posts, cats] = await Promise.all([
    db.list("blog_posts", { select: "id,title,slug,status,published_at,is_featured,category_id", order: "published_at.desc.nullsfirst,created_at.desc" }),
    db.list("blog_categories", { order: "sort_order.asc,name.asc" }),
  ]);
  const catName = (cid) => cats.find((c) => c.id === cid)?.name || "—";
  view.innerHTML = `${liveNote}<div class="two wide-left">
    <div class="card"><div class="row between"><h2>Articles</h2><a class="btn primary" href="#/blog/new">+ New article</a></div>
      ${posts.length ? `<table class="table"><thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Date</th><th></th></tr></thead><tbody>
      ${posts.map((p) => `<tr><td><strong>${esc(p.title)}</strong>${p.is_featured ? " " + chip("featured", "info") : ""}</td><td>${esc(catName(p.category_id))}</td>
        <td>${statusChip(p.status)}</td><td class="muted">${fmtDate(p.published_at)}</td><td class="actions"><a class="btn ghost sm" href="#/blog/${p.id}">Edit</a></td></tr>`).join("")}
      </tbody></table>` : `<p class="muted">No articles yet.</p>`}</div>
    <div class="card"><h2>Categories</h2>
      <ul class="plain">${cats.map((c) => `<li class="row between"><span>${esc(c.name)}</span><span>
        <button class="link" data-ren="${c.id}">Rename</button> · <button class="link danger" data-delcat="${c.id}">Delete</button></span></li>`).join("") || `<li class="muted">None yet</li>`}</ul>
      <form id="addcat" class="row"><input name="name" placeholder="New category" maxlength="60" required><button class="btn ghost sm">Add</button></form></div></div>`;

  $("#addcat", view).addEventListener("submit", (e) => { e.preventDefault(); const name = e.target.name.value.trim();
    busy(e.submitter, async () => { await db.insert("blog_categories", { name, slug: slugify(name), sort_order: cats.length + 1 }); toast("Category added"); blog(view, []); }); });
  view.addEventListener("click", async (e) => {
    const ren = e.target.dataset.ren, del = e.target.dataset.delcat;
    if (ren) { const c = cats.find((x) => x.id === ren); const name = prompt("New name:", c.name)?.trim();
      if (name) await busy(null, async () => { await db.update("blog_categories", { id: `eq.${ren}` }, { name }); blog(view, []); }); }
    if (del && (await confirmBox("Delete this category? Its articles will be kept, just without a category."))) {
      await busy(null, async () => { await db.remove("blog_categories", { id: `eq.${del}` }); toast("Category deleted"); blog(view, []); });
    }
  });
}

async function postEdit(view, id) {
  view = fresh(view);
  const isNew = id === "new";
  const [cats, row, tagRows] = await Promise.all([
    db.list("blog_categories", { order: "sort_order.asc,name.asc" }),
    isNew ? { status: "draft" } : db.get("blog_posts", { id: `eq.${id}` }),
    isNew ? [] : db.list("blog_post_tags", { select: "blog_tags(name)", post_id: `eq.${id}` }),
  ]);
  if (!row) throw new Error("This article no longer exists.");
  row.tags = tagRows.map((t) => t.blog_tags?.name).filter(Boolean).join(", ");
  const form = buildForm([
    { name: "title", label: "Title", required: true, max: 200, full: true },
    { name: "slug", label: "Web address (slug)", type: "slug", required: true },
    { name: "category_id", label: "Category", type: "select", nullable: true, options: [["", "— None —"], ...cats.map((c) => [c.id, c.name])] },
    { name: "excerpt", label: "Short excerpt (article cards)", type: "textarea", max: 400, rows: 2 },
    { name: "content_html", label: "Article", type: "html" },
    { name: "featured_image_id", label: "Featured image", type: "image" },
    { name: "tags", label: "Tags (comma separated)", placeholder: "e.g. houses, beginners" },
    { name: "status", label: "Status", type: "select", options: POST_STATUS },
    { name: "published_at", label: "Publish date & time", type: "datetime", help: "Leave empty to use the moment you publish." },
    { name: "is_featured", label: "Featured", type: "bool", on: "Highlight on the homepage" },
    { name: "seo_title", label: "Google title (optional)", max: 70 },
    { name: "seo_description", label: "Google description (optional)", type: "textarea", max: 170, rows: 2 },
  ], row, ctxRef);
  view.innerHTML = `${liveNote}<div class="card"><a href="#/blog" class="back">← All articles</a><h2>${isNew ? "New article" : esc(row.title)}</h2><div class="slot"></div>
    <div class="row between sticky-actions">${isNew ? "<span></span>" : `<button class="btn danger ghost" id="del">Delete</button>`}
    <button class="btn primary" id="save">Save</button></div></div>`;
  $(".slot", view).append(form.el);

  $("#save", view).addEventListener("click", (e) => busy(e.currentTarget, async () => {
    const v = form.read();
    const tags = [...new Set(v.tags.split(",").map((t) => t.trim()).filter(Boolean))].slice(0, 20); delete v.tags;
    if (v.status === "published" && !v.published_at) v.published_at = new Date().toISOString();
    if (v.status === "scheduled") {
      if (!v.published_at) throw new Error("Choose the date and time the article should go live.");
      if (new Date(v.published_at) <= new Date()) throw new Error("A scheduled date must be in the future. To publish now, choose “Published”.");
    }
    let saved;
    if (isNew) [saved] = await db.insert("blog_posts", { ...v, author_id: ctxRef.profile.id });
    else [saved] = await db.update("blog_posts", { id: `eq.${row.id}` }, v);
    // tags
    await db.remove("blog_post_tags", { post_id: `eq.${saved.id}` });
    if (tags.length) {
      const tagSaved = await db.upsert("blog_tags", tags.map((name) => ({ name, slug: slugify(name) || "tag" })), "slug");
      await db.insert("blog_post_tags", tagSaved.map((t) => ({ post_id: saved.id, tag_id: t.id })));
    }
    toast("Saved");
    await pruneTags().catch(() => {});
    if (isNew) go(`#/blog/${saved.id}`); else postEdit(view, saved.id);
  }));
  $("#del", view)?.addEventListener("click", async (e) => {
    if (!(await confirmBox(`Delete “${row.title}”? This can't be undone. Tip: choose Archived to hide it instead.`))) return;
    await busy(e.target, async () => { await db.remove("blog_posts", { id: `eq.${row.id}` }); await pruneTags().catch(() => {}); toast("Deleted"); go("#/blog"); });
  });
}

// =====================================================================
// FAQ
// =====================================================================
async function faq(view) {
  view = fresh(view);
  const rows = await normaliseOrder("faqs", await db.list("faqs", { order: "sort_order.asc,created_at.asc" }));
  view.innerHTML = `${liveNote}<div class="card"><div class="row between"><p class="muted">Questions appear in this order. “Homepage” ones also show on the homepage.</p>
    <button class="btn primary" id="add">+ New question</button></div><div class="faq-list"></div></div>`;
  const list = $(".faq-list", view);
  const card = (f, i) => h(`<details class="faq-item" ${f.id ? "" : "open"} data-i="${i}">
    <summary><span>${esc(f.question || "New question")}</span>
      <span class="row">${f.is_published === false ? chip("hidden", "muted") : ""}${f.show_on_home ? chip("homepage", "info") : ""}</span></summary>
    <label>Question<input name="question" value="${esc(f.question || "")}" maxlength="400" required></label>
    <label>Answer<textarea name="answer" rows="4" maxlength="4000" required>${esc(f.answer || "")}</textarea></label>
    <div class="row between wrap">
      <div class="row"><label class="switch"><input type="checkbox" name="is_published" ${f.is_published !== false ? "checked" : ""}><span></span> Published</label>
      <label class="switch"><input type="checkbox" name="show_on_home" ${f.show_on_home ? "checked" : ""}><span></span> Show on homepage</label></div>
      <div class="row">${f.id ? `<button class="icon" data-a="up" title="Move up">↑</button><button class="icon" data-a="down" title="Move down">↓</button>
        <button class="btn danger ghost sm" data-a="del">Delete</button>` : ""}<button class="btn primary sm" data-a="save">Save</button></div></div></details>`);
  rows.forEach((f, i) => list.append(card(f, i)));
  $("#add", view).addEventListener("click", () => list.prepend(card({}, -1)));
  list.addEventListener("click", async (e) => {
    const a = e.target.dataset.a; if (!a) return;
    const el = e.target.closest(".faq-item"); const i = Number(el.dataset.i); const f = rows[i] || {};
    if (a === "save") {
      const q = $("[name=question]", el), an = $("[name=answer]", el);
      if (!q.reportValidity() || !an.reportValidity()) return;
      const v = { question: q.value.trim(), answer: an.value.trim(), is_published: $("[name=is_published]", el).checked, show_on_home: $("[name=show_on_home]", el).checked };
      await busy(e.target, async () => {
        if (f.id) await db.update("faqs", { id: `eq.${f.id}` }, v);
        else await db.insert("faqs", { ...v, sort_order: 0 });
        toast("Saved"); faq(view, []);
      });
    }
    if (a === "del" && (await confirmBox("Delete this question?"))) await busy(e.target, async () => { await db.remove("faqs", { id: `eq.${f.id}` }); toast("Deleted"); faq(view, []); });
    if (a === "up" && rows[i - 1]) await busy(e.target, async () => { await swapOrder("faqs", f, rows[i - 1]); faq(view, []); });
    if (a === "down" && rows[i + 1]) await busy(e.target, async () => { await swapOrder("faqs", f, rows[i + 1]); faq(view, []); });
  });
}

// =====================================================================
// Reviews
// =====================================================================
async function reviews(view, _rest, _ctx, state = { tab: "pending", rating: "", q: "" }) {
  view = fresh(view);
  const params = { order: "created_at.desc", limit: 100 };
  if (state.tab !== "all") params.status = `eq.${state.tab}`;
  if (state.rating) params.rating = `eq.${state.rating}`;
  if (state.q) params.search = `wfts(simple).${state.q}`;
  const rows = await db.list("reviews", params);
  view.innerHTML = `<div class="card">
    <div class="tabs">${["pending", "approved", "rejected", "all"].map((t) => `<button class="tab ${state.tab === t ? "on" : ""}" data-tab="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join("")}</div>
    <form class="row filters" id="rf"><select name="rating"><option value="">Any rating</option>${[5, 4, 3, 2, 1].map((n) => `<option ${String(n) === state.rating ? "selected" : ""}>${n}</option>`).join("")}</select>
      <input name="q" type="search" placeholder="Search name or text" value="${esc(state.q)}"><button class="btn ghost sm">Filter</button></form>
    <div class="review-list">${rows.length ? rows.map((r) => `<article class="review" data-id="${r.id}">
      <header class="row between wrap"><div>${stars(r.rating)} <strong>${esc(r.customer_name)}</strong> · ${esc(r.subject_label)}</div>
        <div class="row">${statusChip(r.status)}${r.is_featured ? chip("featured", "info") : ""}<span class="muted small">${fmtDate(r.created_at, true)}</span></div></header>
      <p>${esc(r.body)}</p>
      ${r.photo_path ? `<div class="review-photo"><img data-photo="${esc(r.photo_path)}" alt="Photo sent by ${esc(r.customer_name)}">
        <span class="muted small">${r.public_photo_url ? "Photo is shown on the website" : r.status === "approved" ? "Photo is hidden on the website" : "Photo will be shown on the website when approved"}</span></div>` : ""}
      <div class="muted small">${r.email ? `Email: ${esc(r.email)}` : "No email given"}</div>
      <div class="row wrap actions">
        ${r.status !== "approved" ? `<button class="btn primary sm" data-a="approved">Approve</button>` : ""}
        ${r.status !== "rejected" ? `<button class="btn ghost sm" data-a="rejected">Reject</button>` : ""}
        ${r.status === "approved" ? `<button class="btn ghost sm" data-a="feature">${r.is_featured ? "Unfeature" : "Feature on homepage"}</button>` : ""}
        ${r.status === "approved" && r.photo_path ? `<button class="btn ghost sm" data-a="${r.public_photo_url ? "hidephoto" : "showphoto"}">${r.public_photo_url ? "Hide photo" : "Show photo"}</button>` : ""}
        <button class="btn danger ghost sm" data-a="del">Delete</button></div></article>`).join("")
      : `<p class="muted">No reviews here yet. Reviews submitted on the website's Reviews page appear here for you to approve. Only real reviews from students will ever appear.</p>`}</div></div>`;
  // private photos: show through short-lived signed links (admins only)
  $$("img[data-photo]", view).forEach(async (img) => { img.src = (await signedUrl("review-uploads", img.dataset.photo)) || ""; });
  const again = () => reviews(view, _rest, _ctx, state);
  $$("[data-tab]", view).forEach((b) => b.addEventListener("click", () => { state.tab = b.dataset.tab; again(); }));
  $("#rf", view).addEventListener("submit", (e) => { e.preventDefault(); state.rating = e.target.rating.value; state.q = e.target.q.value.trim().replace(/[(),.]/g, " "); again(); });
  $(".review-list", view).addEventListener("click", async (e) => {
    const a = e.target.dataset.a; if (!a) return;
    const id = e.target.closest(".review").dataset.id; const r = rows.find((x) => x.id === id);
    if (a === "del") { if (!(await confirmBox(`Delete the review from ${r.customer_name}? This can't be undone.`))) return;
      return busy(e.target, async () => {
        await db.remove("reviews", { id: `eq.${id}` });
        await unpublishPhoto(r);
        if (r.photo_path) await removeFile("review-uploads", r.photo_path).catch(() => {});
        toast("Review deleted"); refreshBadges(); again();
      }); }
    await busy(e.target, async () => {
      if (a === "feature") await db.update("reviews", { id: `eq.${id}` }, { is_featured: !r.is_featured });
      else if (a === "showphoto") await publishPhoto(r);
      else if (a === "hidephoto") { await unpublishPhoto(r); await db.update("reviews", { id: `eq.${id}` }, { public_photo_url: null }); }
      else {
        // approve → copy the photo to public storage; reject → take it down again
        const patch = { status: a };
        if (a !== "approved" && r.public_photo_url) { await unpublishPhoto(r); patch.public_photo_url = null; }
        await db.update("reviews", { id: `eq.${id}` }, patch);
        if (a === "approved" && r.photo_path && !r.public_photo_url) await publishPhoto(r);
      }
      toast(a === "approved" ? "Review approved. It's now on the website." : a === "rejected" ? "Review rejected" : "Review updated");
      refreshBadges(); again();
    });
  });
}

/** Copy a customer's private photo into the public media bucket. */
async function publishPhoto(r) {
  const blob = await downloadFile("review-uploads", r.photo_path);
  const path = `reviews/${r.id}.${r.photo_path.split(".").pop()}`;
  await removeFile("media", path).catch(() => {});
  await uploadFile("media", path, blob, 3600); // short cache so hiding a photo takes effect quickly
  await db.update("reviews", { id: `eq.${r.id}` }, { public_photo_url: `${publicUrl(path)}?v=${Date.now().toString(36)}` });
}
/** Remove the public copy of a review photo (the private original is kept). */
async function unpublishPhoto(r) {
  if (!r.public_photo_url) return;
  const path = decodeURIComponent(new URL(r.public_photo_url).pathname.split("/object/public/media/")[1] || "");
  if (path.startsWith("reviews/")) await removeFile("media", path).catch(() => {});
}

// =====================================================================
// Enquiries
// =====================================================================
const TYPE_LABEL = { contact: "Contact", course_enrolment: "Course enrolment", consultation: "Consultation", compatibility: "Compatibility" };
const ENQ_STATUS = [["new", "New"], ["contacted", "Contacted"], ["in_progress", "In progress"], ["completed", "Completed"]];

async function enquiries(view, [id], _ctx, state = { type: "", status: "", q: "" }) {
  view = fresh(view);
  if (id) return enquiryDetail(view, id);
  const params = { order: "created_at.desc", limit: 200 };
  if (state.type) params.type = `eq.${state.type}`;
  if (state.status) params.status = `eq.${state.status}`;
  if (state.q) params.search = `wfts(simple).${state.q}`;
  const rows = await db.list("enquiries", params);
  view.innerHTML = `<div class="card">
    <form class="row filters wrap" id="ef">
      <select name="type"><option value="">All types</option>${Object.entries(TYPE_LABEL).map(([k, l]) => `<option value="${k}" ${state.type === k ? "selected" : ""}>${l}</option>`).join("")}</select>
      <select name="status"><option value="">Any status</option>${ENQ_STATUS.map(([k, l]) => `<option value="${k}" ${state.status === k ? "selected" : ""}>${l}</option>`).join("")}</select>
      <input name="q" type="search" placeholder="Search name, phone, email, message" value="${esc(state.q)}">
      <button class="btn ghost sm">Filter</button><button type="button" class="btn ghost sm" id="csv" ${rows.length ? "" : "disabled"}>Download CSV</button></form>
    ${rows.length ? `<table class="table"><thead><tr><th>Name</th><th>Type</th><th>About</th><th>Status</th><th>Received</th></tr></thead><tbody>
      ${rows.map((e) => `<tr class="click" data-href="#/enquiries/${e.id}"><td><strong>${esc(e.name)}</strong><div class="muted small">${esc(e.phone || e.email || "")}</div></td>
        <td>${esc(TYPE_LABEL[e.type])}</td><td>${esc(e.subject_label || e.topic || "—")}</td><td>${statusChip(e.status)}</td><td class="muted">${fmtDate(e.created_at, true)}</td></tr>`).join("")}
      </tbody></table>` : `<p class="muted">No enquiries found. Messages sent from the Contact and Consultation forms appear here, including ones also sent on WhatsApp.</p>`}</div>`;
  $("#ef", view).addEventListener("submit", (e) => { e.preventDefault(); const f = e.target;
    enquiries(view, [], _ctx, { type: f.type.value, status: f.status.value, q: f.q.value.trim().replace(/[(),.]/g, " ") }); });
  view.querySelector("tbody")?.addEventListener("click", (e) => { const tr = e.target.closest("[data-href]"); if (tr) go(tr.dataset.href); });
  $("#csv", view).addEventListener("click", () => downloadCsv(rows));
}

function downloadCsv(rows) {
  const cols = ["created_at", "type", "status", "name", "phone", "email", "subject_label", "topic", "message", "birth_date", "birth_time", "birth_place",
    "partner_name", "partner_birth_date", "partner_birth_time", "partner_birth_place"];
  const cell = (v) => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }; // blocks spreadsheet formulas
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n");
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" })), download: `enquiries-${new Date().toISOString().slice(0, 10)}.csv` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function enquiryDetail(view, id) {
  view = fresh(view);
  const [e, notes] = await Promise.all([
    db.get("enquiries", { id: `eq.${id}` }),
    db.list("enquiry_notes", { select: "*,admin_profiles(full_name)", enquiry_id: `eq.${id}`, order: "created_at.asc" }),
  ]);
  if (!e) throw new Error("This enquiry no longer exists.");
  // WhatsApp needs the country code: add Nepal's 977 to local 10-digit mobile numbers (97…/98…).
  let phoneDigits = (e.phone || "").replace(/\D/g, "");
  if (/^9[78]\d{8}$/.test(phoneDigits)) phoneDigits = "977" + phoneDigits;
  const hhmm = (t) => (t ? t.slice(0, 5) : "");
  const field = (label, v) => (v ? `<div><dt>${esc(label)}</dt><dd>${esc(v)}</dd></div>` : "");
  view.innerHTML = `<div class="two wide-left">
    <div class="card"><a href="#/enquiries" class="back">← All enquiries</a>
      <h2>${esc(e.name)} ${chip(TYPE_LABEL[e.type])}</h2>
      <div class="row wrap">${phoneDigits ? `<a class="btn wa sm" target="_blank" rel="noopener" href="https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Namaste ${e.name}, thank you for contacting Dirghayu Astro.`)}">Reply on WhatsApp</a>` : ""}
        ${e.email ? `<a class="btn ghost sm" href="mailto:${esc(e.email)}?subject=${encodeURIComponent("Your enquiry to Dirghayu Astro")}">Reply by email</a>` : ""}</div>
      <dl class="facts">${field("Phone", e.phone)}${field("Email", e.email)}${field("About", e.subject_label)}${field("Topic", e.topic)}
        ${field("Received", fmtDate(e.created_at, true))}${field("From page", e.source_page)}</dl>
      ${e.message ? `<h3>Message</h3><p class="pre">${esc(e.message)}</p>` : ""}
      ${e.birth_date ? `<h3>Birth details</h3><dl class="facts">${field("Date", e.birth_date)}${field("Time", hhmm(e.birth_time))}${field("Place", e.birth_place)}</dl>` : ""}
      ${e.partner_name ? `<h3>Partner</h3><dl class="facts">${field("Name", e.partner_name)}${field("Date", e.partner_birth_date)}${field("Time", hhmm(e.partner_birth_time))}${field("Place", e.partner_birth_place)}</dl>` : ""}
      ${ctxRef.isOwner ? `<div class="row end"><button class="btn danger ghost sm" id="del">Delete enquiry</button></div>` : ""}
    </div>
    <div class="card"><h2>Status</h2>
      <select id="status">${ENQ_STATUS.map(([k, l]) => `<option value="${k}" ${e.status === k ? "selected" : ""}>${l}</option>`).join("")}</select>
      <h2>Internal notes</h2><p class="muted small">Only admins can see these.</p>
      <ol class="notes">${notes.map((n) => `<li><p class="pre">${esc(n.note)}</p><span class="muted small">${esc(n.admin_profiles?.full_name || "Admin")} · ${fmtDate(n.created_at, true)}</span></li>`).join("") || `<li class="muted">No notes yet.</li>`}</ol>
      <form id="note"><textarea name="note" rows="3" maxlength="4000" required placeholder="Add a note, e.g. Called, will pay on Friday"></textarea>
      <div class="row end"><button class="btn primary sm">Add note</button></div></form></div></div>`;
  $("#status", view).addEventListener("change", (ev) => busy(null, async () => {
    await db.update("enquiries", { id: `eq.${id}` }, { status: ev.target.value }); toast("Status updated"); refreshBadges();
  }));
  $("#note", view).addEventListener("submit", (ev) => { ev.preventDefault();
    busy(ev.submitter, async () => { await db.insert("enquiry_notes", { enquiry_id: id, author_id: ctxRef.profile.id, note: ev.target.note.value.trim() }); toast("Note added"); enquiryDetail(view, id); }); });
  $("#del", view)?.addEventListener("click", async (ev) => {
    if (!(await confirmBox(`Delete the enquiry from ${e.name}, including its notes and birth details? This can't be undone.`))) return;
    await busy(ev.target, async () => { await db.remove("enquiries", { id: `eq.${id}` }); toast("Enquiry deleted"); refreshBadges(); go("#/enquiries"); });
  });
}

// =====================================================================
// Media
// =====================================================================
async function media(view) {
  view = fresh(view);
  const rows = await db.list("media_assets", { order: "created_at.desc" });
  view.innerHTML = `<div class="card">
    <label class="upload-drop" id="drop">Click to upload images, or drag them here<br><small class="muted">JPEG, PNG or WebP. Large photos are resized to 1600 px and saved as WebP.</small>
      <input type="file" accept="image/*" multiple hidden></label>
    <div class="media-grid">${rows.length ? rows.map((m) => `<figure class="media-card" data-id="${m.id}">
      <img src="${publicUrl(m.path)}" alt="${esc(m.alt_text)}" loading="lazy">
      <figcaption><input value="${esc(m.alt_text)}" maxlength="300" placeholder="Describe this image" data-alt>
        <span class="muted small">${m.width ? `${m.width}×${m.height} · ` : ""}${Math.round(m.size_bytes / 1024)} KB</span>
        <span class="row"><button class="link" data-a="copy">Copy link</button> · <button class="link danger" data-a="del">Delete</button></span></figcaption></figure>`).join("")
      : `<p class="muted">No images yet.</p>`}</div></div>`;
  const drop = $("#drop", view), input = $("input[type=file]", drop);
  const upload = async (files) => {
    drop.classList.add("busy");
    let ok = 0;
    for (const f of files) { try { await uploadMedia(f, "", ctxRef.profile.id); ok++; } catch (e) { toast(`${f.name}: ${e.message}`, "bad"); } }
    drop.classList.remove("busy");
    if (ok) { toast(`${ok} image${ok > 1 ? "s" : ""} uploaded. Add a short description to each.`); media(view); }
  };
  input.addEventListener("change", () => upload([...input.files]));
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); upload([...e.dataTransfer.files]); });
  view.addEventListener("change", (e) => {
    if (!e.target.matches("[data-alt]")) return;
    const id = e.target.closest(".media-card").dataset.id;
    busy(null, async () => { await db.update("media_assets", { id: `eq.${id}` }, { alt_text: e.target.value.trim() }); toast("Description saved"); });
  });
  view.addEventListener("click", async (e) => {
    const a = e.target.dataset.a; if (!a) return;
    const m = rows.find((x) => x.id === e.target.closest(".media-card").dataset.id);
    if (a === "copy") { await navigator.clipboard.writeText(publicUrl(m.path)).then(() => toast("Link copied"), () => prompt("Copy this link:", publicUrl(m.path))); }
    if (a === "del" && (await confirmBox("Delete this image? If it's used on a page, you'll need to remove it there first."))) {
      await busy(e.target, async () => {
        await db.remove("media_assets", { id: `eq.${m.id}` });   // blocked by the database if the image is in use
        await removeFile("media", m.path).catch(() => {});
        toast("Image deleted"); media(view);
      });
    }
  });
}

// =====================================================================
// Settings
// =====================================================================
async function settings(view) {
  view = fresh(view);
  const owner = ctxRef.isOwner;
  const [s, admins] = await Promise.all([
    db.get("site_settings", { id: "eq.1" }),
    owner ? db.list("admin_profiles", { order: "created_at.asc" }) : [],
  ]);
  view.innerHTML = `${owner ? `${liveNote}${reviewBar(s)}<div class="card"><h2>Business details</h2><div class="slot"></div>
      <div class="row end"><button class="btn primary" id="save">Save</button></div></div>` : ""}
    <div class="two">
      <div class="card"><h2>My password</h2>
        <form id="pw"><label>New password<input name="p1" type="password" minlength="10" autocomplete="new-password" required></label>
        <label>Repeat new password<input name="p2" type="password" minlength="10" autocomplete="new-password" required></label>
        <div class="row end"><button class="btn primary sm">Change password</button></div></form></div>
      ${owner ? `<div class="card"><h2>Admins</h2><ul class="plain">${admins.map((a) => `<li class="row between"><span>${esc(a.full_name)}</span>
        <span>${chip(a.role)}${a.is_active ? "" : chip("inactive", "muted")}</span></li>`).join("")}</ul>
        <p class="muted small">To add another admin, create the user in Supabase (Authentication → Users), then ask Claude to give them access. Inviting admins from here comes later.</p></div>` : ""}
    </div>`;
  if (owner) {
    const form = buildForm([
      { name: "brand", label: "Business name", required: true, max: 80 },
      { name: "tagline", label: "Tagline", max: 160 },
      { name: "description", label: "Description (Google and social sharing)", type: "textarea", max: 400, rows: 2 },
      { name: "whatsapp", label: "WhatsApp number (digits only, with country code)", max: 15, placeholder: "9779800000000" },
      { name: "whatsapp_display", label: "WhatsApp number as shown", max: 40, placeholder: "+977 980 000 0000" },
      { name: "email", label: "Email", type: "email" },
      { name: "location", label: "Location", max: 160 },
      { name: "hours", label: "Opening hours", max: 160 },
      { name: "social", label: "Social links", type: "items", itemLabel: "link", fields: [{ name: "name", label: "Name (e.g. YouTube)" }, { name: "url", label: "Full link", type: "url" }] },
      { name: "default_og_image_id", label: "Default sharing image", type: "image" },
      { name: "copyright_from", label: "Copyright from year", type: "number", min: 2000, nullable: true },
    ], s, ctxRef);
    $(".slot", view).append(form.el);
    const wa = $$("input", form.el).find((i) => i.id.startsWith("f_whatsapp_"));
    wa.pattern = "[0-9]{0,15}"; wa.title = "Digits only, e.g. 9779812345678";
    $("#save", view).addEventListener("click", (e) => busy(e.currentTarget, async () => {
      const v = form.read(); v.needs_review = reviewedValue(s, view);
      if (v.social.some((x) => x.url && !/^https:\/\//.test(x.url))) throw new Error("Social links must start with https://");
      await db.update("site_settings", { id: "eq.1" }, v); toast("Saved"); settings(view);
    }));
  }
  $("#pw", view).addEventListener("submit", (e) => { e.preventDefault(); const f = e.target;
    if (f.p1.value !== f.p2.value) { toast("The two passwords don't match.", "bad"); return; }
    busy(e.submitter, async () => { await updatePassword(f.p1.value); f.reset(); toast("Password changed"); }); });
}

// ---------- registry ----------
let ctxRef = null;
const withCtx = (fn) => (view, rest, ctx) => { ctxRef = ctx; return fn(view, rest, ctx); };
export const VIEWS = Object.fromEntries(Object.entries({
  dashboard, homepage, about, courses, consultations, blog, reviews, faq, enquiries, media, settings,
}).map(([k, fn]) => [k, withCtx(fn)]));
