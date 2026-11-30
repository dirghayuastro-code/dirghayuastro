/* =============================================================
   Dirghayu Astro — site engine
   All content comes from /data/*.json and /posts/*.md.
   Edit those files on GitHub and the site updates automatically.
   ============================================================= */
(() => {
  "use strict";

  const PAGE = document.body.dataset.page || "home";
  const app = document.getElementById("app");
  const cache = {};

  /* ---------- helpers ---------- */
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const qs = (k) => new URLSearchParams(location.search).get(k);
  const load = (path) => cache[path] ||= fetch(path, { cache: "no-cache" }).then(r => {
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return path.endsWith(".json") ? r.json() : r.text();
  });
  const fmtDate = (d) => { try { return new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }); } catch { return d; } };
  let SITE = null;
  const wa = (text = "") => `https://wa.me/${(SITE?.contact?.whatsapp || "").replace(/\D/g, "")}${text ? "?text=" + encodeURIComponent(text) : ""}`;

  const ICON = {
    wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.3-.6-.4zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4C2.7 15.6 2.2 13.8 2.2 12 2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9 1.8 1.8 2.9 4.3 2.9 6.9 0 5.4-4.4 9.8-9.8 9.8zm8.4-18.2C18.1 1.3 15.2.1 12 .1 5.5.1.2 5.4.2 11.9c0 2.1.5 4.1 1.6 5.9L.1 24l6.3-1.7c1.7.9 3.7 1.4 5.6 1.4 6.5 0 11.8-5.3 11.8-11.8 0-3.1-1.2-6.1-3.4-8.3z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    screen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/><path d="M16 3.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/></svg>',
    rings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="9" cy="14" r="5.5"/><circle cx="15" cy="14" r="5.5"/><path d="M10 4l2-2 2 2-2 2z"/></svg>',
    YouTube: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15V9l5.8 3-5.8 3z"/></svg>',
    Facebook: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 8.5V6.6c0-.9.6-1.1 1-1.1h2.6V1.6L14 1.5c-4 0-4.9 3-4.9 4.9v2.1H6.8v4h2.3V23H14V12.5h3.3l.4-4H14z"/></svg>',
    TikTok: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.6 6.7a5 5 0 0 1-3-1 5 5 0 0 1-2-3.7h-3.4v13.4a2.9 2.9 0 1 1-2-2.8V9.2a6.3 6.3 0 1 0 5.4 6.2V9.1a8.3 8.3 0 0 0 5 1.6V6.7z"/></svg>',
    Instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>'
  };
  const GLYPHS = ["☉", "☽", "♃", "♀", "☿", "♄"];
  const NAV = [
    ["home", "Home", "index.html"],
    ["about", "About", "about.html"],
    ["courses", "Courses", "courses.html"],
    ["consultation", "Consultation", "consultation.html"],
    ["blog", "Blog", "blog.html"],
    ["contact", "Contact", "contact.html"]
  ];
  const activeKey = { course: "courses", post: "blog" }[PAGE] || PAGE;

  /* ---------- header / footer ---------- */
  function header(site) {
    const el = document.createElement("header");
    el.className = "site-header";
    el.innerHTML = `
      <div class="wrap nav">
        <a class="brand" href="index.html" aria-label="${esc(site.brand)} home">
          <img src="assets/img/logo.jpg" alt="" width="50" height="50"><span>${esc(site.brand)}</span>
        </a>
        <button class="nav-toggle" aria-label="Open menu" aria-expanded="false"><span></span></button>
        <nav class="nav-menu" aria-label="Main">
          <ul class="nav-links">
            ${NAV.map(([k, l, h]) => `<li><a href="${h}" class="${k === activeKey ? "active" : ""}" ${k === activeKey ? 'aria-current="page"' : ""}>${l}</a></li>`).join("")}
          </ul>
          <a class="btn btn--sm nav-cta" href="courses.html">Explore Courses</a>
        </nav>
      </div>`;
    document.body.prepend(el);
    const btn = el.querySelector(".nav-toggle");
    btn.addEventListener("click", () => {
      const open = document.body.classList.toggle("nav-open");
      btn.setAttribute("aria-expanded", open);
    });
    addEventListener("scroll", () => el.classList.toggle("scrolled", scrollY > 8), { passive: true });
  }

  function socials(site) {
    return (site.social || []).filter(s => s.url).map(s =>
      `<a href="${esc(s.url)}" target="_blank" rel="noopener">${ICON[s.name] || ICON.globe}${esc(s.name)}</a>`).join("");
  }

  function footer(site, courses) {
    const year = new Date().getFullYear();
    const from = site.copyrightYearFrom && site.copyrightYearFrom < year ? `${site.copyrightYearFrom}–` : "";
    const el = document.createElement("footer");
    el.className = "site-footer";
    el.innerHTML = `
      <div class="wrap">
        <div class="footer-grid">
          <div>
            <a class="brand" href="index.html"><img src="assets/img/logo.jpg" alt="" width="50" height="50"><span>${esc(site.brand)}</span></a>
            <p>${esc(site.description)}</p>
            <div class="socials">${socials(site)}</div>
          </div>
          <div><h4>Explore</h4><ul>${NAV.map(([, l, h]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul></div>
          <div><h4>Courses</h4><ul>${courses.map(c => `<li><a href="course.html?id=${encodeURIComponent(c.id)}">${esc(c.title)}</a></li>`).join("")}</ul></div>
          <div><h4>Get in touch</h4><ul>
            <li><a href="${wa("Namaste! I have a question about Dirghayu Astro.")}" target="_blank" rel="noopener">WhatsApp: ${esc(site.contact.whatsappDisplay)}</a></li>
            <li><a href="mailto:${esc(site.contact.email)}">${esc(site.contact.email)}</a></li>
            ${site.contact.location ? `<li>${esc(site.contact.location)}</li>` : ""}
          </ul></div>
        </div>
        <div class="footer-bottom">
          <span>© ${from}${year} ${esc(site.brand)}. All rights reserved.</span>
          <span>${esc(site.tagline)}</span>
        </div>
      </div>`;
    document.body.appendChild(el);

    const f = document.createElement("a");
    f.className = "wa-float"; f.href = wa("Namaste! I would like to know more about your astrology courses.");
    f.target = "_blank"; f.rel = "noopener"; f.setAttribute("aria-label", "Chat on WhatsApp");
    f.innerHTML = ICON.wa;
    document.body.appendChild(f);
  }

  /* ---------- reusable blocks ---------- */
  const sectionHead = (eyebrow, title, text, center = false) =>
    `<div class="section-head ${center ? "center" : ""} reveal"><div class="eyebrow">${esc(eyebrow)}</div><h2>${title}</h2>${text ? `<p>${esc(text)}</p>` : ""}</div>`;

  const courseCard = (c) => `
    <article class="card course-card reveal">
      <span class="tag">Level ${esc(c.step)} · ${esc(c.level)}</span>
      <h3>${esc(c.title)}</h3>
      <p>${esc(c.summary)}</p>
      <p class="for"><strong>For:</strong> ${esc(c.forWho)}</p>
      <ul class="ticks">${(c.keyTopics || []).slice(0, 5).map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      <div class="meta">
        <span>${ICON.screen}${esc(c.format.split("(")[0].trim())}</span>
        <span>${ICON.clock}${esc(c.duration)}</span>
        <span>${ICON.globe}${esc(c.language)}</span>
      </div>
      <div class="btn-row">
        <a class="btn btn--sm" href="course.html?id=${encodeURIComponent(c.id)}">View Full Syllabus</a>
        <a class="btn btn--sm btn--ghost" href="${wa(`Namaste! I would like to enrol in the ${c.title} course.`)}" target="_blank" rel="noopener">Enrol Now</a>
      </div>
    </article>`;

  const pathBlock = (courses) => `
    <div class="path">${courses.map(c => `
      <div class="path-step reveal">
        <div class="path-num">${esc(c.step)}</div>
        <div class="level">${esc(c.level)}</div>
        <h3>${esc(c.title)}</h3>
        <p>${esc(c.summary)}</p>
        <a href="course.html?id=${encodeURIComponent(c.id)}">See syllabus →</a>
      </div>`).join("")}
    </div>`;

  const postCard = (p, i = 0) => `
    <a class="card post-card reveal" href="post.html?id=${encodeURIComponent(p.id)}">
      <div class="post-thumb">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">` : `<span>${GLYPHS[i % GLYPHS.length]}</span>`}</div>
      <div class="post-body">
        <div class="post-date">${esc(p.category)} · ${fmtDate(p.date)}</div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.excerpt)}</p>
        <span class="read-more">Read article →</span>
      </div>
    </a>`;

  const ytId = (v) => (v.youtube || "").match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/)?.[1] || (/^[\w-]{11}$/.test(v.youtube || "") ? v.youtube : null);
  const videoCard = (v) => {
    const id = ytId(v);
    return `<article class="card post-card reveal">
      ${id ? `<div class="video-frame"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="${esc(v.title)}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>` : ""}
      <div class="post-body">
        <div class="post-date">Video${v.date ? " · " + fmtDate(v.date) : ""}</div>
        <h3>${esc(v.title)}</h3>
        ${v.description ? `<p>${esc(v.description)}</p>` : ""}
        ${!id && v.url ? `<a class="read-more" href="${esc(v.url)}" target="_blank" rel="noopener">Watch →</a>` : ""}
      </div>
    </article>`;
  };

  const serviceCard = (s, withBook = true) => `
    <article class="card service-card reveal" id="${esc(s.id)}">
      <div class="icon">${ICON[s.icon] || ICON.sun}</div>
      <h3>${esc(s.title)}</h3>
      <p>${esc(s.summary)}</p>
      <div class="sub">What's covered</div>
      <ul class="ticks">${s.covers.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      <div class="sub">You'll need to share</div>
      <ul class="ticks">${s.required.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      <div class="meta"><span>${ICON.screen}${esc(s.format)}</span></div>
      ${withBook ? `<div class="btn-row"><a class="btn btn--sm" href="consultation.html?service=${encodeURIComponent(s.id)}#book">Book a Consultation</a></div>` : ""}
    </article>`;

  const faqBlock = (faqs) => `<div class="faq reveal">${faqs.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}</div>`;

  const testimonialBlock = (list) => `
    <div class="grid grid-3">${list.map(t => `
      <figure class="card quote-card reveal" style="margin:0">
        <blockquote>“${esc(t.quote)}”</blockquote>
        <figcaption class="who">${esc(t.name)}${t.course ? `<small>${esc(t.course)}</small>` : ""}</figcaption>
      </figure>`).join("")}
    </div>`;

  const ctaBanner = (site) => `
    <section class="section"><div class="wrap">
      <div class="cta-banner reveal">
        <div><h2>${esc(site.cta.title)}</h2><p>${esc(site.cta.text)}</p></div>
        <div class="btn-row">
          <a class="btn btn--light" href="courses.html">Explore Courses</a>
          <a class="btn btn--wa" href="${wa("Namaste! I have a question about your astrology courses.")}" target="_blank" rel="noopener">${ICON.wa}Ask on WhatsApp</a>
        </div>
      </div>
    </div></section>`;

  const pageHero = (eyebrow, title, text, crumbs = "") => `
    <section class="page-hero"><div class="wrap">
      ${crumbs ? `<div class="crumbs">${crumbs}</div>` : ""}
      <div class="eyebrow">${esc(eyebrow)}</div>
      <h1>${title}</h1>
      ${text ? `<p>${esc(text)}</p>` : ""}
    </div></section>`;

  /* ---------- tiny markdown renderer ---------- */
  function md(src) {
    const inline = (s) => esc(s)
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");
    const out = []; let list = null, para = [], quote = [];
    const flush = () => {
      if (para.length) { out.push(`<p>${inline(para.join(" "))}</p>`); para = []; }
      if (list) { out.push(`<${list.t}>${list.items.map(i => `<li>${inline(i)}</li>`).join("")}</${list.t}>`); list = null; }
      if (quote.length) { out.push(`<blockquote><p>${inline(quote.join(" "))}</p></blockquote>`); quote = []; }
    };
    for (const raw of src.replace(/\r/g, "").split("\n")) {
      const line = raw.trim(); let m;
      if (!line) { flush(); continue; }
      if ((m = line.match(/^(#{1,4})\s+(.*)/))) { flush(); const n = Math.max(2, m[1].length); out.push(`<h${n}>${inline(m[2])}</h${n}>`); continue; }
      if ((m = line.match(/^>\s?(.*)/))) { if (para.length || list) flush(); quote.push(m[1]); continue; }
      if ((m = line.match(/^[-*]\s+(.*)/)) || (m = line.match(/^\d+[.)]\s+(.*)/))) {
        const t = /^\d/.test(line) ? "ol" : "ul";
        if (para.length || quote.length || (list && list.t !== t)) flush();
        list ||= { t, items: [] }; list.items.push(m[1]); continue;
      }
      if (list || quote.length) flush();
      para.push(line);
    }
    flush();
    return out.join("\n");
  }

  /* ---------- forms (WhatsApp or Formspree-style endpoint) ---------- */
  function wireForm(form, buildMessage) {
    const status = form.querySelector(".form-status");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const data = Object.fromEntries(new FormData(form).entries());
      const message = buildMessage(data);
      const endpoint = SITE.formEndpoint;
      const via = e.submitter?.value || "whatsapp";
      status.className = "form-status";
      if (via === "email" && endpoint) {
        try {
          const r = await fetch(endpoint, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ ...data, _subject: `Website enquiry — ${data.service || data.topic || "General"}` }) });
          if (!r.ok) throw new Error();
          form.reset(); status.textContent = "Thank you! Your message has been sent. We will get back to you soon."; status.className = "form-status ok";
        } catch {
          status.textContent = "Sorry, the message could not be sent. Please try WhatsApp instead."; status.className = "form-status err";
        }
        return;
      }
      if (via === "email") {
        location.href = `mailto:${SITE.contact.email}?subject=${encodeURIComponent("Website enquiry")}&body=${encodeURIComponent(message)}`;
        return;
      }
      window.open(wa(message), "_blank", "noopener");
      status.textContent = "WhatsApp has opened with your details filled in — just press send.";
      status.className = "form-status ok";
    });
  }

  const sendButtons = () => `
    <div class="btn-row" style="margin-top:22px">
      <button class="btn btn--wa" type="submit" value="whatsapp">${ICON.wa}Send via WhatsApp</button>
      <button class="btn btn--ghost" type="submit" value="email">${ICON.mail}Send via Email</button>
    </div>
    <div class="form-status" role="status" aria-live="polite"></div>`;

  /* ---------- pages ---------- */
  const pages = {
    async home(site) {
      const [courses, services, posts, videos, faqs, testimonials] = await Promise.all(
        ["courses", "services", "posts", "videos", "faqs", "testimonials"].map(n => load(`data/${n}.json`)));
      const ordered = [...courses].sort((a, b) => a.step - b.step);
      const featured = ordered.filter(c => c.featured).slice(0, 3);
      const t = site.teacher, h = site.hero;
      const title = esc(h.title).replace(/(Basic to Advanced)/, "<em>$1</em>");
      const latest = [...videos.slice(0, 3).map(v => videoCard(v)), ...posts.slice(0, 3 - Math.min(videos.length, 3)).map(postCard)];

      return `
      <section class="hero"><div class="wrap hero-grid">
        <div class="reveal">
          <div class="eyebrow">${esc(h.eyebrow)}</div>
          <h1>${title}</h1>
          <p class="hero-lead">${esc(h.text)}</p>
          <div class="btn-row">
            <a class="btn" href="courses.html">Explore Courses ${ICON.arrow}</a>
            <a class="btn btn--ghost" href="consultation.html">Book a Consultation</a>
          </div>
          <ul class="hero-list">${h.highlights.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
        </div>
        <div class="hero-figure reveal">
          <div class="hero-arch"><img src="${esc(t.photo)}" alt="${esc(t.name)}, teacher at ${esc(site.brand)}" width="1000" height="667"></div>
          <div class="hero-badge"><img src="assets/img/logo.jpg" alt=""><div><strong>${esc(t.name)}</strong><small>Your Jyotish teacher</small></div></div>
        </div>
      </div></section>

      <section class="section section--white"><div class="wrap">
        ${sectionHead("Your learning path", "From first principles to confident prediction", "Three courses, one clear journey. Each level builds directly on the one before it.", true)}
        ${pathBlock(ordered)}
      </div></section>

      <section class="section"><div class="wrap">
        ${sectionHead("Featured courses", "Choose where to begin", "Every course includes live classes, recordings, notes and doubt-clearing support.")}
        <div class="grid grid-3">${featured.map(courseCard).join("")}</div>
      </div></section>

      <section class="section section--beige"><div class="wrap teacher">
        <div class="teacher-photo reveal"><img src="${esc(t.photo)}" alt="${esc(t.name)}" loading="lazy"></div>
        <div class="reveal">
          <div class="eyebrow">Meet the teacher</div>
          <h2>${esc(t.name)}</h2>
          <p class="role">${esc(t.role)}</p>
          <blockquote>${esc(t.short)}</blockquote>
          <ul class="approach">${t.approach.map(a => `<li>${esc(a)}</li>`).join("")}</ul>
          <a class="btn btn--ghost" href="about.html">More about ${esc(t.name)} ${ICON.arrow}</a>
        </div>
      </div></section>

      <section class="section section--dark"><div class="wrap">
        ${sectionHead("What you will learn", "Practical skills, not just theory", "By the end of the course path you will be able to read and time a chart on your own.", true)}
        <div class="outcomes reveal">${site.outcomes.map((o, i) => `
          <div class="outcome"><div class="glyph">${GLYPHS[i % GLYPHS.length]}</div><h3>${esc(o.title)}</h3><p>${esc(o.text)}</p></div>`).join("")}
        </div>
      </div></section>

      ${latest.length ? `<section class="section"><div class="wrap">
        ${sectionHead("Free learning", "Latest lessons & articles", "Short, clear explanations of key ideas in Vedic astrology.")}
        <div class="grid grid-3">${latest.join("")}</div>
        <div class="btn-row mt-lg" style="justify-content:center">
          <a class="btn btn--ghost" href="blog.html">Read Astrology Articles</a>
          ${site.social.find(s => s.name === "YouTube") ? `<a class="btn btn--ghost" href="${esc(site.social.find(s => s.name === "YouTube").url)}" target="_blank" rel="noopener">Watch Free Lessons</a>` : ""}
        </div>
      </div></section>` : ""}

      <section class="section section--white"><div class="wrap">
        ${sectionHead("Consultations", "Personal guidance from your birth chart", "Alongside teaching, one-to-one consultations are available online.")}
        <div class="grid grid-3">${services.map(s => serviceCard(s)).join("")}</div>
      </div></section>

      ${testimonials.length ? `<section class="section"><div class="wrap">
        ${sectionHead("Student feedback", "In our students' words", "", true)}
        ${testimonialBlock(testimonials)}
      </div></section>` : ""}

      <section class="section ${testimonials.length ? "section--beige" : ""}"><div class="wrap">
        ${sectionHead("FAQ", "Frequently asked questions", "", true)}
        ${faqBlock(faqs.slice(0, 6))}
        <p class="center mt-lg"><a href="contact.html">Still have a question? Contact us →</a></p>
      </div></section>

      ${ctaBanner(site)}`;
    },

    async about(site) {
      const t = site.teacher;
      return `
      ${pageHero("About", `Meet ${esc(t.name)}`, t.role)}
      <section class="section" style="padding-top:20px"><div class="wrap teacher">
        <div class="teacher-photo reveal"><img src="${esc(t.photo)}" alt="${esc(t.name)}"></div>
        <div class="prose reveal">
          <blockquote><p>${esc(t.short)}</p></blockquote>
          ${t.about.map(p => `<p>${esc(p)}</p>`).join("")}
          <div class="btn-row" style="margin-top:26px">
            <a class="btn" href="courses.html">Explore Courses</a>
            <a class="btn btn--ghost" href="${wa(`Namaste ${t.name} ji! I have a question.`)}" target="_blank" rel="noopener">Ask a Question on WhatsApp</a>
          </div>
        </div>
      </div></section>
      <section class="section section--white"><div class="wrap">
        ${sectionHead("Teaching philosophy", "How I teach", "", true)}
        <div class="grid grid-3">${t.philosophy.map((p, i) => `
          <div class="card reveal"><div class="outcome-glyph" style="font-family:var(--font-head);font-size:2.4rem;color:var(--gold);line-height:1;margin-bottom:12px">${GLYPHS[i]}</div><h3>${esc(p.title)}</h3><p style="color:var(--muted);margin:0">${esc(p.text)}</p></div>`).join("")}
        </div>
      </div></section>
      <section class="section section--beige"><div class="wrap teacher" style="grid-template-columns:1fr 1fr">
        <div class="reveal"><div class="eyebrow">What to expect</div><h2>Learning with ${esc(site.brand)}</h2><p style="color:var(--muted)">Every course is designed so that you leave with real, usable skills.</p></div>
        <ul class="ticks reveal" style="font-size:1.1rem">${t.expect.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
      </div></section>
      ${ctaBanner(site)}`;
    },

    async courses(site) {
      const [courses, faqs] = await Promise.all([load("data/courses.json"), load("data/faqs.json")]);
      const ordered = [...courses].sort((a, b) => a.step - b.step);
      return `
      ${pageHero("Courses", "Vedic Astrology Courses", "A complete path from your first chart to confident prediction. Start at the level that fits you.")}
      <section class="section section--white" style="padding-top:60px"><div class="wrap">${pathBlock(ordered)}</div></section>
      <section class="section"><div class="wrap">
        <div class="grid grid-3">${ordered.map(courseCard).join("")}</div>
      </div></section>
      <section class="section section--beige"><div class="wrap">
        ${sectionHead("Questions", "Before you enrol", "", true)}
        ${faqBlock(faqs)}
      </div></section>
      ${ctaBanner(site)}`;
    },

    async course(site) {
      const courses = await load("data/courses.json");
      const c = courses.find(x => x.id === qs("id")) || courses[0];
      document.title = `${c.title} — ${site.brand}`;
      const others = courses.filter(x => x.id !== c.id).sort((a, b) => a.step - b.step);
      const enrolMsg = `Namaste! I would like to enrol in the ${c.title} course. Please share the next batch date and fee details.`;
      return `
      ${pageHero(`Level ${c.step} · ${c.level}`, esc(c.title), c.summary, `<a href="index.html">Home</a> / <a href="courses.html">Courses</a> / ${esc(c.title)}`)}
      <section class="section" style="padding-top:10px"><div class="wrap detail">
        <div>
          <div class="reveal">
            <h2>Course overview</h2>
            <p style="font-size:1.1rem">${esc(c.overview)}</p>
            <p><strong>Who it is for:</strong> ${esc(c.forWho)}</p>
          </div>
          <h2 class="mt-lg reveal">Syllabus</h2>
          <div class="modules reveal">${c.modules.map((m, i) => `
            <details class="module" ${i === 0 ? "open" : ""}><summary>${esc(m.title)}</summary>
              <ul>${m.topics.map(t => `<li>${esc(t)}</li>`).join("")}</ul></details>`).join("")}
          </div>
          <h2 class="mt-lg reveal">Fee & payment</h2>
          <p class="notice reveal">${esc(c.payment)}</p>
        </div>
        <aside class="form-card reveal">
          <div class="fee">${esc(c.fee)}</div>
          <p style="color:var(--muted);font-size:.95rem">Message us for the next batch date.</p>
          <ul class="facts">
            <li><span>Level</span><span>${esc(c.level)}</span></li>
            <li><span>Format</span><span>${esc(c.format)}</span></li>
            <li><span>Language</span><span>${esc(c.language)}</span></li>
            <li><span>Duration</span><span>${esc(c.duration)}</span></li>
            <li><span>Access</span><span>${esc(c.access)}</span></li>
            <li><span>Support</span><span>${esc(c.support)}</span></li>
          </ul>
          <div class="btn-row" style="flex-direction:column">
            <a class="btn btn--wa" href="${wa(enrolMsg)}" target="_blank" rel="noopener">${ICON.wa}Enrol in This Course</a>
            <a class="btn btn--ghost" href="contact.html?topic=${encodeURIComponent(c.title)}">Ask a Question</a>
          </div>
        </aside>
      </div></section>
      <section class="section section--white"><div class="wrap">
        ${sectionHead("Other courses", "Continue your journey", "")}
        <div class="grid grid-2">${others.map(courseCard).join("")}</div>
      </div></section>`;
    },

    async consultation(site) {
      const services = await load("data/services.json");
      const pre = qs("service");
      setTimeout(() => {
        const form = document.getElementById("book-form");
        const sel = form.querySelector("[name=service]");
        const partner = form.querySelector(".partner");
        const sync = () => {
          const s = services.find(x => x.title === sel.value);
          partner.classList.toggle("hidden", !s?.needsPartner);
          partner.querySelectorAll("input").forEach(i => i.required = !!s?.needsPartner && i.dataset.req === "1");
        };
        sel.addEventListener("change", sync); sync();
        wireForm(form, d => [
          `Namaste! I would like to book a consultation.`, ``,
          `Service: ${d.service}`, `Name: ${d.name}`, `Phone/WhatsApp: ${d.phone}`, d.email ? `Email: ${d.email}` : "",
          `Date of birth: ${d.dob}`, `Time of birth: ${d.tob || "Not known"}`, `Place of birth: ${d.pob}`,
          d.p_name ? `\nPartner: ${d.p_name}\nPartner DOB: ${d.p_dob}\nPartner time of birth: ${d.p_tob || "Not known"}\nPartner place of birth: ${d.p_pob}` : "",
          d.message ? `\nQuestion/focus: ${d.message}` : ""
        ].filter(Boolean).join("\n"));
      });
      return `
      ${pageHero("Consultation", "Personal Astrology Consultations", "Clear, honest guidance based on your birth chart — delivered online by video or phone call.")}
      <section class="section" style="padding-top:20px"><div class="wrap">
        <div class="grid grid-3">${services.map(s => serviceCard(s)).join("")}</div>
      </div></section>
      <section class="section section--beige"><div class="wrap">
        ${sectionHead("How it works", "Booking in four simple steps", "", true)}
        <div class="steps">${site.bookingSteps.map(s => `<div class="step reveal"><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></div>`).join("")}</div>
      </div></section>
      <section class="section" id="book"><div class="wrap" style="max-width:860px">
        ${sectionHead("Book now", "Request a consultation", "Fill in your details below. Accurate birth time helps us give a precise reading.", true)}
        <form class="form-card reveal" id="book-form" novalidate>
          <div class="form-grid">
            <div class="field full"><label for="service">Service</label>
              <select id="service" name="service" required>${services.map(s => `<option ${s.id === pre ? "selected" : ""}>${esc(s.title)}</option>`).join("")}</select></div>
            <div class="field"><label for="name">Full name</label><input id="name" name="name" required autocomplete="name"></div>
            <div class="field"><label for="phone">Phone / WhatsApp</label><input id="phone" name="phone" type="tel" required autocomplete="tel"></div>
            <div class="field full"><label for="email">Email <small>(optional)</small></label><input id="email" name="email" type="email" autocomplete="email"></div>
            <div class="field"><label for="dob">Date of birth</label><input id="dob" name="dob" type="date" required></div>
            <div class="field"><label for="tob">Time of birth <small>(as exact as possible)</small></label><input id="tob" name="tob" type="time"></div>
            <div class="field full"><label for="pob">Place of birth <small>(city, district, country)</small></label><input id="pob" name="pob" required></div>
            <div class="form-grid full partner hidden">
              <div class="fieldset-title">Partner's details</div>
              <div class="field full"><label for="p_name">Partner's name</label><input id="p_name" name="p_name" data-req="1"></div>
              <div class="field"><label for="p_dob">Partner's date of birth</label><input id="p_dob" name="p_dob" type="date" data-req="1"></div>
              <div class="field"><label for="p_tob">Partner's time of birth</label><input id="p_tob" name="p_tob" type="time"></div>
              <div class="field full"><label for="p_pob">Partner's place of birth</label><input id="p_pob" name="p_pob" data-req="1"></div>
            </div>
            <div class="field full"><label for="message">Your question or area of focus <small>(optional)</small></label><textarea id="message" name="message"></textarea></div>
          </div>
          ${sendButtons()}
          <p class="form-note">Your details are used only to prepare your consultation and are never shared.</p>
        </form>
      </div></section>`;
    },

    async blog(site) {
      const [posts, videos] = await Promise.all([load("data/posts.json"), load("data/videos.json")]);
      const cats = ["All", ...new Set(posts.map(p => p.category))];
      setTimeout(() => {
        document.querySelectorAll(".filter").forEach(b => b.addEventListener("click", () => {
          document.querySelectorAll(".filter").forEach(x => x.classList.toggle("active", x === b));
          document.querySelectorAll("[data-cat]").forEach(el => el.classList.toggle("hidden", b.dataset.f !== "All" && el.dataset.cat !== b.dataset.f));
        }));
      });
      const yt = site.social.find(s => s.name === "YouTube");
      return `
      ${pageHero("Free learning", "Blog & Free Lessons", "Articles, short lessons and videos to help you understand Vedic astrology.")}
      <section class="section" style="padding-top:20px"><div class="wrap">
        ${cats.length > 2 ? `<div class="filters">${cats.map((c, i) => `<button class="filter ${i ? "" : "active"}" data-f="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}
        ${posts.length ? `<div class="grid grid-3">${posts.map((p, i) => postCard(p, i).replace('<a class="card', `<a data-cat="${esc(p.category)}" class="card`)).join("")}</div>` : `<div class="empty">New articles are coming soon.</div>`}
      </div></section>
      <section class="section section--white"><div class="wrap">
        ${sectionHead("Videos", "Watch free lessons", "")}
        ${videos.length ? `<div class="grid grid-3">${videos.map(videoCard).join("")}</div>`
          : `<div class="empty">Video lessons will appear here soon.${yt ? ` Meanwhile, visit our <a href="${esc(yt.url)}" target="_blank" rel="noopener">YouTube channel</a>.` : ""}</div>`}
      </div></section>
      ${ctaBanner(site)}`;
    },

    async post(site) {
      const posts = await load("data/posts.json");
      const i = Math.max(0, posts.findIndex(p => p.id === qs("id")));
      const p = posts[i];
      if (!p) return `<div class="loading">Article not found. <a href="blog.html">Back to blog</a></div>`;
      const body = await load(p.file);
      document.title = `${p.title} — ${site.brand}`;
      document.querySelector('meta[name="description"]')?.setAttribute("content", p.excerpt);
      const more = posts.filter(x => x.id !== p.id).slice(0, 2);
      return `
      ${pageHero(`${p.category} · ${fmtDate(p.date)}`, esc(p.title), p.excerpt, `<a href="index.html">Home</a> / <a href="blog.html">Blog</a>`)}
      <section class="section" style="padding-top:10px"><div class="wrap">
        <article class="prose reveal">${md(body)}</article>
        <div class="btn-row mt-lg"><a class="btn" href="courses.html">Explore Courses</a><a class="btn btn--ghost" href="blog.html">More articles</a></div>
      </div></section>
      ${more.length ? `<section class="section section--white"><div class="wrap">${sectionHead("Keep reading", "More articles", "")}<div class="grid grid-2">${more.map(postCard).join("")}</div></div></section>` : ""}`;
    },

    async contact(site) {
      const courses = await load("data/courses.json");
      const topic = qs("topic");
      const c = site.contact;
      setTimeout(() => wireForm(document.getElementById("contact-form"), d => [
        `Namaste! I have an enquiry.`, ``, `Topic: ${d.topic}`, `Name: ${d.name}`, `Phone: ${d.phone}`, d.email ? `Email: ${d.email}` : null, ``, d.message
      ].filter(x => x !== null).join("\n")));
      const topics = [...courses.map(x => x.title), "Consultation", "General question"];
      return `
      ${pageHero("Contact", "Contact Dirghayu Astro", "Questions about a course or a consultation? We're happy to help.")}
      <section class="section" style="padding-top:20px"><div class="wrap contact-grid">
        <div class="reveal">
          <ul class="contact-list">
            <li><div class="ic">${ICON.wa}</div><div><small>WhatsApp (fastest)</small><a href="${wa("Namaste! I have a question.")}" target="_blank" rel="noopener">${esc(c.whatsappDisplay)}</a></div></li>
            <li><div class="ic">${ICON.mail}</div><div><small>Email</small><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></div></li>
            ${c.location ? `<li><div class="ic">${ICON.pin}</div><div><small>Location</small><strong>${esc(c.location)}</strong></div></li>` : ""}
            ${c.hours ? `<li><div class="ic">${ICON.clock}</div><div><small>Hours</small><strong>${esc(c.hours)}</strong></div></li>` : ""}
          </ul>
          <h3>Follow along</h3>
          <div class="socials">${socials(site)}</div>
        </div>
        <form class="form-card reveal" id="contact-form" novalidate>
          <h2 style="font-size:2rem">Send an enquiry</h2>
          <div class="form-grid">
            <div class="field"><label for="c-name">Full name</label><input id="c-name" name="name" required autocomplete="name"></div>
            <div class="field"><label for="c-phone">Phone / WhatsApp</label><input id="c-phone" name="phone" type="tel" required autocomplete="tel"></div>
            <div class="field"><label for="c-email">Email <small>(optional)</small></label><input id="c-email" name="email" type="email" autocomplete="email"></div>
            <div class="field"><label for="c-topic">Topic</label><select id="c-topic" name="topic">${topics.map(t => `<option ${t === topic ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>
            <div class="field full"><label for="c-msg">Message</label><textarea id="c-msg" name="message" required></textarea></div>
          </div>
          ${sendButtons()}
        </form>
      </div></section>`;
    }
  };

  /* ---------- reveal on scroll ---------- */
  function reveal() {
    const els = document.querySelectorAll(".reveal:not(.in)");
    if (!("IntersectionObserver" in window)) return els.forEach(e => e.classList.add("in"));
    const io = new IntersectionObserver((entries) => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    }), { rootMargin: "0px 0px -60px 0px", threshold: 0.05 });
    els.forEach(e => io.observe(e));
    // safety net: never leave content hidden (e.g. print, crawlers, background tabs)
    setTimeout(() => document.querySelectorAll(".reveal:not(.in)").forEach(e => {
      if (e.getBoundingClientRect().top < innerHeight * 1.5) e.classList.add("in");
    }), 2500);
    addEventListener("beforeprint", () => document.querySelectorAll(".reveal").forEach(e => e.classList.add("in")));
  }

  /* ---------- boot ---------- */
  (async () => {
    try {
      SITE = await load("data/site.json");
      const courses = (await load("data/courses.json")).sort((a, b) => a.step - b.step);
      header(SITE);
      app.innerHTML = await (pages[PAGE] || pages.home)(SITE);
      footer(SITE, courses);
      reveal();
      if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
    } catch (err) {
      console.error(err);
      app.innerHTML = `<div class="loading"><div class="center"><h2>Something went wrong</h2><p>${location.protocol === "file:"
        ? "This site loads its content from data files, so it must be opened through a web server (GitHub Pages, or a local server) — not by double-clicking the HTML file."
        : "Please refresh the page. If the problem continues, check the data files for a typo."}</p></div></div>`;
    }
  })();
})();
