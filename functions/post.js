// GET /post?id=<slug> — the static article page, with that article's title, excerpt and image in the meta tags.
import { servePageWithMeta, postMeta } from "./_lib/seo.js";

export const onRequestGet = (ctx) => servePageWithMeta(ctx, postMeta);
