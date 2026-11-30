# Dirghayu Astro

Vedic astrology teaching and consultation website, with an admin panel, student reviews and an enquiry inbox.

**Live site:** https://dirghayuastro.pages.dev · **Admin:** https://dirghayuastro.pages.dev/admin

| Part | Where | Tech |
|---|---|---|
| Public website + admin panel | `public/` (admin in `public/admin/`) | Plain HTML, CSS, JavaScript, no build step |
| Server functions (forms, sharing tags, sitemap) | `functions/` | Cloudflare Pages Functions |
| Database, login, image storage | `supabase/` | Supabase (PostgreSQL + Row Level Security) |
| Automation (keep-alive, encrypted backup) | `.github/workflows/` | GitHub Actions |
| Documentation | `docs/` | Setup, go-live guide, test report |
| Original artwork | `design-source/` | Full-size logo and portrait |
| Old-address redirect | `index.html`, `404.html`, `redirect.js` (repository root) | Forwards the old GitHub Pages links to the new site |

**Cost:** $0. Free plans of Cloudflare Pages, Supabase, Turnstile and GitHub Actions, plus the free `*.pages.dev` address.

## Go live / update the live site
- First time: follow **`docs/DEPLOY-CLOUDFLARE.md`**.
- After that, every `git push` to `main` updates the live site automatically.

## Run on your computer
```powershell
cd C:\dev\dirghayuastro
npm run dev
```
Open http://localhost:8788 (admin at http://localhost:8788/admin). Needs the `.dev.vars` file from `docs/SETUP-SUPABASE-DEV.md`.

## Check security after changes
With `npm run dev` running, in a second window:
```powershell
node scripts/test-security.mjs
```

## Restore point
The original static site is saved as the Git tag `v1-static`.

## Progress
- [x] Phase 1 — Architecture report (`docs/PHASE-1-ARCHITECTURE-REPORT.md`)
- [x] Phase 2 — Database schema, security policies, storage, server functions
- [x] Phase 3 — Content migration (`node scripts/build-seed.mjs` → `supabase/seed/0100_content.sql`)
- [x] Phase 4 — Admin login and dashboard (`public/admin/`)
- [x] Phase 5 — Reviews and ratings (`/reviews.html`, `functions/api/review.js`)
- [x] Phase 6 — Enquiry management (`functions/api/enquiry.js`, Admin → Enquiries)
- [x] Phase 7 — Public website on the database, sharing tags, `/sitemap.xml`, `/robots.txt`
- [x] Phase 8 — Testing (`docs/PHASE-8-TEST-REPORT.md`)
- [x] Phase 9 — Deployment prepared (`docs/DEPLOY-CLOUDFLARE.md`, keep-alive and backup workflows). Go-live steps are done by the owner.
