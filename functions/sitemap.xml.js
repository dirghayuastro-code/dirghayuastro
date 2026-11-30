// GET /sitemap.xml — every public page, course and article, for search engines.
import { select } from "./_lib/supabase.js";

const PAGES = ["", "about", "courses", "consultation", "blog", "reviews", "contact"];
const xmlEsc = (s) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]));

export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  const urls = PAGES.map((p) => ({ loc: `${origin}/${p}` }));
  try {
    const [courses, posts] = await Promise.all([
      select(env, "courses", "slug,updated_at", { status: "eq.published", order: "sort_order.asc" }),
      select(env, "blog_posts", "slug,updated_at", { status: "in.(published,scheduled)", published_at: `lte.${new Date().toISOString()}`, order: "published_at.desc" }),
    ]);
    for (const c of courses) urls.push({ loc: `${origin}/course?id=${c.slug}`, lastmod: c.updated_at });
    for (const p of posts) urls.push({ loc: `${origin}/post?id=${p.slug}`, lastmod: p.updated_at });
  } catch (e) {
    console.error("sitemap: database unavailable, listing main pages only:", e.message);
  }
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${xmlEsc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod.slice(0, 10)}</lastmod>` : ""}</url>`).join("\n")}
</urlset>
`;
  return new Response(body, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
