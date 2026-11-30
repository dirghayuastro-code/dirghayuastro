// GET /course?id=<slug> — the static course page, with that course's title and description in the meta tags.
import { servePageWithMeta, courseMeta } from "./_lib/seo.js";

export const onRequestGet = (ctx) => servePageWithMeta(ctx, courseMeta);
