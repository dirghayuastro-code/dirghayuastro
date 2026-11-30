// Dirghayu Admin — app shell, login/reset screens and router.
import * as api from "./api.js";
import { db } from "./api.js";
import { $, $$, h, esc, toast, busy } from "./ui.js";
import { VIEWS, NAV } from "./views.js";

const app = $("#app");
const ctx = { user: null, profile: null, isOwner: false, badges: {} };

// ---------- auth screens ----------
function authCard(inner) {
  app.className = "auth";
  app.innerHTML = `<div class="auth-card">
    <div class="brand"><img src="/assets/img/favicon.png" alt=""><div><strong>Dirghayu Astro</strong><span>Admin</span></div></div>
    ${inner}</div>`;
}

function showLogin(message = "") {
  authCard(`<form id="login" novalidate>
      <h1>Log in</h1>
      ${message ? `<p class="note">${esc(message)}</p>` : ""}
      <label>Email<input name="email" type="email" autocomplete="username" required></label>
      <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
      <p class="form-error" role="alert"></p>
      <button class="btn primary block">Log in</button>
      <button type="button" class="link" id="forgot">Forgot password?</button>
    </form>`);
  const form = $("#login");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const err = $(".form-error", form); err.textContent = "";
    const btn = $("button.primary", form); btn.disabled = true;
    try { await api.signIn(form.email.value.trim(), form.password.value); await start(); }
    catch (x) { err.textContent = x.message; btn.disabled = false; }
  });
  $("#forgot").addEventListener("click", showForgot);
  form.email.focus();
}

function showForgot() {
  authCard(`<form id="forgot-form">
      <h1>Reset password</h1>
      <p class="muted">Enter your admin email. If it belongs to an admin, a reset link will be sent.</p>
      <label>Email<input name="email" type="email" autocomplete="username" required></label>
      <p class="form-error" role="alert"></p>
      <button class="btn primary block">Send reset link</button>
      <button type="button" class="link" id="back">Back to login</button>
    </form>`);
  const form = $("#forgot-form");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const btn = $("button.primary", form); btn.disabled = true;
    try {
      await api.requestPasswordReset(form.email.value.trim());
      form.innerHTML = `<h1>Check your email</h1><p>If that address belongs to an admin, a reset link is on its way. The link works once and expires after an hour.</p>
        <button type="button" class="btn ghost block" id="back">Back to login</button>`;
    } catch (x) { $(".form-error", form).textContent = x.message; btn.disabled = false; }
    $("#back")?.addEventListener("click", () => showLogin());
  });
  $("#back").addEventListener("click", () => showLogin());
}

function showSetPassword() {
  authCard(`<form id="setpw">
      <h1>Choose a new password</h1>
      <label>New password<input name="p1" type="password" minlength="10" autocomplete="new-password" required></label>
      <label>Repeat new password<input name="p2" type="password" minlength="10" autocomplete="new-password" required></label>
      <small class="help">At least 10 characters. A short sentence is easy to remember and hard to guess.</small>
      <p class="form-error" role="alert"></p>
      <button class="btn primary block">Save password</button>
    </form>`);
  const form = $("#setpw");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $(".form-error", form);
    if (!form.reportValidity()) return;
    if (form.p1.value !== form.p2.value) { err.textContent = "The two passwords don't match."; return; }
    const btn = $("button.primary", form); btn.disabled = true;
    try { await api.updatePassword(form.p1.value); toast("Password saved"); await start(); }
    catch (x) { err.textContent = x.message; btn.disabled = false; }
  });
}

// ---------- shell ----------
function renderShell() {
  app.className = "shell";
  app.innerHTML = `
    <aside class="side" id="side">
      <div class="brand"><img src="/assets/img/favicon.png" alt=""><div><strong>Dirghayu</strong><span>Admin</span></div></div>
      <nav>${NAV.map((n) => n.ownerOnly && !ctx.isOwner ? "" :
        `<a href="#/${n.id}" data-nav="${n.id}"><span class="ic">${n.icon}</span>${esc(n.label)}<span class="badge" data-badge="${n.id}" hidden></span></a>`).join("")}</nav>
      <div class="side-foot">
        <a href="/" target="_blank" rel="noopener">View website ↗</a>
        <button class="link" id="logout">Log out</button>
      </div>
    </aside>
    <div class="main">
      <header class="top">
        <button class="icon menu" id="menu" aria-label="Menu">☰</button>
        <h1 id="title"></h1>
        <div class="who">${esc(ctx.profile.full_name)} <span class="chip">${ctx.profile.role}</span></div>
      </header>
      <section id="view" class="view"></section>
    </div>`;
  $("#logout").addEventListener("click", async () => { await api.signOut(); location.hash = ""; showLogin("You have been logged out."); });
  $("#menu").addEventListener("click", () => $("#side").classList.toggle("open"));
  refreshBadges();
}

export async function refreshBadges() {
  try {
    const s = await db.rpc("admin_dashboard_stats");
    const set = (id, n) => { const b = $(`[data-badge="${id}"]`); if (b) { b.hidden = !n; b.textContent = n; } };
    set("reviews", s.reviews_pending); set("enquiries", s.enquiries_new);
  } catch { /* badges are optional */ }
}

let routeSeq = 0;
async function route() {
  const mine = ++routeSeq;
  if (!ctx.profile) return;
  const [id = "dashboard", ...rest] = location.hash.replace(/^#\/?/, "").split("/");
  const nav = NAV.find((n) => n.id === id) || NAV[0];
  if (nav.ownerOnly && !ctx.isOwner) { location.hash = "#/dashboard"; return; }
  $$("[data-nav]").forEach((a) => a.classList.toggle("on", a.dataset.nav === nav.id));
  $("#side")?.classList.remove("open");
  $("#title").textContent = nav.label;
  document.title = `${nav.label} · Dirghayu Admin`;
  const view = $("#view");
  view.innerHTML = `<p class="muted loading">Loading…</p>`;
  try { await VIEWS[nav.id](view, rest, ctx); }
  catch (e) {
    if (mine !== routeSeq) return; // a newer page has opened since
    if (e.status === 401) { showLogin(e.message); return; }
    $("#view").innerHTML = `<div class="card error"><h2>Couldn't load this page</h2><p>${esc(e.message)}</p>
      <button class="btn ghost" id="retry">Try again</button></div>`;
    $("#retry")?.addEventListener("click", () => location.reload());
    console.error(e);
  }
}

// ---------- boot ----------
async function start() {
  ctx.user = await api.loadUser();
  ctx.profile = await db.get("admin_profiles", { id: `eq.${ctx.user.id}` });
  if (!ctx.profile || !ctx.profile.is_active) {
    await api.signOut();
    showLogin("This account is not an active admin. Ask the owner to add you.");
    return;
  }
  ctx.isOwner = ctx.profile.role === "owner";
  renderShell();
  await route();
}

window.addEventListener("hashchange", route);
export const reload = route;

(async function boot() {
  if (!api.configured) {
    authCard(`<h1>Not connected</h1><p>The admin panel can't find its Supabase settings. Start the site with <code>npm run dev</code> and check <code>/api/health</code>.</p>`);
    return;
  }
  try {
    const type = api.takeSessionFromUrl();
    if (type === "recovery" || type === "invite") { showSetPassword(); return; }
  } catch (e) { showLogin(`That link didn't work: ${e.message}. Please request a new one.`); return; }

  if (!api.currentUser()) { showLogin(); return; }
  try { await start(); }
  catch (e) { showLogin(e.status === 401 ? "Your session has ended. Please log in again." : e.message); }
})();
