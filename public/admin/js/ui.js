// Dirghayu Admin — UI helpers and a small form builder.
import { db, uploadFile, publicUrl } from "./api.js";

export const esc = (s = "") => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const slugify = (s = "") => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);

export function h(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export const fmtDate = (d, withTime = false) => d ? new Date(d).toLocaleString("en-GB", {
  day: "numeric", month: "short", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
}) : "—";

export const stars = (n) => `<span class="stars" aria-label="${n} out of 5">${"★".repeat(n)}${"☆".repeat(5 - n)}</span>`;

export const chip = (text, tone = "") => `<span class="chip ${tone}">${esc(text)}</span>`;
export const statusChip = (s) => chip(s.replace(/_/g, " "), {
  published: "ok", approved: "ok", completed: "ok",
  draft: "muted", archived: "muted", rejected: "bad",
  scheduled: "info", pending: "warn", new: "warn", contacted: "info", in_progress: "info",
}[s] || "");

// ---------- feedback ----------
export function toast(message, tone = "ok") {
  const box = $("#toasts");
  const el = h(`<div class="toast ${tone}" role="status">${esc(message)}</div>`);
  box.append(el);
  setTimeout(() => el.classList.add("out"), tone === "bad" ? 6000 : 3000);
  setTimeout(() => el.remove(), tone === "bad" ? 6500 : 3500);
}

export function confirmBox(message, { confirmLabel = "Delete", danger = true } = {}) {
  return new Promise((resolve) => {
    const dlg = h(`<dialog class="modal small">
      <p>${esc(message)}</p>
      <div class="row end"><button class="btn ghost" value="no">Cancel</button>
      <button class="btn ${danger ? "danger" : "primary"}" value="yes">${esc(confirmLabel)}</button></div></dialog>`);
    document.body.append(dlg);
    let done = false;
    const finish = (yes) => { if (done) return; done = true; resolve(yes); if (dlg.open) dlg.close(); dlg.remove(); };
    // Decide on the click itself; don't wait for the dialog's "close" event (it can be delayed).
    dlg.addEventListener("click", (e) => { const v = e.target.closest("button")?.value; if (v) finish(v === "yes"); });
    dlg.addEventListener("cancel", () => finish(false));   // Esc key
    dlg.addEventListener("close", () => finish(false));
    dlg.showModal();
    dlg.querySelector("[value=no]").focus();                // safe default
  });
}

/** Run an async action with a busy button and error toast. */
export async function busy(btn, fn) {
  const label = btn?.innerHTML;
  if (btn) { btn.disabled = true; btn.innerHTML = `<span class="spin"></span>${label}`; }
  try { return await fn(); }
  catch (e) { toast(e.message || "Something went wrong.", "bad"); console.error(e); return undefined; }
  finally { if (btn) { btn.disabled = false; btn.innerHTML = label; } }
}

// ---------- HTML sanitiser (for article content) ----------
const ALLOWED = { P: [], H2: [], H3: [], H4: [], STRONG: [], B: [], EM: [], I: [], U: [], UL: [], OL: [], LI: [],
  BLOCKQUOTE: [], BR: [], CODE: [], A: ["href"], IMG: ["src", "alt"], FIGURE: [], FIGCAPTION: [] };
export function sanitize(html) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const walk = (node) => {
    for (const el of [...node.children]) {
      walk(el);
      if (!ALLOWED[el.tagName]) {
        if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED"].includes(el.tagName)) el.remove();
        else el.replaceWith(...el.childNodes);
        continue;
      }
      for (const a of [...el.attributes]) {
        const ok = ALLOWED[el.tagName].includes(a.name) && !/^\s*(javascript|data|vbscript):/i.test(a.value);
        if (!ok) el.removeAttribute(a.name);
      }
      if (el.tagName === "A") { el.setAttribute("rel", "noopener"); if (/^https?:/i.test(el.getAttribute("href") || "")) el.setAttribute("target", "_blank"); }
      if (el.tagName === "IMG") el.setAttribute("loading", "lazy");
    }
  };
  const root = doc.body.firstElementChild;
  walk(root);
  return root.innerHTML.replace(/<p>(\s|<br>)*<\/p>/g, "").trim();
}

// ---------- images ----------
/** Resize to max 1600px and convert to WebP (SVG/GIF are kept as they are). */
export async function prepareImage(file) {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  if (["image/svg+xml", "image/gif"].includes(file.type)) {
    if (file.size > 5 * 1024 * 1024) throw new Error("Images must be under 5 MB.");
    return { blob: file, width: null, height: null, ext: file.type === "image/gif" ? "gif" : "svg" };
  }
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), hgt = Math.round(bmp.height * scale);
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: hgt });
  canvas.getContext("2d").drawImage(bmp, 0, 0, w, hgt);
  const blob = await new Promise((r) => canvas.toBlob(r, "image/webp", 0.85));
  if (!blob || blob.type !== "image/webp") throw new Error("This browser could not convert the image. Try Chrome or Edge.");
  if (blob.size > 5 * 1024 * 1024) throw new Error("The image is still over 5 MB after resizing.");
  return { blob, width: w, height: hgt, ext: "webp" };
}

export async function uploadMedia(file, altText = "", userId = null) {
  const img = await prepareImage(file);
  const base = slugify(file.name.replace(/\.[^.]+$/, "")) || "image";
  const now = new Date();
  const path = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${base}-${Date.now().toString(36)}.${img.ext}`;
  await uploadFile("media", path, img.blob);
  const [row] = await db.insert("media_assets", {
    path, alt_text: altText.slice(0, 300), mime_type: img.blob.type, size_bytes: img.blob.size,
    width: img.width, height: img.height, uploaded_by: userId,
  });
  return row;
}

/** Media library picker. Resolves with a media_assets row, or null. */
export function pickImage(ctx) {
  return new Promise(async (resolve) => {
    const dlg = h(`<dialog class="modal wide">
      <div class="row between"><h2>Choose an image</h2><button class="btn ghost" value="cancel" aria-label="Close">✕</button></div>
      <label class="upload-drop">Upload a new image <input type="file" accept="image/*" hidden></label>
      <div class="media-grid picker"><p class="muted">Loading…</p></div></dialog>`);
    document.body.append(dlg);
    let done = false;
    const finish = (m) => { if (done) return; done = true; resolve(m); if (dlg.open) dlg.close(); dlg.remove(); };
    const grid = $(".media-grid", dlg);
    const render = (items) => {
      grid.innerHTML = items.length ? items.map((m) => `
        <button type="button" class="media-tile" data-id="${m.id}">
          <img src="${publicUrl(m.path)}" alt="${esc(m.alt_text)}" loading="lazy"><span>${esc(m.alt_text || m.path.split("/").pop())}</span>
        </button>`).join("") : `<p class="muted">No images yet. Upload one above.</p>`;
    };
    let items = await db.list("media_assets", { order: "created_at.desc" }).catch(() => []);
    render(items);
    grid.addEventListener("click", (e) => {
      const t = e.target.closest(".media-tile"); if (!t) return;
      finish(items.find((m) => m.id === t.dataset.id) || null);
    });
    $("input[type=file]", dlg).addEventListener("change", async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const alt = prompt("Describe the image in a few words (for accessibility and Google):", "") || "";
      const lab = $(".upload-drop", dlg); lab.classList.add("busy");
      try { const row = await uploadMedia(f, alt, ctx?.profile?.id); items = [row, ...items]; render(items); toast("Image uploaded"); }
      catch (err) { toast(err.message, "bad"); }
      finally { lab.classList.remove("busy"); e.target.value = ""; }
    });
    dlg.addEventListener("click", (e) => { if (e.target.closest("button")?.value === "cancel") finish(null); });
    dlg.addEventListener("cancel", () => finish(null));
    dlg.addEventListener("close", () => finish(null));
    dlg.showModal();
  });
}

// ---------- rich text editor ----------
function richEditor(value, ctx) {
  const el = h(`<div class="rte">
    <div class="rte-bar" role="toolbar">
      <button type="button" data-cmd="formatBlock" data-arg="H2" title="Heading">H2</button>
      <button type="button" data-cmd="formatBlock" data-arg="H3" title="Sub-heading">H3</button>
      <button type="button" data-cmd="formatBlock" data-arg="P" title="Paragraph">¶</button>
      <button type="button" data-cmd="bold" title="Bold"><b>B</b></button>
      <button type="button" data-cmd="italic" title="Italic"><i>I</i></button>
      <button type="button" data-cmd="insertUnorderedList" title="Bullet list">• List</button>
      <button type="button" data-cmd="insertOrderedList" title="Numbered list">1. List</button>
      <button type="button" data-cmd="formatBlock" data-arg="BLOCKQUOTE" title="Quote">❝</button>
      <button type="button" data-cmd="link" title="Link">Link</button>
      <button type="button" data-cmd="image" title="Image">Image</button>
      <button type="button" data-cmd="removeFormat" title="Clear formatting">Clear</button>
    </div>
    <div class="rte-body prose" contenteditable="true"></div></div>`);
  const body = $(".rte-body", el);
  body.innerHTML = sanitize(value || "<p></p>");
  $(".rte-bar", el).addEventListener("mousedown", (e) => e.preventDefault()); // keep selection
  $(".rte-bar", el).addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    body.focus();
    const { cmd, arg } = b.dataset;
    if (cmd === "link") {
      const url = prompt("Link address (https://… or a page like courses.html):", "https://");
      if (url && !/^\s*(javascript|data|vbscript):/i.test(url)) document.execCommand("createLink", false, url.trim());
    } else if (cmd === "image") {
      const sel = window.getSelection(); const range = sel.rangeCount ? sel.getRangeAt(0) : null;
      const m = await pickImage(ctx);
      if (m) { body.focus(); if (range) { sel.removeAllRanges(); sel.addRange(range); }
        document.execCommand("insertHTML", false, `<img src="${publicUrl(m.path)}" alt="${esc(m.alt_text)}">`); }
    } else document.execCommand(cmd, false, arg || null);
  });
  body.addEventListener("paste", (e) => {   // paste as clean HTML
    const html = e.clipboardData.getData("text/html");
    if (html) { e.preventDefault(); document.execCommand("insertHTML", false, sanitize(html)); }
  });
  return { el, read: () => sanitize(body.innerHTML) };
}

// ---------- form builder ----------
// Field: { name, label, type, help, required, max, options, fields (for items), full, needsReview }
// Types: text, textarea, number, bool, select, slug, list, items, html, image, datetime, email, url
export function buildForm(fields, values = {}, ctx = {}) {
  const form = h(`<div class="form-grid"></div>`);
  const readers = {};
  const flagged = new Set(values.needs_review || []);

  for (const f of fields) {
    const v = values[f.name];
    const id = `f_${f.name}_${Math.random().toString(36).slice(2, 7)}`;
    const wrap = h(`<div class="field ${f.full || ["textarea", "list", "items", "html"].includes(f.type) ? "full" : ""} ${flagged.has(f.name) ? "flag" : ""}">
      <label for="${id}">${esc(f.label)}${f.required ? ' <span class="req">*</span>' : ""}
      ${flagged.has(f.name) ? '<span class="chip warn" title="This was a placeholder value. Please check it.">Check this</span>' : ""}</label></div>`);
    const help = f.help ? h(`<small class="help">${esc(f.help)}</small>`) : null;
    let input;

    switch (f.type) {
      case "textarea":
        input = h(`<textarea id="${id}" rows="${f.rows || 4}" ${f.max ? `maxlength="${f.max}"` : ""}></textarea>`);
        input.value = v ?? ""; readers[f.name] = () => input.value.trim(); break;
      case "number":
        input = h(`<input id="${id}" type="number" step="${f.step || 1}" ${f.min !== undefined ? `min="${f.min}"` : ""} ${f.max !== undefined ? `max="${f.max}"` : ""}>`);
        input.value = v ?? f.default ?? "";
        readers[f.name] = () => (input.value === "" ? (f.nullable ? null : f.default ?? 0) : Number(input.value)); break;
      case "bool":
        input = h(`<label class="switch"><input id="${id}" type="checkbox"><span></span> ${esc(f.on || "Yes")}</label>`);
        $("input", input).checked = Boolean(v ?? f.default); readers[f.name] = () => $("input", input).checked;
        wrap.querySelector("label[for]").removeAttribute("for"); break;
      case "select":
        input = h(`<select id="${id}">${f.options.map(([val, lab]) => `<option value="${esc(val)}">${esc(lab)}</option>`).join("")}</select>`);
        input.value = v ?? f.options[0][0];
        readers[f.name] = () => (input.value === "" && f.nullable ? null : input.value); break;
      case "datetime": {
        input = h(`<input id="${id}" type="datetime-local">`);
        if (v) { const d = new Date(v); input.value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
        readers[f.name] = () => (input.value ? new Date(input.value).toISOString() : null); break;
      }
      case "list":
        input = h(`<textarea id="${id}" rows="${f.rows || 5}" placeholder="One item per line"></textarea>`);
        input.value = (v || []).join("\n");
        readers[f.name] = () => input.value.split("\n").map((s) => s.trim()).filter(Boolean); break;
      case "items": { const r = itemsEditor(f, v || []); input = r.el; readers[f.name] = r.read; break; }
      case "html": { const r = richEditor(v, ctx); input = r.el; readers[f.name] = r.read; break; }
      case "image": { const r = imageField(v, ctx); input = r.el; readers[f.name] = r.read; break; }
      default: {
        const type = { email: "email", url: "url" }[f.type] || "text";
        input = h(`<input id="${id}" type="${type}" ${f.max ? `maxlength="${f.max}"` : ""} ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ""}>`);
        input.value = v ?? "";
        readers[f.name] = () => input.value.trim();
        if (f.type === "slug") {
          input.pattern = "[a-z0-9]+(-[a-z0-9]+)*";
          input.dataset.slug = "1";
          input.dataset.auto = v ? "" : "1";
          input.addEventListener("input", () => { input.dataset.auto = ""; });
        }
      }
    }
    if (f.required && input.matches?.("input,textarea,select")) input.required = true;
    wrap.append(input); if (help) wrap.append(help);
    form.append(wrap);
  }

  // auto-fill the slug from the title for new items
  const title = $$("input", form).find((i) => i.id.startsWith("f_title_"));
  const slug = $("input[data-slug]", form);
  if (title && slug) title.addEventListener("input", () => { if (slug.dataset.auto) slug.value = slugify(title.value); });

  return {
    el: form,
    read() {
      const bad = $$("input,textarea,select", form).find((i) => !i.checkValidity());
      if (bad) { bad.reportValidity(); throw new Error("Please fix the highlighted field."); }
      const out = {};
      for (const f of fields) out[f.name] = readers[f.name]();
      return out;
    },
  };
}

function imageField(id, ctx) {
  let value = id || null;
  const el = h(`<div class="image-field"><div class="thumb"></div>
    <div class="row"><button type="button" class="btn ghost sm" data-a="pick">Choose image</button>
    <button type="button" class="btn ghost sm" data-a="clear">Remove</button></div></div>`);
  const show = async () => {
    const t = $(".thumb", el);
    if (!value) { t.innerHTML = `<span class="muted">No image</span>`; return; }
    const m = await db.get("media_assets", { id: `eq.${value}` }).catch(() => null);
    t.innerHTML = m ? `<img src="${publicUrl(m.path)}" alt="${esc(m.alt_text)}">` : `<span class="muted">Image not found</span>`;
  };
  el.addEventListener("click", async (e) => {
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (a === "pick") { const m = await pickImage(ctx); if (m) { value = m.id; show(); } }
    if (a === "clear") { value = null; show(); }
  });
  show();
  return { el, read: () => value };
}

function itemsEditor(f, items) {
  const el = h(`<div class="items"><div class="items-list"></div>
    <button type="button" class="btn ghost sm" data-a="add">+ Add ${esc(f.itemLabel || "item")}</button></div>`);
  const list = $(".items-list", el);
  const scalar = !f.fields; // items of plain strings
  const row = (item = scalar ? "" : {}) => {
    const r = h(`<div class="item-row"><div class="item-fields"></div>
      <div class="item-tools">
        <button type="button" class="icon" data-a="up" title="Move up">↑</button>
        <button type="button" class="icon" data-a="down" title="Move down">↓</button>
        <button type="button" class="icon danger" data-a="del" title="Remove">✕</button></div></div>`);
    const box = $(".item-fields", r);
    if (scalar) box.append(Object.assign(h(f.multiline ? `<textarea rows="4" data-k="_"></textarea>` : `<input type="text" data-k="_">`), { value: item ?? "" }));
    else for (const sf of f.fields) {
      const inp = sf.type === "textarea"
        ? h(`<textarea rows="${sf.rows || 2}" data-k="${sf.name}" placeholder="${esc(sf.label)}"></textarea>`)
        : sf.type === "list"
          ? h(`<textarea rows="3" data-k="${sf.name}" data-list="1" placeholder="${esc(sf.label)} — one per line"></textarea>`)
          : h(`<input type="${sf.type === "url" ? "url" : "text"}" data-k="${sf.name}" placeholder="${esc(sf.label)}">`);
      inp.value = sf.type === "list" ? (item[sf.name] || []).join("\n") : (item[sf.name] ?? "");
      box.append(h(`<label class="mini">${esc(sf.label)}</label>`), inp);
    }
    list.append(r);
  };
  items.forEach((i) => row(i));
  el.addEventListener("click", (e) => {
    const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
    const r = e.target.closest(".item-row");
    if (a === "add") row();
    if (a === "del") r.remove();
    if (a === "up" && r.previousElementSibling) r.previousElementSibling.before(r);
    if (a === "down" && r.nextElementSibling) r.nextElementSibling.after(r);
  });
  return {
    el,
    read: () => $$(".item-row", list).map((r) => {
      if (scalar) return $("[data-k]", r).value.trim();
      const o = {};
      for (const inp of $$("[data-k]", r)) o[inp.dataset.k] = inp.dataset.list
        ? inp.value.split("\n").map((s) => s.trim()).filter(Boolean) : inp.value.trim();
      return o;
    }).filter((o) => (scalar ? o : Object.values(o).some((x) => (Array.isArray(x) ? x.length : x)))),
  };
}
