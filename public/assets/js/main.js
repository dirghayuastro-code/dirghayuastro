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
  const loadFile = (path) => fetch(path, { cache: "no-cache" }).then(r => {
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return path.endsWith(".json") ? r.json() : r.text();
  });
  /** Content loader: from the database when connected (admin-panel edits), otherwise the JSON files. */
  const load = (path) => cache[path] ||= (async () => {
    const live = await liveContent();
    if (live) {
      const key = path.replace(/^data\//, "").replace(/\.json$/, "");
      if (key in live) return live[key];
      if (path.startsWith("db-post:")) return live.postHtml[path.slice(8)] ?? "";
    }
    return loadFile(path);
  })();
  /** Sort courses by the admin panel order when available, otherwise by their step. */
  const byOrder = (a, b) => (a.order ?? a.step) - (b.order ?? b.step);
  const fmtDate = (d) => { try { return new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }); } catch { return d; } };
  let SITE = null;
  let RATINGS = null;   // approved-review averages (overall, per course, per service)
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
  /** Menu items; "Reviews" appears when the review system is available. */
  const navItems = () => CFG ? [...NAV.slice(0, -1), ["reviews", "Reviews", "reviews.html"], NAV[NAV.length - 1]] : NAV;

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
            ${navItems().map(([k, l, h]) => `<li><a href="${h}" class="${k === activeKey ? "active" : ""}" ${k === activeKey ? 'aria-current="page"' : ""}>${l}</a></li>`).join("")}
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
          <div><h4>Explore</h4><ul>${navItems().map(([, l, h]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul></div>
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

  const courseRating = (c) => RATINGS?.find(s => s.subject_type === "course" && s.subject_id === c.dbId);
  const courseCard = (c) => {
    const r = courseRating(c);
    return `
    <article class="card course-card reveal">
      <span class="tag">Level ${esc(c.step)} · ${esc(c.level)}</span>
      <h3>${esc(c.title)}</h3>
      ${r ? `<a class="card-rating" href="course.html?id=${encodeURIComponent(c.id)}#reviews">${starRow(r.average_rating)} <strong>${Number(r.average_rating).toFixed(1)}</strong> <span>(${r.review_count} review${r.review_count == 1 ? "" : "s"})</span></a>` : ""}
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
  };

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

  /* ---------- consultation symbols ----------
     Chosen from the words in the title. Each row: words, tile colours, symbol colour, drawing.
     An icon other than "sun" picked in the admin panel is used instead. */
  const topicSvg = (d) => `<svg viewBox="0 0 24 24" style="width:36px;height:36px" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const TOPICS = [
    [/marri|relation|match|love|partner|vivah/i, "#FFE3E6, #F8B9C2", "#A81E3C", '<circle cx="8.6" cy="15" r="5.4" fill="currentColor" fill-opacity=".14"/><circle cx="15.4" cy="15" r="5.4" fill="currentColor" fill-opacity=".14"/><path d="M12 7.6C10.4 6.4 9.1 5.3 9.1 3.9c0-1.7 2.1-2.2 2.9-.6.8-1.6 2.9-1.1 2.9.6 0 1.4-1.3 2.5-2.9 3.7z" fill="currentColor"/>'],
    [/abroad|foreign|visa|travel|overseas/i, "#DDF0FB, #A9D6F0", "#14598A", '<path d="M20.8 3.2c-1-1-2.6-.7-3.6.3L13.6 7 5.2 4.8 3.6 6.4l6.8 3.8-3.5 3.5-2.6-.4L3 14.6l3.7 2.7L9.4 21l1.3-1.3-.4-2.6 3.5-3.5 3.8 6.8 1.6-1.6L17 10.4l3.5-3.6c1-1 1.3-2.6.3-3.6z" fill="currentColor" fill-opacity=".2"/>'],
    [/career|job|profession|business|work/i, "#E3EEDD, #BBD6AC", "#2F6327", '<rect x="3" y="8" width="18" height="12" rx="2" fill="currentColor" fill-opacity=".14"/><path d="M8.5 8V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2M7 16.8l3.2-3 2.4 2 4.2-4.3M14 11.5h2.8v2.8"/>'],
    [/year|annual|varsh/i, "#FFEBC2, #F7CD7C", "#94560A", '<rect x="3.5" y="5" width="17" height="15.5" rx="2.2" fill="currentColor" fill-opacity=".14"/><path d="M3.5 9.4h17M8 3v3.6M16 3v3.6"/><path d="m12 11.2 1.1 2.3 2.5.3-1.8 1.8.4 2.5-2.2-1.2-2.2 1.2.4-2.5-1.8-1.8 2.5-.3z" fill="currentColor"/>'],
    [/health|disease|illness/i, "#FFE4DA, #F7BFA8", "#A83A17", '<path d="M12 20.5C6.4 16.6 3 13.4 3 9.3 3 4.6 9 3.200 12 7.400 15 3.200 21 4.600 21 9.300c0 4.100-3.400 7.300-9 11.200z" fill="currentColor" fill-opacity=".16"/><path d="M5.800 12h3l1.500-3 2.600 5.600L14.600 12h3.600"/>'],
    [/financ|money|wealth|loan/i, "#FFF0BF, #EFCF6A", "#80600A", '<ellipse cx="12" cy="6.500" rx="7" ry="3" fill="currentColor" fill-opacity=".2"/><path d="M5 6.500v5.500c0 1.700 3.100 3 7 3s7-1.300 7-3V6.500M5 12v5.500c0 1.700 3.100 3 7 3s7-1.300 7-3V12"/>'],
    [/stud|educat|exam/i, "#E4E6FB, #BFC4F0", "#3A3F94", '<path d="m12 4.500 10 4.700-10 4.700L2 9.200z" fill="currentColor" fill-opacity=".2"/><path d="M6.500 11.600v4.600c1.500 1.500 3.400 2.200 5.500 2.200s4-.7 5.500-2.200v-4.600M22 9.200v5.300"/>'],
    [/child|baby|santan/i, "#FCE4F1, #F1B8D7", "#94286A", '<circle cx="12" cy="12" r="8.500" fill="currentColor" fill-opacity=".14"/><path d="M8.700 14.300c.8 1.300 2 2 3.300 2s2.500-.7 3.300-2M9 10.500h.01M15 10.500h.01M12 3.500c-1.500 1-1 2.800.6 2.800"/>'],
    [/house|home|property|land|vastu/i, "#EFE6DA, #D9C1A2", "#6D493B", '<path d="M4 11.200 12 4l8 7.200V20H4z" fill="currentColor" fill-opacity=".14"/><path d="M2.500 12.500 12 4l9.500 8.500M9.800 20v-5.500h4.400V20"/>'],
    [/horoscope|birth|kundali|kundli|chart|personal|full/i, "#FBE3C4, #F4C98F", "#A4540C", '<rect x="3" y="3" width="18" height="18" rx=".8" fill="currentColor" fill-opacity=".1"/><path d="m3 3 18 18M21 3 3 21M12 3l9 9-9 9-9-9z"/>']
  ];
  const topicIcon = (s) => {
    const t = !s.icon || s.icon === "sun" ? TOPICS.find(x => x[0].test(s.title)) : null;
    return t ? `<div class="icon" style="background:linear-gradient(135deg, ${t[1]});color:${t[2]}">${topicSvg(t[3])}</div>`
      : `<div class="icon">${ICON[s.icon] || ICON.sun}</div>`;
  };

  const serviceCard = (s, withBook = true) => `
    <article class="card service-card reveal" id="${esc(s.id)}">
      ${topicIcon(s)}
      <h3>${esc(s.title)}</h3>
      <p>${esc(s.summary)}</p>
      <div class="sub">What's covered</div>
      <ul class="ticks">${s.covers.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      <div class="sub">You'll need to share</div>
      <ul class="ticks">${s.required.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      <div class="meta"><span>${ICON.screen}${esc(s.format)}</span></div>
      ${withBook ? `<div class="btn-row"><a class="btn btn--sm" href="consultation.html?service=${encodeURIComponent(s.id)}#book">Book a Consultation</a></div>` : ""}
    </article>`;

  /* ---------- payment QR (shown on every course page and the consultation page) ---------- */
  const PAY_QR = "assets/js/payment-qr.png";
  /* The blank border of the picture is hidden, so the code itself is large enough to scan.
     "top" is the card beside the page title. */
  const payBlock = (subject, top = false) => `
    <div class="pay-card${top ? "" : " reveal"}" style="background:#fff;border:1px solid var(--line);border-radius:var(--radius-lg);box-shadow:var(--shadow);padding:20px 22px 22px;width:100%;max-width:${top ? 340 : 380}px;margin:${top ? "0" : "18px"} auto 0;text-align:center;flex:0 1 340px">
      <h3 style="margin:0">Scan to pay</h3>
      <p style="margin:0 0 8px;font-size:.95rem;line-height:1.4">Nabil Bank QR</p>
      <div style="overflow:hidden;aspect-ratio:1;border:1px solid var(--line);border-radius:12px;background:#fff">
        <img src="${PAY_QR}" alt="Nabil Bank payment QR code" width="900" height="885"${top ? "" : ' loading="lazy"'} style="display:block;width:140.6%;max-width:none;height:auto;margin:-5.5% 0 0 -20.3%">
      </div>
      <p style="margin:10px 0 12px;font-size:.95rem;line-height:1.4">Please confirm your ${subject ? "seat" : "appointment"} and the fee with us first.</p>
      <div style="display:grid;gap:9px">
        <a class="btn btn--wa btn--sm" href="${wa(`Namaste! I have paid for ${subject || "a consultation"}. I am sending the screenshot.`)}" target="_blank" rel="noopener">${ICON.wa}Send payment screenshot</a>
        <a class="btn btn--ghost btn--sm" href="${PAY_QR}" download="dirghayu-astro-qr.png">Save QR to your phone</a>
      </div>
    </div>`;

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

  const pageHero = (eyebrow, title, text, crumbs = "", side = "") => `
    <section class="page-hero"><div class="wrap"${side ? ' style="display:flex;flex-wrap:wrap;gap:28px 56px;align-items:center"' : ""}>
      ${side ? '<div style="flex:1 1 420px;min-width:0">' : ""}
      ${crumbs ? `<div class="crumbs">${crumbs}</div>` : ""}
      <div class="eyebrow">${esc(eyebrow)}</div>
      <h1>${title}</h1>
      ${text ? `<p>${esc(text)}</p>` : ""}
      ${side ? `</div>${side}` : ""}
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
  /**
   * Contact / booking forms.
   * With the database connected (CFG): every enquiry is saved for the admin panel.
   *   "Send via WhatsApp" opens WhatsApp straight away AND saves a copy in the background.
   *   "Send Message" saves it and shows a confirmation.
   * Without it (plain static hosting): WhatsApp or email only, as before.
   */
  function wireForm(form, buildMessage, toEnquiry) {
    if (CFG && toEnquiry) return wireStoredForm(form, buildMessage, toEnquiry);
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

  function wireStoredForm(form, buildMessage, toEnquiry) {
    const status = form.querySelector(".form-status");
    const say = (msg, ok = true) => { status.textContent = msg; status.className = `form-status ${ok ? "ok" : "err"}`; };
    let token = "", widget = null, queued = null;

    const send = async (payload) => {
      const r = await fetch("api/enquiry", { method: "POST", keepalive: true, headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...payload, turnstileToken: token, source_page: location.pathname }) });
      token = ""; if (widget !== null) window.turnstile.reset(widget);
      const out = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(out.error || "Sorry, your message could not be saved."), { fields: out.details });
      return out;
    };
    const showFieldErrors = (fields = {}) => {
      form.querySelectorAll(".field-error").forEach(x => x.remove());
      for (const [k, v] of Object.entries(fields)) {
        const input = form.querySelector(`[data-key="${k}"], [name="${k}"]`);
        input?.closest(".field")?.insertAdjacentHTML("beforeend", `<p class="field-error">${esc(v)}</p>`);
      }
    };

    scriptOnce("https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit").then(() => {
      widget = window.turnstile.render(form.querySelector(".captcha"), {
        sitekey: CFG.turnstileSiteKey, theme: "light", appearance: "interaction-only",
        callback: (t) => { token = t; if (queued) { const p = queued; queued = null; send(p).catch(() => {}); } },
        "expired-callback": () => { token = ""; }, "error-callback": () => { token = ""; },
      });
    }).catch(() => { /* WhatsApp still works without the security check */ });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      showFieldErrors();
      const data = Object.fromEntries(new FormData(form).entries());
      const payload = { ...toEnquiry(data), website: data.website };
      const via = e.submitter?.value || "whatsapp";

      if (via === "whatsapp") {
        // Open WhatsApp immediately (pop-up blockers need this to happen right away).
        window.open(wa(buildMessage(data)), "_blank", "noopener");
        say("WhatsApp has opened with your details filled in — just press send. We've also saved a copy of your enquiry.");
        if (token) send(payload).catch(() => {}); else queued = payload;   // saved as soon as the check passes
        return;
      }

      if (!token) return say("Please wait a moment for the security check to finish, then press Send again.", false);
      const btns = form.querySelectorAll("[type=submit]"); btns.forEach(b => b.disabled = true);
      say("Sending…");
      try {
        const out = await send(payload);
        form.reset(); form.querySelector("select")?.dispatchEvent(new Event("change"));
        say(out.message || "Thank you! Your message has been received.");
      } catch (err) {
        showFieldErrors(err.fields);
        say(`${err.message} You can also send it on WhatsApp.`, false);
      } finally { btns.forEach(b => b.disabled = false); }
    });
  }

  const sendButtons = () => CFG ? `
    <div class="hp" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
    <div class="captcha"></div>
    <div class="btn-row" style="margin-top:22px">
      <button class="btn btn--wa" type="submit" value="whatsapp">${ICON.wa}Send via WhatsApp</button>
      <button class="btn btn--ghost" type="submit" value="save">${ICON.mail}Send Message</button>
    </div>
    <div class="form-status" role="status" aria-live="polite"></div>` : `
    <div class="btn-row" style="margin-top:22px">
      <button class="btn btn--wa" type="submit" value="whatsapp">${ICON.wa}Send via WhatsApp</button>
      <button class="btn btn--ghost" type="submit" value="email">${ICON.mail}Send via Email</button>
    </div>
    <div class="form-status" role="status" aria-live="polite"></div>`;

  /* ---------- reviews (live from the database, approved only) ---------- */
  // Uses the PUBLIC config served by /api/config.js. On plain static hosting
  // (no server functions) the config is missing and review features hide.
  let CFG;
  const loadConfig = () => CFG !== undefined ? Promise.resolve(CFG) : new Promise((resolve) => {
    if (window.DA_CONFIG) { CFG = window.DA_CONFIG; return resolve(CFG); }
    const s = document.createElement("script");
    s.src = "api/config.js";
    s.onload = () => { CFG = window.DA_CONFIG?.supabaseUrl ? window.DA_CONFIG : null; resolve(CFG); };
    s.onerror = () => { CFG = null; resolve(null); };
    document.head.append(s);
  });
  const sb = async (path, init = {}) => {
    const cfg = await loadConfig();
    if (!cfg) return null;
    const r = await fetch(`${cfg.supabaseUrl}/rest/v1/${path}`, { ...init, headers: { apikey: cfg.supabaseKey, "content-type": "application/json", ...(init.headers || {}) } });
    if (!r.ok) throw new Error(`reviews: ${r.status}`);
    return r.json();
  };
  const REVIEW_COLS = "id,customer_name,public_photo_url,course_id,service_id,subject_label,rating,body,is_featured,created_at";
  const getReviews = (filter = "", limit = 60) =>
    sb(`reviews?select=${REVIEW_COLS}&status=eq.approved${filter}&order=is_featured.desc,created_at.desc&limit=${limit}`).catch(() => null);
  const getStats = () => sb("rpc/public_review_stats", { method: "POST", body: "{}" }).catch(() => null);

  /* ---------- live content from the database (Phase 7) ---------- */
  // Reads only what the public is allowed to see (published rows, enforced by the database)
  // and reshapes it into the same form as the original JSON files, so the design is unchanged.
  // If anything fails, the site quietly falls back to the JSON files.
  let livePromise;
  function liveContent() {
    return livePromise ||= (async () => {
      const cfg = await loadConfig();
      if (!cfg || cfg.dataSource !== "supabase") return null;
      try {
        const [settings, about, sections, courses, modules, services, faqs, posts] = await Promise.all([
          sb("site_settings?select=*&limit=1"),
          sb("about_content?select=*&limit=1"),
          sb("homepage_sections?select=*&order=sort_order.asc"),
          sb("courses?select=*&status=eq.published&order=sort_order.asc"),
          sb("course_modules?select=course_id,title,topics,sort_order&order=sort_order.asc"),
          sb("consultation_services?select=*&status=eq.published&order=sort_order.asc"),
          sb("faqs?select=question,answer,show_on_home&is_published=eq.true&order=sort_order.asc"),
          sb("blog_posts?select=slug,title,excerpt,content_html,published_at,featured_image_id,seo_title,seo_description,blog_categories(name)&order=published_at.desc"),
        ]);
        const s = settings[0], a = about[0];
        if (!s || !a) throw new Error("site settings missing");
        // images chosen in the admin panel
        const imageIds = [a.portrait_id, ...sections.map(x => x.image_id), ...posts.map(p => p.featured_image_id)].filter(Boolean);
        const media = imageIds.length ? await sb(`media_assets?select=id,path&id=in.(${[...new Set(imageIds)].join(",")})`) : [];
        const img = (id) => { const m = media.find(x => x.id === id); return m ? `${cfg.supabaseUrl}/storage/v1/object/public/media/${m.path.split("/").map(encodeURIComponent).join("/")}` : null; };
        const sec = Object.fromEntries(sections.map(x => [x.key, x]));
        const hero = sec.hero || {}, cta = sec.cta || {};
        return {
          site: {
            brand: s.brand, tagline: s.tagline, description: s.description,
            contact: { whatsapp: s.whatsapp, whatsappDisplay: s.whatsapp_display, email: s.email, location: s.location, hours: s.hours },
            social: s.social || [], formEndpoint: "", copyrightYearFrom: s.copyright_from,
            hero: { eyebrow: hero.eyebrow, title: hero.title, text: hero.subtitle, highlights: hero.content?.highlights || [], image: img(hero.image_id) },
            teacher: {
              name: a.teacher_name, role: a.role, photo: img(a.portrait_id) || a.portrait_url, short: a.short_intro,
              approach: a.approach, about: a.biography, philosophy: a.philosophy, expect: a.expectations, qualifications: a.qualifications || [],
            },
            outcomes: sec.outcomes?.content?.items || [],
            bookingSteps: sec.consultations?.content?.steps || [],
            cta: { title: cta.title, text: cta.subtitle },
            sections: Object.fromEntries(sections.map(x => [x.key, { eyebrow: x.eyebrow, title: x.title, text: x.subtitle, visible: x.is_visible, order: x.sort_order }])),
          },
          courses: courses.map(c => ({
            id: c.slug, dbId: c.id, title: c.title, level: c.level, step: c.step, order: c.sort_order, featured: c.is_featured,
            summary: c.summary, forWho: c.for_who, keyTopics: c.key_topics, overview: c.overview,
            modules: modules.filter(m => m.course_id === c.id).map(m => ({ title: m.title, topics: m.topics })),
            format: c.format, language: c.language, duration: c.duration, access: c.access_validity, support: c.support,
            fee: c.fee_display, payment: c.payment_instructions,
          })),
          services: services.map(x => ({
            id: x.slug, title: x.title, icon: x.icon, summary: x.summary, covers: x.covers, required: x.required_info,
            format: [x.format, x.duration].filter(Boolean).join(" · "), fee: x.price_display, needsPartner: x.requires_partner,
          })),
          faqs: faqs.map(f => ({ q: f.question, a: f.answer, home: f.show_on_home })),
          posts: posts.map(p => ({
            id: p.slug, title: p.title, excerpt: p.excerpt, date: p.published_at.slice(0, 10), category: p.blog_categories?.name || "Article",
            image: img(p.featured_image_id), file: `db-post:${p.slug}`, html: true,
          })),
          postHtml: Object.fromEntries(posts.map(p => [p.slug, p.content_html])),
        };
      } catch (err) {
        console.warn("Live content unavailable, using the built-in files instead.", err);
        return null;
      }
    })();
  }

  /** Allow-list cleaner for article HTML written in the admin panel (defence in depth). */
  const ALLOWED_TAGS = { P: [], H2: [], H3: [], H4: [], STRONG: [], B: [], EM: [], I: [], U: [], UL: [], OL: [], LI: [],
    BLOCKQUOTE: [], BR: [], CODE: [], A: ["href"], IMG: ["src", "alt"], FIGURE: [], FIGCAPTION: [] };
  function cleanHtml(html) {
    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
    const walk = (node) => {
      for (const el of [...node.children]) {
        walk(el);
        if (!ALLOWED_TAGS[el.tagName]) {
          if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "TEMPLATE"].includes(el.tagName)) el.remove(); else el.replaceWith(...el.childNodes);
          continue;
        }
        for (const at of [...el.attributes]) {
          if (!ALLOWED_TAGS[el.tagName].includes(at.name) || /^\s*(javascript|data|vbscript):/i.test(at.value)) el.removeAttribute(at.name);
        }
        if (el.tagName === "A") { el.setAttribute("rel", "noopener"); if (/^https?:/i.test(el.getAttribute("href") || "")) el.setAttribute("target", "_blank"); }
        if (el.tagName === "IMG") el.setAttribute("loading", "lazy");
      }
    };
    const root = doc.body.firstElementChild; walk(root);
    return root.innerHTML;
  }

  const starRow = (n, cls = "") => `<span class="stars ${cls}" role="img" aria-label="${n} out of 5 stars">${[1, 2, 3, 4, 5].map(i => `<span class="${i <= Math.round(n) ? "on" : ""}">★</span>`).join("")}</span>`;
  const fmtStamp = (d) => new Date(d).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  const reviewCard = (r) => `
    <figure class="card review-card reveal" style="margin:0">
      ${starRow(r.rating)}
      <blockquote>${esc(r.body).replace(/\n/g, "<br>")}</blockquote>
      <figcaption class="who">
        ${r.public_photo_url ? `<img src="${esc(r.public_photo_url)}" alt="" loading="lazy" width="44" height="44">` : `<span class="initial" aria-hidden="true">${esc(r.customer_name.trim()[0] || "?").toUpperCase()}</span>`}
        <span>${esc(r.customer_name)}<small>${esc(r.subject_label)} · ${fmtStamp(r.created_at)}</small></span>
      </figcaption>
    </figure>`;

  const ratingSummary = (stat, label = "") => stat && stat.review_count > 0 ? `
    <div class="rating-summary reveal">
      <strong>${Number(stat.average_rating).toFixed(1)}</strong>
      <div>${starRow(stat.average_rating, "lg")}<span>${label}Based on ${stat.review_count} review${stat.review_count == 1 ? "" : "s"}</span></div>
    </div>` : "";

  /** Load a third-party script once. */
  const scriptOnce = (src) => (scriptOnce[src] ||= new Promise((res, rej) => {
    const s = Object.assign(document.createElement("script"), { src, async: true, onload: res, onerror: rej });
    document.head.append(s);
  }));

  /** Shrink a photo in the browser (max 1200 px, WebP) before sending. */
  async function shrinkPhoto(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Please choose a JPEG, PNG or WebP photo.");
    if (file.size > 15 * 1024 * 1024) throw new Error("That photo is too large. Please choose one under 15 MB.");
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement("canvas"), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    let url = c.toDataURL("image/webp", 0.82);
    if (!url.startsWith("data:image/webp")) url = c.toDataURL("image/jpeg", 0.85);
    if (url.length * 0.75 > 3 * 1024 * 1024) throw new Error("That photo is still too large after resizing.");
    return url;
  }

  function wireReviewForm(form, cfg) {
    const status = form.querySelector(".form-status");
    let token = "", widget = null, photo = null;
    const showErr = (msg, fields = {}) => {
      form.querySelectorAll(".field-error").forEach(e => e.remove());
      for (const [k, v] of Object.entries(fields)) {
        const anchor = form.querySelector(`[data-field="${k}"]`);
        anchor?.insertAdjacentHTML("beforeend", `<p class="field-error">${esc(v)}</p>`);
      }
      status.textContent = msg; status.className = "form-status err";
    };
    // Turnstile (free CAPTCHA from Cloudflare)
    // The script's onload has fired, so render directly (turnstile.ready() is not for async-loaded scripts).
    scriptOnce("https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit").then(() => {
      widget = window.turnstile.render(form.querySelector(".captcha"), {
        sitekey: cfg.turnstileSiteKey, theme: "light",
        callback: (t) => { token = t; }, "expired-callback": () => { token = ""; }, "error-callback": () => { token = ""; },
      });
    }).catch(() => showErr("The security check could not load. Please check your connection and refresh the page."));

    const photoInput = form.querySelector("[name=photo]");
    photoInput.addEventListener("change", async () => {
      const f = photoInput.files[0]; photo = null;
      const prev = form.querySelector(".photo-preview"); prev.innerHTML = "";
      if (!f) return;
      try { photo = await shrinkPhoto(f); prev.innerHTML = `<img src="${photo}" alt="Your photo"><button type="button" class="link">Remove</button>`; }
      catch (e) { photoInput.value = ""; showErr(e.message, { photo: e.message }); }
    });
    form.querySelector(".photo-preview").addEventListener("click", (e) => {
      if (e.target.matches("button")) { photo = null; photoInput.value = ""; e.currentTarget.innerHTML = ""; }
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const d = new FormData(form);
      const fieldErrs = {};
      if (!d.get("rating")) fieldErrs.rating = "Please choose a star rating.";
      if ((d.get("body") || "").trim().length < 20) fieldErrs.body = "Please write at least 20 characters.";
      if (!form.reportValidity() || Object.keys(fieldErrs).length) return showErr("Please check the highlighted fields.", fieldErrs);
      if (!token) return showErr("Please complete the security check above the button.");
      const btn = form.querySelector("[type=submit]"); btn.disabled = true;
      status.textContent = "Sending…"; status.className = "form-status ok";
      try {
        const r = await fetch("api/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
          name: d.get("name"), email: d.get("email"), rating: Number(d.get("rating")), body: d.get("body"),
          subject: d.get("subject"), consent: d.get("consent") === "on", photo, website: d.get("website"), turnstileToken: token,
        }) });
        const out = await r.json().catch(() => ({}));
        if (!r.ok) throw Object.assign(new Error(out.error || "Sorry, your review could not be sent. Please try again."), { fields: out.details });
        form.innerHTML = `<div class="thanks"><div class="big">✦</div><h3>Thank you!</h3><p>${esc(out.message || "Your review has been received.")}</p></div>`;
      } catch (err) {
        showErr(err.message, err.fields || {});
        btn.disabled = false;
        if (widget !== null) { window.turnstile.reset(widget); token = ""; }
      }
    });
  }

  const reviewForm = (options, preselect) => `
    <form class="form-card review-form reveal" id="review-form" novalidate>
      <div class="form-grid">
        <div class="field full" data-field="subject"><label for="r-subject">What are you reviewing?</label>
          <select id="r-subject" name="subject" required>${options.map(([v, l]) => `<option value="${esc(v)}" ${v === preselect ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></div>
        <div class="field full" data-field="rating"><span class="label">Your rating</span>
          <div class="star-input" role="radiogroup" aria-label="Rating">
            ${[5, 4, 3, 2, 1].map(n => `<input type="radio" id="r-star${n}" name="rating" value="${n}"><label for="r-star${n}" title="${n} star${n > 1 ? "s" : ""}">★<span class="sr">${n} star${n > 1 ? "s" : ""}</span></label>`).join("")}
          </div></div>
        <div class="field full" data-field="body"><label for="r-body">Your review <small>(at least 20 characters)</small></label>
          <textarea id="r-body" name="body" required minlength="20" maxlength="2000" placeholder="What did you learn? How was the teaching or the consultation?"></textarea></div>
        <div class="field" data-field="name"><label for="r-name">Your name <small>(as it should appear)</small></label>
          <input id="r-name" name="name" required minlength="2" maxlength="80" autocomplete="name"></div>
        <div class="field" data-field="email"><label for="r-email">Email <small>(optional, never shown)</small></label>
          <input id="r-email" name="email" type="email" maxlength="200" autocomplete="email"></div>
        <div class="field full" data-field="photo"><label for="r-photo">Your photo <small>(optional)</small></label>
          <input id="r-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp"><div class="photo-preview"></div></div>
        <div class="hp" aria-hidden="true"><label for="r-website">Website</label><input id="r-website" name="website" tabindex="-1" autocomplete="off"></div>
        <div class="field full" data-field="consent"><label class="check"><input type="checkbox" name="consent" required>
          <span>I agree that my name, rating, review and photo (if added) may be published on this website.</span></label></div>
      </div>
      <div class="captcha"></div>
      <div class="btn-row" style="margin-top:18px"><button class="btn" type="submit">Submit Review</button></div>
      <div class="form-status" role="status" aria-live="polite"></div>
      <p class="form-note">Reviews are checked before they are published. Your email is used only if we need to contact you about your review.</p>
    </form>`;

  const notFound = (title, text, href, label) => {
    document.title = `${title} — ${SITE.brand}`;
    document.querySelector('meta[name="robots"]') || document.head.insertAdjacentHTML("beforeend", '<meta name="robots" content="noindex">');
    return `${pageHero("Not found", esc(title), text)}
      <section class="section" style="padding-top:10px"><div class="wrap"><div class="btn-row"><a class="btn" href="${href}">${esc(label)}</a><a class="btn btn--ghost" href="index.html">Home</a></div></div></section>`;
  };

  /* ---------- pages ---------- */
  const pages = {
    async home(site) {
      const [courses, services, posts, videos, faqs, testimonials] = await Promise.all(
        ["courses", "services", "posts", "videos", "faqs", "testimonials"].map(n => load(`data/${n}.json`)));
      const ordered = [...courses].sort(byOrder);
      const featured = ordered.filter(c => c.featured).slice(0, 3);
      const t = site.teacher, h = site.hero;
      const title = esc(h.title).replace(/(Basic to Advanced)/, "<em>$1</em>");
      const latest = [...videos.slice(0, 3).map(v => videoCard(v)), ...posts.slice(0, 3 - Math.min(videos.length, 3)).map(postCard)];
      const [liveReviews, stats] = await Promise.all([getReviews("", 3), getStats()]);
      const overall = stats?.find(s => s.subject_type === "all");
      const homeFaqs = (faqs.some(f => "home" in f) ? faqs.filter(f => f.home) : faqs).slice(0, 6);

      // Section headings come from the admin panel (Homepage screen) when connected.
      const S = site.sections || {};
      const head = (key, eyebrow, ttl, text, center = false) =>
        sectionHead(S[key]?.eyebrow || eyebrow, esc(S[key]?.title || ttl), S[key] ? S[key].text : text, center);

      const blocks = {
        hero: `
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
          ${overall?.review_count > 0 ? `<a class="hero-rating" href="reviews.html">${starRow(overall.average_rating)}<strong>${Number(overall.average_rating).toFixed(1)}</strong><span>from ${overall.review_count} student review${overall.review_count == 1 ? "" : "s"} →</span></a>`
            : CFG ? `<a class="hero-rating" href="reviews.html#write"><span class="stars">★★★★★</span><span>Studied with us? Share your experience →</span></a>` : ""}
        </div>
        <div class="hero-figure reveal">
          <div class="hero-arch"><img src="${esc(h.image || t.photo)}" alt="${esc(t.name)}, teacher at ${esc(site.brand)}" width="760" height="864"></div>
          <div class="hero-badge"><img src="assets/img/logo.jpg" alt=""><div><strong>${esc(t.name)}</strong><small>Your Jyotish teacher</small></div></div>
        </div>
      </div></section>`,

        learning_path: `
      <section class="section section--white"><div class="wrap">
        ${head("learning_path", "Your learning path", "From first principles to confident prediction", "Three courses, one clear journey. Each level builds directly on the one before it.", true)}
        ${pathBlock(ordered)}
      </div></section>`,

        featured_courses: featured.length ? `
      <section class="section"><div class="wrap">
        ${head("featured_courses", "Featured courses", "Choose where to begin", "Every course includes live classes, recordings, notes and doubt-clearing support.")}
        <div class="grid grid-3">${featured.map(courseCard).join("")}</div>
      </div></section>` : "",

        teacher: `
      <section class="section section--beige"><div class="wrap teacher">
        <div class="teacher-photo reveal"><img src="${esc(t.photo)}" alt="${esc(t.name)}" loading="lazy"></div>
        <div class="reveal">
          <div class="eyebrow">${esc(S.teacher?.eyebrow || "Meet the teacher")}</div>
          <h2>${esc(t.name)}</h2>
          <p class="role">${esc(t.role)}</p>
          <blockquote>${esc(t.short)}</blockquote>
          <ul class="approach">${t.approach.map(a => `<li>${esc(a)}</li>`).join("")}</ul>
          <a class="btn btn--ghost" href="about.html">More about ${esc(t.name)} ${ICON.arrow}</a>
        </div>
      </div></section>`,

        outcomes: `
      <section class="section section--dark"><div class="wrap">
        ${head("outcomes", "What you will learn", "Practical skills, not just theory", "By the end of the course path you will be able to read and time a chart on your own.", true)}
        <div class="outcomes reveal">${site.outcomes.map((o, i) => `
          <div class="outcome"><div class="glyph">${GLYPHS[i % GLYPHS.length]}</div><h3>${esc(o.title)}</h3><p>${esc(o.text)}</p></div>`).join("")}
        </div>
      </div></section>`,

        latest_content: latest.length ? `
      <section class="section"><div class="wrap">
        ${head("latest_content", "Free learning", "Latest lessons & articles", "Short, clear explanations of key ideas in Vedic astrology.")}
        <div class="grid grid-3">${latest.join("")}</div>
        <div class="btn-row mt-lg" style="justify-content:center">
          <a class="btn btn--ghost" href="blog.html">Read Astrology Articles</a>
          ${site.social.find(s => s.name === "YouTube") ? `<a class="btn btn--ghost" href="${esc(site.social.find(s => s.name === "YouTube").url)}" target="_blank" rel="noopener">Watch Free Lessons</a>` : ""}
        </div>
      </div></section>` : "",

        consultations: services.length ? `
      <section class="section section--white"><div class="wrap">
        ${head("consultations", "Consultations", "Personal guidance from your birth chart", "Alongside teaching, one-to-one consultations are available online.")}
        <div class="grid grid-3">${services.map(s => serviceCard(s)).join("")}</div>
      </div></section>` : "",

        reviews: liveReviews?.length ? `
      <section class="section section--reviews"><div class="wrap">
        ${head("reviews", "Student feedback", "In our students' words", "", true)}
        ${ratingSummary(overall)}
        <div class="grid grid-3">${liveReviews.map(reviewCard).join("")}</div>
        <div class="btn-row mt-lg" style="justify-content:center">
          <a class="btn btn--ghost" href="reviews.html">Read all reviews</a>
          <a class="btn btn--ghost" href="reviews.html#write">Write a review</a>
        </div>
      </div></section>` : testimonials.length ? `
      <section class="section"><div class="wrap">
        ${head("reviews", "Student feedback", "In our students' words", "", true)}
        ${testimonialBlock(testimonials)}
      </div></section>` : CFG ? `
      <section class="section section--reviews"><div class="wrap">
        <div class="review-invite reveal">
          <div class="stars lg" aria-hidden="true"><span class="on">★</span><span class="on">★</span><span class="on">★</span><span class="on">★</span><span class="on">★</span></div>
          <div class="eyebrow">${esc(S.reviews?.eyebrow || "Student feedback")}</div>
          <h2>Learned with us? We'd love to hear from you</h2>
          <p>Your review helps future students choose the right course. It takes two minutes.</p>
          <a class="btn" href="reviews.html#write">Write a Review</a>
        </div>
      </div></section>` : "",

        faq: homeFaqs.length ? `
      <section class="section ${liveReviews?.length || testimonials.length ? "section--beige" : ""}"><div class="wrap">
        ${head("faq", "FAQ", "Frequently asked questions", "", true)}
        ${faqBlock(homeFaqs)}
        <p class="center mt-lg"><a href="contact.html">Still have a question? Contact us →</a></p>
      </div></section>` : "",

        cta: ctaBanner(site),
      };

      // Order and visibility from the admin panel; the original order otherwise.
      // (The database doesn't send hidden sections to visitors at all, so "missing" means hidden.)
      const fromDb = Object.keys(S).length > 0;
      const keys = Object.keys(blocks)
        .filter(k => (fromDb ? S[k] && S[k].visible !== false : true))
        .sort((a, b) => (S[a]?.order ?? 0) - (S[b]?.order ?? 0));
      return keys.map(k => blocks[k]).join("\n");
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
          ${t.qualifications?.length ? `<h3>Qualifications & experience</h3>
          <ul class="ticks">${t.qualifications.map(q => `<li><strong>${esc(q.title)}</strong>${q.detail ? ` — ${esc(q.detail)}` : ""}${q.year ? ` <small>(${esc(q.year)})</small>` : ""}</li>`).join("")}</ul>` : ""}
          <div class="btn-row" style="margin-top:26px">
            <a class="btn" href="courses.html">Explore Courses</a>
            <a class="btn btn--ghost" href="${wa(`Namaste ${t.name} ji! I have a question.`)}" target="_blank" rel="noopener">Ask a Question on WhatsApp</a>
          </div>
        </div>
      </div></section>
      <section class="section section--white"><div class="wrap">
        ${sectionHead("Teaching philosophy", "How I teach", "", true)}
        <div class="grid grid-3">${t.philosophy.map((p, i) => `
          <div class="card reveal"><div class="outcome-glyph" style="font-family:var(--font-head);font-size:2.4rem;color:var(--gold);line-height:1;margin-bottom:12px">${GLYPHS[i % GLYPHS.length]}</div><h3>${esc(p.title)}</h3><p style="color:var(--muted);margin:0">${esc(p.text)}</p></div>`).join("")}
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
      const ordered = [...courses].sort(byOrder);
      return `
      ${pageHero("Courses", "Vedic Astrology Courses", "A complete path from your first chart to confident prediction. Start at the level that fits you.", "", payBlock("a course", true))}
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
      const c = courses.find(x => x.id === qs("id"));
      if (!c) return notFound("Course not found", "This course may have been renamed or is no longer offered.", "courses.html", "See all courses");
      document.title = `${c.title} — ${site.brand}`;
      const others = courses.filter(x => x.id !== c.id).sort(byOrder);
      const enrolMsg = `Namaste! I would like to enrol in the ${c.title} course. Please share the next batch date and fee details.`;
      // Reviews for this course (only when the database is connected)
      let courseReviews = "";
      const dbCourse = (await sb(`courses?select=id&slug=eq.${encodeURIComponent(c.id)}&status=eq.published`).catch(() => null))?.[0];
      if (dbCourse) {
        const [list, stats] = await Promise.all([getReviews(`&course_id=eq.${dbCourse.id}`, 6), getStats()]);
        const stat = stats?.find(s => s.subject_type === "course" && s.subject_id === dbCourse.id);
        courseReviews = `<section class="section" id="reviews"><div class="wrap">
          ${sectionHead("Student reviews", `What students say about ${esc(c.title)}`, "", true)}
          ${list?.length ? `${ratingSummary(stat)}<div class="grid grid-3">${list.map(reviewCard).join("")}</div>`
            : `<div class="empty">No reviews for this course yet.</div>`}
          <div class="btn-row mt-lg" style="justify-content:center">
            <a class="btn btn--ghost" href="reviews.html?subject=${encodeURIComponent(`course:${dbCourse.id}`)}#write">Took this course? Write a review</a>
          </div>
        </div></section>`;
      }
      return `
      ${pageHero(`Level ${c.step} · ${c.level}`, esc(c.title), c.summary, `<a href="index.html">Home</a> / <a href="courses.html">Courses</a> / ${esc(c.title)}`, payBlock(`the ${c.title} course`, true))}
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
          ${payBlock(`the ${c.title} course`)}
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
      ${courseReviews}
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
          const s = services.find(x => x.id === sel.value);
          partner.classList.toggle("hidden", !s?.needsPartner);
          partner.querySelectorAll("input").forEach(i => i.required = !!s?.needsPartner && i.dataset.req === "1");
        };
        sel.addEventListener("change", sync); sync();
        wireForm(form, d => [
          `Namaste! I would like to book a consultation.`, ``,
          `Service: ${services.find(x => x.id === d.service)?.title || d.service}`, `Name: ${d.name}`, `Phone/WhatsApp: ${d.phone}`, d.email ? `Email: ${d.email}` : "",
          `Date of birth: ${d.dob}`, `Time of birth: ${d.tob || "Not known"}`, `Place of birth: ${d.pob}`,
          d.p_name ? `\nPartner: ${d.p_name}\nPartner DOB: ${d.p_dob}\nPartner time of birth: ${d.p_tob || "Not known"}\nPartner place of birth: ${d.p_pob}` : "",
          d.message ? `\nQuestion/focus: ${d.message}` : ""
        ].filter(Boolean).join("\n"), d => ({
          kind: "consultation", service: d.service, name: d.name, phone: d.phone, email: d.email, message: d.message,
          birth_date: d.dob, birth_time: d.tob, birth_place: d.pob,
          partner_name: d.p_name, partner_birth_date: d.p_dob, partner_birth_time: d.p_tob, partner_birth_place: d.p_pob,
        }));
      });
      return `
      ${pageHero("Consultation", "Personal Astrology Consultations", "Clear, honest guidance based on your birth chart — delivered online by video or phone call.", "", payBlock("", true))}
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
              <select id="service" name="service" required>${services.map(s => `<option value="${esc(s.id)}" ${s.id === pre ? "selected" : ""}>${esc(s.title)}</option>`).join("")}</select></div>
            <div class="field"><label for="name">Full name</label><input id="name" name="name" required autocomplete="name"></div>
            <div class="field"><label for="phone">Phone / WhatsApp</label><input id="phone" name="phone" type="tel" required autocomplete="tel"></div>
            <div class="field full"><label for="email">Email <small>(optional)</small></label><input id="email" name="email" type="email" autocomplete="email"></div>
            <div class="field"><label for="dob">Date of birth</label><input id="dob" name="dob" data-key="birth_date" type="date" required></div>
            <div class="field"><label for="tob">Time of birth <small>(as exact as possible)</small></label><input id="tob" name="tob" data-key="birth_time" type="time"></div>
            <div class="field full"><label for="pob">Place of birth <small>(city, district, country)</small></label><input id="pob" name="pob" data-key="birth_place" required></div>
            <div class="form-grid full partner hidden">
              <div class="fieldset-title">Partner's details</div>
              <div class="field full"><label for="p_name">Partner's name</label><input id="p_name" name="p_name" data-key="partner_name" data-req="1"></div>
              <div class="field"><label for="p_dob">Partner's date of birth</label><input id="p_dob" name="p_dob" data-key="partner_birth_date" type="date" data-req="1"></div>
              <div class="field"><label for="p_tob">Partner's time of birth</label><input id="p_tob" name="p_tob" data-key="partner_birth_time" type="time"></div>
              <div class="field full"><label for="p_pob">Partner's place of birth</label><input id="p_pob" name="p_pob" data-key="partner_birth_place" data-req="1"></div>
            </div>
            <div class="field full"><label for="message">Your question or area of focus <small>(optional)</small></label><textarea id="message" name="message"></textarea></div>
          </div>
          ${sendButtons()}
          <p class="form-note">Your details are used only to prepare your consultation and are never shared.</p>
        </form>
      </div></section>
      <section class="section section--beige" id="pay"><div class="wrap">
        ${sectionHead("Payment", "Pay for your consultation", "", true)}
        ${payBlock()}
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
      const p = posts.find(x => x.id === qs("id"));
      if (!p) return notFound("Article not found", "This article may have been moved or is no longer available.", "blog.html", "Back to the blog");
      const body = await load(p.file);
      document.title = `${p.title} — ${site.brand}`;
      document.querySelector('meta[name="description"]')?.setAttribute("content", p.excerpt);
      const more = posts.filter(x => x.id !== p.id).slice(0, 2);
      return `
      ${pageHero(`${p.category} · ${fmtDate(p.date)}`, esc(p.title), p.excerpt, `<a href="index.html">Home</a> / <a href="blog.html">Blog</a>`)}
      <section class="section" style="padding-top:10px"><div class="wrap">
        <article class="prose reveal">${p.html ? cleanHtml(body) : md(body)}</article>
        <div class="btn-row mt-lg"><a class="btn" href="courses.html">Explore Courses</a><a class="btn btn--ghost" href="blog.html">More articles</a></div>
      </div></section>
      ${more.length ? `<section class="section section--white"><div class="wrap">${sectionHead("Keep reading", "More articles", "")}<div class="grid grid-2">${more.map(postCard).join("")}</div></div></section>` : ""}`;
    },

    async reviews(site) {
      const cfg = await loadConfig();
      const hero = pageHero("Reviews", "Student Reviews", "Honest feedback from students and consultation clients. Every review comes from a real person and is checked before it appears.");
      if (!cfg) return `${hero}<section class="section"><div class="wrap"><div class="empty">Reviews are coming soon.</div></div></section>${ctaBanner(site)}`;
      const [list, stats, dbCourses, dbServices] = await Promise.all([
        getReviews("", 200), getStats(),
        sb("courses?select=id,title,slug&status=eq.published&order=sort_order.asc").catch(() => []),
        sb("consultation_services?select=id,title&status=eq.published&order=sort_order.asc").catch(() => []),
      ]);
      const options = [["", "Choose…"],
        ...(dbCourses || []).map(c => [`course:${c.id}`, `Course: ${c.title}`]),
        ...(dbServices || []).map(s => [`service:${s.id}`, `Consultation: ${s.title}`]),
        ["general", "Dirghayu Astro in general"]];
      const pre = qs("subject") || ((dbCourses || []).find(c => c.slug === qs("course")) ? `course:${dbCourses.find(c => c.slug === qs("course")).id}` : "");
      const overall = stats?.find(s => s.subject_type === "all");
      const subjects = [...new Set((list || []).map(r => r.subject_label))];
      setTimeout(() => {
        wireReviewForm(document.getElementById("review-form"), cfg);
        document.querySelectorAll(".filter").forEach(b => b.addEventListener("click", () => {
          document.querySelectorAll(".filter").forEach(x => x.classList.toggle("active", x === b));
          document.querySelectorAll("[data-subject]").forEach(el => el.classList.toggle("hidden", b.dataset.f !== "All" && el.dataset.subject !== b.dataset.f));
        }));
      });
      return `
      ${hero}
      <section class="section" style="padding-top:20px"><div class="wrap">
        ${list?.length ? `
          ${ratingSummary(overall)}
          ${subjects.length > 1 ? `<div class="filters">${["All", ...subjects].map((s, i) => `<button class="filter ${i ? "" : "active"}" data-f="${esc(s)}">${esc(s)}</button>`).join("")}</div>` : ""}
          <div class="grid grid-3">${list.map(r => reviewCard(r).replace('<figure class="card', `<figure data-subject="${esc(r.subject_label)}" class="card`)).join("")}</div>`
          : `<div class="empty">No reviews yet. If you have taken a course or a consultation, you can be the first to share your experience.</div>`}
      </div></section>
      <section class="section section--beige" id="write"><div class="wrap" style="max-width:860px">
        ${sectionHead("Share your experience", "Write a review", "Your feedback helps future students choose the right course.", true)}
        ${reviewForm(options, pre)}
      </div></section>`;
    },

    async contact(site) {
      const courses = await load("data/courses.json");
      const topic = qs("topic");
      const c = site.contact;
      setTimeout(() => wireForm(document.getElementById("contact-form"), d => [
        `Namaste! I have an enquiry.`, ``, `Topic: ${d.topic}`, `Name: ${d.name}`, `Phone: ${d.phone}`, d.email ? `Email: ${d.email}` : null, ``, d.message
      ].filter(x => x !== null).join("\n"), d => ({
        kind: "contact", topic: d.topic, name: d.name, phone: d.phone, email: d.email, message: d.message,
      })));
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
          <p class="form-note">Your details are used only to reply to your enquiry and are never shared.</p>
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
      const courses = (await load("data/courses.json")).sort(byOrder);
      await loadConfig();
      RATINGS = CFG ? await getStats() : null;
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
