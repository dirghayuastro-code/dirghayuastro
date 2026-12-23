/* =============================================================
   Dirghayu Astro: "Upcoming Courses" popup on the home page.
   Shows once each time a visitor opens the website.
   To change the text, edit COURSES below.
   To switch the popup off, change true to false on the next line.
   ============================================================= */
(() => {
  "use strict";
  const SHOW_POPUP = true;
  const WHATSAPP = "9779763234995";
  const COURSES = [
    { tag: "New batch", title: "Foundation Course", text: "Signs, planets, houses and how to read a basic chart. For complete beginners.", info: "Live online · 7 weeks · Nepali & English", link: "course.html?id=basic-astrology" },
    { tag: "Coming up", title: "Advanced Predictive Course", text: "Deep chart analysis, dispositors and timing events with dashas.", info: "Live online · 10 weeks · Nepali & English", link: "course.html?id=advanced-predictive-astrology" }
  ];

  const KEY = "da_courses_popup";
  const seen = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
  if (!SHOW_POPUP || seen() || !window.HTMLDialogElement) return;

  const css = `
  .cp{border:0;padding:0;width:min(760px,calc(100vw - 28px));max-width:none;max-height:calc(100dvh - 28px);overflow:auto;border-radius:24px;background:var(--ivory,#F7F4ED);color:var(--charcoal,#25231F);box-shadow:0 30px 80px -20px rgba(40,25,10,.6)}
  .cp::backdrop{background:rgba(37,28,18,.62)}
  .cp[open]{animation:cp-in .55s cubic-bezier(.2,.9,.3,1.15)}
  .cp[open]::backdrop{animation:cp-fade .4s}
  .cp-head{position:relative;overflow:hidden;text-align:center;padding:26px 56px 22px;color:#fff;background:linear-gradient(120deg,var(--brown,#6D493B),#8A5A34 55%,var(--gold-dark,#8A6333))}
  .cp-head::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(255,240,200,.6) 50%,transparent 65%);transform:translateX(-110%);animation:cp-shine 1.3s .5s 2 ease-out}
  .cp-head img{width:62px;height:62px;border-radius:50%;margin:0 auto 10px}
  .cp-head h2{margin:0;color:#fff;font-size:clamp(1.9rem,5vw,2.6rem)}
  .cp-x{position:absolute;z-index:1;top:12px;right:12px;width:44px;height:44px;border:0;border-radius:50%;background:rgba(255,255,255,.18);color:#fff;font-size:26px;line-height:1;cursor:pointer}
  .cp-x:hover{background:rgba(255,255,255,.32)}
  .cp-list{display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:20px 20px 8px}
  .cp-card{display:flex;flex-direction:column;align-items:flex-start;background:#fff;border:1.5px solid var(--gold-light,#D9C29B);border-radius:16px;padding:18px;animation:cp-up .5s .35s both}
  .cp-card+.cp-card{animation-delay:.55s}
  .cp-tag{background:#B4470C;color:#fff;border-radius:99px;padding:3px 13px;font-size:.86rem;font-weight:600;animation:cp-glow 1.6s 1s 4}
  .cp-card h3{margin:12px 0 6px;font-size:1.6rem}
  .cp-card p{margin:0 0 8px;line-height:1.5;font-size:1rem}
  .cp-card .cp-info{color:var(--muted,#6B645A);font-size:.92rem;margin-bottom:14px}
  .cp-card .btn{margin-top:auto}
  .cp-foot{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;padding:12px 20px 22px}
  @keyframes cp-in{from{opacity:0;transform:translateY(30px) scale(.92)}}
  @keyframes cp-fade{from{opacity:0}}
  @keyframes cp-up{from{opacity:0;transform:translateY(16px)}}
  @keyframes cp-shine{to{transform:translateX(110%)}}
  @keyframes cp-glow{50%{box-shadow:0 0 0 7px rgba(224,123,26,.28);background:#93380A}}
  @media (max-width:600px){.cp-list{grid-template-columns:1fr;gap:12px;padding:14px 14px 4px}.cp-head{padding:16px 54px 14px}.cp-head img{width:46px;height:46px;margin-bottom:6px}.cp-card{padding:14px}.cp-card h3{margin:8px 0 4px;font-size:1.45rem}.cp-card .cp-info{margin-bottom:10px}.cp-foot{padding:10px 14px 16px}}
  @media (prefers-reduced-motion:reduce){.cp,.cp *,.cp::backdrop,.cp-head::after{animation:none!important}}`;

  function show() {
    const style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);
    const d = document.createElement("dialog");
    d.className = "cp";
    d.setAttribute("aria-labelledby", "cp-title");
    d.innerHTML = `
      <div class="cp-head"><button class="cp-x" type="button" aria-label="Close">×</button>
        <img src="assets/img/logo.jpg" alt=""><h2 id="cp-title">Upcoming Courses</h2></div>
      <div class="cp-list">${COURSES.map(c => `
        <div class="cp-card"><span class="cp-tag">${c.tag}</span><h3>${c.title}</h3><p>${c.text}</p>
          <p class="cp-info">${c.info}</p><a class="btn btn--sm" href="${c.link}">See course details</a></div>`).join("")}
      </div>
      <div class="cp-foot"><a class="btn btn--wa btn--sm" target="_blank" rel="noopener" href="https://wa.me/${WHATSAPP}?text=${encodeURIComponent("Namaste! I would like to know about the upcoming courses.")}">Ask on WhatsApp</a>
        <button class="btn btn--ghost btn--sm cp-close" type="button">Continue to website</button></div>`;
    document.body.appendChild(d);
    const before = document.documentElement.style.overflow;
    d.addEventListener("close", () => { document.documentElement.style.overflow = before; d.remove(); });
    d.addEventListener("click", e => { if (e.target === d || e.target.closest(".cp-x,.cp-close")) d.close(); });
    document.documentElement.style.overflow = "hidden";
    d.showModal();
    try { sessionStorage.setItem(KEY, "1"); } catch { /* private window: it simply shows again */ }
  }

  /* wait until the page itself has loaded, so the popup never covers a blank screen */
  let tries = 0;
  const timer = setInterval(() => {
    if (document.querySelector(".site-footer")) { clearInterval(timer); setTimeout(show, 500); }
    else if (++tries > 100) clearInterval(timer);
  }, 150);
})();
