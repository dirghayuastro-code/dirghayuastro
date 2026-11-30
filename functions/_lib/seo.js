// Server-side page titles and sharing tags, so links shared on WhatsApp, Facebook
// and Google show the real course / article title instead of a generic one.
import { select } from "./supabase.js";

const clip = (s = "", n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

/** Rewrite <title>, description and Open Graph tags in a static HTML page. */
export function withMeta(response, { title, description, url, image }) {
  const set = (attr) => ({ element(el) { el.setAttribute("content", attr); } });
  let rw = new HTMLRewriter()
    .on("title", { element(el) { el.setInnerContent(title); } })
    .on('meta[name="description"]', set(description))
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(description))
    .on("head", { element(el) {
      el.append(`<link rel="canonical" href="${url.replace(/"/g, "%22")}">`, { html: true });
      el.append(`<meta property="og:url" content="${url.replace(/"/g, "%22")}">`, { html: true });
    } });
  if (image) rw = rw.on('meta[property="og:image"]', set(image));
  return rw.transform(response);
}

/** Serve a static page, adding database-driven meta tags when possible. Never fails the page. */
export async function servePageWithMeta({ request, env }, lookup) {
  const page = await env.ASSETS.fetch(request);
  if (!page.ok || env.DATA_SOURCE !== "supabase" || !env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return page;
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id") || "";
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) return page;
    const [brand] = await select(env, "site_settings", "brand", { limit: "1" });
    const meta = await lookup(env, id);
    if (!meta) return page;
    return withMeta(page, {
      title: `${clip(meta.title, 70)} — ${brand?.brand || "Dirghayu Astro"}`,
      description: clip(meta.description || "", 170),
      url: `${url.origin}${url.pathname}?id=${id}`,
      image: meta.image,
    });
  } catch (e) {
    console.error("meta tags skipped:", e.message);
    return page;
  }
}

export async function courseMeta(env, slug) {
  const [c] = await select(env, "courses", "title,summary,seo_title,seo_description", { slug: `eq.${slug}`, status: "eq.published", limit: "1" });
  return c && { title: c.seo_title || c.title, description: c.seo_description || c.summary };
}

export async function postMeta(env, slug) {
  const [p] = await select(env, "blog_posts", "title,excerpt,seo_title,seo_description,media_assets(path)", {
    slug: `eq.${slug}`, status: "in.(published,scheduled)", published_at: `lte.${new Date().toISOString()}`, limit: "1",
  });
  if (!p) return null;
  const path = p.media_assets?.path;
  return {
    title: p.seo_title || p.title,
    description: p.seo_description || p.excerpt,
    image: path ? `${env.SUPABASE_URL}/storage/v1/object/public/media/${path.split("/").map(encodeURIComponent).join("/")}` : null,
  };
}
