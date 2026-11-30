# Dirghayu Astro — Phase 1: Architecture Report & Upgrade Plan

**Status:** For approval — no code has been changed.  **Date:** 30 November 2026

---

## 1. Current project architecture

### 1.1 Inventory (inspected)

```
dirghayu astro/
├── Dirghayu Astro Eight-Petal Emblem.png   1.8 MB  original logo (source)
├── suraj.png                               767 KB  original portrait (source)
├── dirghayuastro_website_sections_and_options.pdf  planning document
└── website/                                ← the deployable site (≈ 300 KB total)
    ├── index.html, about.html, courses.html, course.html,
    │   consultation.html, blog.html, post.html, contact.html   (8 thin page shells, ~1.5 KB each)
    ├── 404.html                            standalone, no dependencies
    ├── assets/css/style.css   26 KB        full design system (tokens in :root)
    ├── assets/js/main.js      39 KB        rendering engine for every page
    ├── assets/img/            logo.jpg 27 KB, teacher.jpg 39 KB, logo-og.jpg 110 KB,
    │                          favicon.png 22 KB, wheel.svg, wheel-light.svg
    ├── data/                  site.json, courses.json, services.json, faqs.json,
    │                          posts.json, testimonials.json (empty), videos.json (empty)
    ├── posts/                 3 Markdown articles
    ├── README.md, .gitignore, .nojekyll
```

### 1.2 How it works today

| Concern | Current implementation |
|---|---|
| Rendering | Client-side. Each HTML file is an empty shell with `<body data-page="…">`. `main.js` fetches JSON, builds the header, page body and footer, then injects them into `<main id="app">`. |
| Routing | One file per page. Detail pages use query strings: `course.html?id=basic-astrology`, `post.html?id=navagraha`. |
| Content | 7 JSON files and 3 Markdown files, fetched at runtime with `fetch()`. A tiny built-in Markdown renderer handles articles. |
| Forms | The Contact and Booking forms build a message and open **WhatsApp** (`wa.me`), **mailto:**, or POST to an optional Formspree endpoint. **Nothing is stored.** |
| Conditional logic | The booking form shows and requires the partner's fields when the selected service has `needsPartner: true` (Relationship Compatibility). |
| Design | CSS custom properties (Palette A), Cormorant Garamond + Mukta (Devanagari-capable) from Google Fonts, the rotating zodiac wheel, a lotus SVG, `.reveal` scroll animations with a failsafe, and the floating WhatsApp button. |
| SEO | Static `<title>`, description and Open Graph tags per page shell. Detail pages update `document.title` with JavaScript, but social-media crawlers don't run JavaScript, so every shared article shows the same generic preview. |
| Hosting target | Static only (GitHub Pages, planned). |

## 2. Existing framework and dependencies

- **Framework:** none. Plain HTML5, CSS3 and vanilla ES2020 JavaScript, using an IIFE in a single script.
- **Build step:** none.
- **npm dependencies:** zero.
- **External runtime resources:** Google Fonts (CSS and font files), `wa.me` links, and YouTube embeds from `youtube-nocookie.com` (currently none).
- **Tooling on this PC:** Git 2.51 ✅ · Python 3.13 ✅ (used for the local server) · **Node.js ❌ not installed** · **Docker ❌ not installed**

**Assessment:** the frontend is small, fast and dependency-free. **There is no need to replace it with React or Next.js.** The upgrade can keep the same pages, CSS and rendering approach, and swap the data source from JSON files to the database. This is the least risky way to keep the approved design exactly as it is.

## 3. Recommended backend architecture

```
                         ┌──────────────────────────────────────────────┐
   Visitor / Admin  ───► │  Cloudflare Pages  (connected to GitHub)      │
   browser               │  • Static site: existing HTML/CSS/JS          │
                         │  • /admin  static dashboard app               │
                         │  • Pages Functions (server-side, /functions): │
                         │     POST /api/enquiry   POST /api/review      │
                         │     GET  /courses/:slug, /blog/:slug  → SEO   │
                         │     GET  /sitemap.xml                         │
                         │     (holds SERVICE-ROLE key as a secret)      │
                         └──────────────┬───────────────────────────────┘
                                        │ HTTPS
                         ┌──────────────▼───────────────────────────────┐
                         │  Supabase                                     │
                         │  • PostgreSQL + Row Level Security            │
                         │  • Auth (email + password, reset, sessions)   │
                         │  • Storage buckets: media (public),           │
                         │    review-uploads (private)                   │
                         └──────────────────────────────────────────────┘
                         Cloudflare Turnstile (free CAPTCHA) on public forms
                         Resend (free SMTP) for password-reset & notification emails
```

### Who talks to what

| Operation | Path | Key used | Protection |
|---|---|---|---|
| Public reads (courses, posts, FAQs, approved reviews) | Browser → Supabase directly | public **anon** key | RLS returns only published or approved rows |
| Review and enquiry submissions | Browser → `/api/*` function → Supabase | **service-role** key (server only) | Server-side validation, Turnstile CAPTCHA, IP-hash rate limit, honeypot field |
| Admin CRUD | Admin browser → Supabase directly | anon key + the admin's **login JWT** | RLS policy `is_admin()`. Non-admins get zero rows even if they load the admin pages. |
| Media upload | Admin browser → Supabase Storage | admin JWT | Storage policies restricted to admins, plus MIME and size limits |

### Why this design

1. **The current frontend is kept.** Only `main.js` changes its data source. The HTML, CSS and design are untouched.
2. **There is no app server to run.** Supabase is the backend. A few small serverless functions handle the jobs that must not run in the browser: secret keys, CAPTCHA checks, SEO tags.
3. **Hosting recommendation: Cloudflare Pages rather than Vercel.**
   - Vercel's free **Hobby plan is restricted to non-commercial use.** A paid astrology business would need **Vercel Pro (US $20/month)**.
   - Cloudflare Pages is free for commercial use, has unlimited bandwidth, deploys automatically from GitHub, and includes serverless Functions.
   - Netlify's free tier is an acceptable alternative.
   - The code is plain JavaScript, so moving between these hosts later is easy.
4. **Admin dashboard tech.** It would be a separate vanilla-JS single-page app under `/admin`, with no build step, like the public site. It would use a few pinned libraries, saved inside the project rather than loaded from a CDN at runtime:
   - `@supabase/supabase-js`: database, auth and storage client
   - **Quill 2**: rich-text editor
   - **SortableJS**: drag-and-drop reordering
   - **DOMPurify**: cleaning up article HTML before it's displayed
5. **Clean URLs.** `/courses/basic-astrology`, `/blog/navagraha`, `/admin/login`. The old `course.html?id=…` and `post.html?id=…` links will redirect, so nothing breaks.

## 4. Proposed database schema (PostgreSQL / Supabase)

Conventions: `uuid` primary keys (`gen_random_uuid()`), `created_at` and `updated_at timestamptz` on every table (with an `updated_at` trigger), `snake_case` names, and enums for statuses.

### Enums
```
publish_status   : draft | published | archived
post_status      : draft | scheduled | published | archived
review_status    : pending | approved | rejected
enquiry_type     : contact | course_enrolment | consultation | compatibility
enquiry_status   : new | contacted | in_progress | completed
admin_role       : owner | editor
```

### Tables

| Table | Key columns | Notes |
|---|---|---|
| **admin_profiles** | `id uuid PK → auth.users.id`, `full_name`, `role admin_role`, `is_active bool` | A user is an admin only if a row exists here with `is_active = true`. There is no public sign-up. |
| **site_settings** | single row (`id = 1`): `brand`, `tagline`, `description`, `whatsapp`, `whatsapp_display`, `email`, `location`, `hours`, `social jsonb[]`, `copyright_from`, `default_og_image_id → media_assets` | Replaces `site.json` → contact and social details. |
| **homepage_sections** | `key text PK` (`hero`, `learning_path`, `featured_courses`, `teacher`, `outcomes`, `latest_content`, `consultations`, `reviews`, `faq`, `cta`), `title`, `subtitle`, `content jsonb`, `is_visible`, `sort_order` | One row per homepage section. `content` stores section-specific fields (hero buttons, outcome items, CTA text). The admin UI provides a dedicated form per section. |
| **about_content** | single row: `teacher_name`, `role`, `short_intro`, `biography text[]`, `qualifications jsonb[]`, `approach text[]`, `philosophy jsonb[]`, `expectations text[]`, `portrait_id → media_assets` | The `qualifications` list starts **empty**, so only verified entries are ever added. |
| **courses** | `id`, `slug unique`, `title`, `level`, `step int` (path order), `summary`, `for_who`, `overview`, `key_topics text[]`, `format`, `language`, `duration`, `access_validity`, `support`, `fee_display`, `fee_amount numeric null`, `currency`, `payment_instructions`, `enrolment_instructions`, `image_id → media_assets`, `is_featured`, `status publish_status`, `sort_order`, `seo_title`, `seo_description` | |
| **course_modules** | `id`, `course_id → courses ON DELETE CASCADE`, `title`, `topics text[]`, `sort_order` | Reorderable by drag and drop. |
| **consultation_services** | `id`, `slug unique`, `title`, `icon`, `summary`, `covers text[]`, `required_info text[]`, `requires_partner bool`, `format`, `duration`, `price_display`, `price_amount numeric null`, `booking_instructions`, `status publish_status`, `sort_order` | `requires_partner` keeps the conditional partner form. |
| **blog_categories** | `id`, `name unique`, `slug unique`, `sort_order` | |
| **blog_tags** | `id`, `name unique`, `slug unique` | |
| **blog_posts** | `id`, `slug unique`, `title`, `excerpt`, `content_html`, `category_id → blog_categories`, `featured_image_id → media_assets`, `status post_status`, `published_at timestamptz`, `is_featured`, `seo_title`, `seo_description`, `author_id → admin_profiles` | Scheduling works by setting a future `published_at`. RLS hides the post until that time, so **no cron job is needed**. |
| **blog_post_tags** | `post_id → blog_posts CASCADE`, `tag_id → blog_tags CASCADE`, PK(post_id, tag_id) | |
| **reviews** | `id`, `customer_name`, `email null`, `photo_path null`, `course_id → courses null`, `service_id → consultation_services null`, `subject_label` (snapshot of the name), `rating smallint CHECK 1–5`, `body text CHECK length 20–2000`, `consent bool CHECK = true`, `status review_status DEFAULT 'pending'`, `is_featured`, `moderated_by → admin_profiles`, `moderated_at`, `ip_hash`, `user_agent` | `CHECK (course_id IS NOT NULL OR service_id IS NOT NULL)`. Replaces the empty `testimonials.json`: "testimonials" become featured approved reviews. |
| **faqs** | `id`, `question`, `answer`, `sort_order`, `is_published`, `show_on_home`, `category null` | |
| **enquiries** | `id`, `type enquiry_type`, `status enquiry_status DEFAULT 'new'`, `name`, `phone`, `email`, `course_id null`, `service_id null`, `topic`, `message`, `birth_date date`, `birth_time time`, `birth_place`, `partner_name`, `partner_birth_date`, `partner_birth_time`, `partner_birth_place`, `source_page`, `ip_hash`, `created_at` | Birth details are personal data. Admins only, never publicly readable. |
| **enquiry_notes** | `id`, `enquiry_id → enquiries CASCADE`, `author_id → admin_profiles`, `note`, `created_at` | Internal notes history. |
| **media_assets** | `id`, `bucket`, `path unique`, `alt_text`, `mime_type`, `size_bytes`, `width`, `height`, `uploaded_by`, `created_at` | "Unused" is computed by checking foreign-key references before deletion. |
| **rate_limits** | `ip_hash`, `action`, `window_start`, `count` | Used only by server functions. No public access. |

### Indexes
`courses(status, sort_order)`, `blog_posts(status, published_at desc)`, `blog_posts(category_id)`, `reviews(status, created_at desc)`, `reviews(course_id)`, `reviews(service_id)`, `reviews(rating)`, `enquiries(status, created_at desc)`, `enquiries(type)`, `faqs(is_published, sort_order)`, and a full-text `gin` index on reviews and enquiries for admin search.

### Views and functions
- `public_review_stats`: average rating and count from **approved reviews only**, overall and per course or service.
- `admin_dashboard_stats()`: one call that returns all 10 dashboard numbers from real rows (admin only).
- `is_admin()` / `is_owner()`: helper functions used in every RLS policy.

## 5. Migration strategy (JSON → Supabase)

1. **Freeze a baseline first.** Initialise Git in the project and make a local commit tagged `v1-static` of the current working site. It is not pushed. It is a guaranteed restore point.
2. **Migrations as SQL files.** Create `supabase/migrations/0001_schema.sql`, `0002_rls.sql`, `0003_storage.sql`, kept in the repository and run in order.
3. **Seed generator.** A script reads every existing JSON and Markdown file and produces `supabase/seed.sql`:

   | Source | Destination |
   |---|---|
   | `site.json` → brand, contact, social | `site_settings` |
   | `site.json` → hero, outcomes, bookingSteps, cta | `homepage_sections` |
   | `site.json` → teacher | `about_content` |
   | `courses.json` (3) | `courses` + `course_modules` (17 modules) |
   | `services.json` (3) | `consultation_services` (`needsPartner` → `requires_partner`) |
   | `faqs.json` (8) | `faqs` (first 6 get `show_on_home`) |
   | `posts.json` + 3 `.md` files | `blog_posts`. Markdown is converted to HTML with the site's existing renderer, and categories Basics/Predictive are created. |
   | `testimonials.json`, `videos.json` | empty, nothing to migrate (the video list becomes a `latest_content` homepage setting) |
   | `teacher.jpg`, `logo-og.jpg` | uploaded to the `media` bucket and registered in `media_assets` |

4. **Verification.** A script compares the record counts and field values in the database against the JSON files. It must report 0 differences.
5. **Keep the static files.** `logo.jpg`, `favicon.png` and the wheel SVGs stay in the repository. They are part of the design system and load fastest as static files.
6. **Safe cutover.** `main.js` gets a small data-access layer (`api.js`). During development it can read from **Supabase or the old JSON files** using a single setting, so the current site keeps working at every step. The JSON fallback is removed only after the Phase 8 testing is signed off.
7. **Flag carried over:** the guessed values (fees, durations, language, payment methods, placeholder WhatsApp number and email) will be migrated as they are and marked "⚠ needs review" in the dashboard.

## 6. Admin dashboard — wireframe and functionality

```
┌────────────────┬──────────────────────────────────────────────────────────────┐
│ ◉ Dirghayu     │  Dashboard                                 Suraj ▾ (Owner)  │
│   Admin        ├──────────────────────────────────────────────────────────────┤
│                │ ┌──────────┐┌──────────┐┌──────────┐┌──────────┐┌──────────┐ │
│ ▣ Dashboard    │ │Courses   ││Published ││Articles  ││Published ││Services  │ │
│ ⌂ Homepage     │ │    3     ││    3     ││    3     ││    3     ││    3     │ │
│ ☺ About        │ └──────────┘└──────────┘└──────────┘└──────────┘└──────────┘ │
│ ◈ Courses      │ ┌──────────┐┌──────────┐┌──────────┐┌──────────┐┌──────────┐ │
│ ☽ Consultations│ │Reviews   ││Pending   ││Avg rating││New       ││Pending   │ │
│ ✎ Blog         │ │    0     ││  0 ●     ││    —     ││enquiries ││consults  │ │
│ ★ Reviews  (0) │ │          ││          ││(approved)││    0     ││    0     │ │
│ ? FAQ          │ └──────────┘└──────────┘└──────────┘└──────────┘└──────────┘ │
│ ✉ Enquiries(0) │                                                              │
│ ▤ Media        │  Recent enquiries                    Reviews awaiting review │
│ ⚙ Settings     │  ┌───────────────────────────────┐  ┌─────────────────────┐ │
│                │  │ Name   Type      Status  Date │  │ ★★★★☆  Name · Course│ │
│ ⎋ Logout       │  │ …                             │  │ [Approve] [Reject]  │ │
│                │  └───────────────────────────────┘  └─────────────────────┘ │
└────────────────┴──────────────────────────────────────────────────────────────┘
 Mobile: the sidebar collapses into a hamburger drawer. Tables become stacked cards.
```

**Visual style:** a clean, neutral dashboard (white or soft-grey surfaces, a dark sidebar, a sans-serif UI font), using antique gold only as the accent colour. It is on-brand but clearly not the public site.

| Screen | Functions |
|---|---|
| **Login** `/admin/login` | Email and password, "Forgot password" (emailed reset link) and `/admin/reset` to set a new password. Signed-out users are redirected here from every admin page. |
| **Dashboard** | The 10 live statistics, recent enquiries and the pending-review queue. |
| **Homepage** | A tab per section: Hero (heading, text, 2 buttons with label and link, image), Learning path (choose and order courses), Featured courses (up to 3), Teacher intro, Outcomes (add, edit, reorder), Latest content (choose featured posts and YouTube links), Consultation highlights, Featured reviews, Final CTA, Homepage FAQs. A show/hide toggle and drag-to-reorder for each section. |
| **About** | Name, role, short intro, biography paragraphs, qualifications and experience (each with an optional year), approach, philosophy cards, expectations, and a portrait picked from the media library. |
| **Courses** | A list with status chips, a publish toggle, "featured" and drag-to-reorder. Editor sections: Basics · Details (fee, duration, language, format, access, support) · Syllabus (add, edit and drag modules and topics) · Enrolment and payment · Image · SEO. Actions: Save draft, Publish, Unpublish, Delete (with confirmation). A "Preview" link opens the public page. |
| **Consultations** | The same pattern, plus a "Requires partner details" switch and a "required information" list. |
| **Blog** | List and filter by status or category. Editor: title, slug (generated automatically, editable), Quill rich-text editor with image insertion from the media library, excerpt, category, tags, featured image, SEO title and description, and status (Draft, Scheduled with date and time, Published). Separate category and tag managers. |
| **Reviews** | Tabs: Pending, Approved, Rejected, All. Filters: rating, course or service. Search. Detail drawer with all fields and the photo. Actions: Approve, Reject, Feature, Delete. |
| **FAQ** | Inline add and edit, drag to reorder, publish toggle, "show on homepage" toggle. |
| **Enquiries** | A table filtered by type and status, with search. Detail view with contact details, birth details and partner details, a status dropdown (New → Contacted → In progress → Completed), an internal notes timeline, one-click WhatsApp and email reply links, and delete with confirmation. Optional CSV export. |
| **Media** | A grid with drag-and-drop upload (resized in the browser to a maximum of 1600 px and converted to WebP), alt text, replace, a copy-URL button, and delete, which is blocked while the image is in use. |
| **Settings** | Brand and contact details, WhatsApp number, social links, default SEO image, and (owner only) admin users: invite an editor, change role, deactivate. |

## 7. Public website changes (design preserved)

- Same HTML, CSS, animations, wheel, lotus and WhatsApp button. Only the data source changes.
- **New `/reviews` page** and a homepage reviews section, which stays hidden until at least one review is approved:
  - the average rating and number of reviews, calculated from approved reviews only
  - filter chips by course or service
  - review cards showing name, stars, text, course or service, and date
  - no "verified" label
- **New review form** (on `/reviews/write`, also linked from course and service pages) with an accessible 1–5 star selector:
  - each star is a radio button, so it works with a keyboard and screen readers
  - a gold hover/selected state and a text label for each rating ("Excellent", …)
  - fields: name, course or service, rating, review text, consent checkbox, optional email and photo
  - protection: Turnstile CAPTCHA, a hidden honeypot field, a rate limit (e.g. 3 reviews per IP per day), and the server re-checks every field
- **Forms:** submitting saves to the database first and shows a confirmation. **Then** a "Continue on WhatsApp" button appears with the same pre-filled message, so the current WhatsApp flow is kept as an additional option. Course "Enrol" buttons get an optional enquiry form as well as the existing WhatsApp link.
- **SEO upgrade:**
  - clean URLs
  - server-inserted `<title>`, description and Open Graph tags per course and article, so shared links show the right title and image on WhatsApp and Facebook
  - an automatic `sitemap.xml` and `robots.txt`
  - JSON-LD structured data for courses and articles

## 8. Security considerations

1. **Row Level Security on every table**, with access denied by default:
   - **Public** can read only `status = 'published'` content (posts also need `published_at <= now()`), `faqs.is_published`, `reviews.status = 'approved'` (only the public columns, via a view, so emails and IP hashes are never exposed), and site settings.
   - **Public cannot write any table directly.** All submissions go through `/api/*`.
   - **Admins** (`is_admin()`) have full CRUD. Admin-user management and settings are restricted to the **owner** role.
2. **Keys:**
   - The anon key is safe in the browser and is protected by RLS.
   - The **service-role key exists only as a Cloudflare secret.** It is never stored in the repository or in frontend code.
   - A `.env.example` file is committed, but `.env` files are git-ignored.
3. **Auth hardening:**
   - public sign-ups are disabled
   - admins are created by invitation only
   - minimum password length of 10 characters
   - a rate limit on password-reset requests
   - optional TOTP two-factor authentication for the owner (Supabase supports it for free)
4. **Input validation on the server:**
   - field lengths, email and phone formats, rating 1–5, consent required, plausible dates, and an allow-list of course and service IDs
   - all text is stored as plain text and HTML-escaped when it is displayed
   - article HTML is cleaned with DOMPurify
5. **Abuse protection:** Turnstile, a honeypot field, per-IP rate limits (IPs are stored only as a **salted hash**, never in plain form), and payload size limits.
6. **Uploads:**
   - review photos go to a **private** bucket and are copied to public storage only when the review is approved
   - images only (JPEG/PNG/WebP), 3 MB maximum, and the file type is checked on the server
7. **Customer data privacy:**
   - birth details and contact information are visible to admins only
   - a privacy notice is shown next to the forms
   - an optional "delete enquiries older than X months" action
8. **Security headers** set on Cloudflare: Content-Security-Policy, X-Frame-Options, Referrer-Policy and HSTS. `/admin` is marked `noindex`.
9. **Admin pages are public HTML shells containing no data.** All protection is enforced in the database, so loading `/admin` without a valid admin session returns nothing. Optionally, **Cloudflare Access** (free for up to 50 users) can add a second lock in front of `/admin`.

## 9. Deployment plan (nothing will be deployed without your approval)

| Step | Action | Who |
|---|---|---|
| 1 | Install **Node.js LTS** (needed for the local Cloudflare dev server and the migration scripts) | You (free; I'll give the command) |
| 2 | Create **two Supabase projects** (free): `dirghayu-dev` and `dirghayu-prod` | You (needs your sign-up) |
| 3 | Run the migrations and seed on dev. I build and test against dev. | Me |
| 4 | Create a GitHub repository (private recommended). Push only after you approve. | You create it, I push on approval |
| 5 | Create a Cloudflare account, then **Pages → Connect to GitHub**. Set environment variables: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (secret), `TURNSTILE_SECRET`, `IP_HASH_SALT` | You (credentials), with my checklist |
| 6 | Supabase prod: run the migrations and seed, disable sign-ups, set up custom SMTP (Resend), set the Site URL and redirect URLs for password reset, invite the owner admin | Together |
| 7 | Every `git push` to `main` deploys to production automatically. Other branches get preview URLs. | Automatic |
| 8 | Optional custom domain (e.g. `dirghayuastro.com`) using Cloudflare DNS | You (domain purchase) |

**Environment variables** are documented in `.env.example`. Local secrets go in `.dev.vars` (git-ignored).

## 10. Risks and compatibility issues

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| 1 | **Project folder is inside OneDrive** | `node_modules` (thousands of files) slows OneDrive and causes sync and lock errors. Secret files (`.dev.vars`) would sync to the cloud. | **Recommended:** move the project to a non-synced folder such as `C:\dev\dirghayuastro` before Phase 2. Git and GitHub become the backup. |
| 2 | **Supabase free tier pauses** a project after 7 days without activity, and has **no automatic backups** | The site could go offline if traffic is very low. Data could be lost through admin mistakes. | Normal site traffic keeps it active. Add a free GitHub Actions daily `pg_dump` backup and keep-alive. Upgrade to **Supabase Pro (US $25/month)** once revenue justifies it. |
| 3 | **Supabase's built-in email** only delivers a few emails per hour and is meant for testing | Password-reset emails may not arrive in production. | Use **Resend** (free, 3,000 emails/month). It needs a verified domain, so a custom domain is strongly recommended. |
| 4 | **Vercel Hobby forbids commercial use** | A licence breach, or a $20/month cost | Use Cloudflare Pages (free, commercial use allowed). |
| 5 | **Client-side rendering and SEO** | Crawlers and social previews see generic tags. | Server-inserted meta tags, sitemap and JSON-LD (section 7). Main page content is also pre-filled server-side on detail pages. |
| 6 | **Old URLs** (`course.html?id=…`) | Broken links | Permanent redirects |
| 7 | **The guessed content** (fees, durations, WhatsApp number, email) | Wrong information goes live | Marked "needs review" in the dashboard. Publishing is blocked until the placeholders are replaced. |
| 8 | Docker isn't installed, so the local Supabase stack can't run | — | Use the free cloud **dev** project instead (no Docker needed). |
| 9 | Rich-text HTML in a database | Risk of script injection (XSS) | DOMPurify on display, and the editor restricted to safe formatting |
| 10 | Review spam or fake reviews | Damages trust | Moderation queue (always pending), CAPTCHA, rate limits, consent required, no fabricated content |
| 11 | Losing the working static version | — | `v1-static` Git tag, the JSON fallback during the build, and the static site staying runnable throughout |

## 11. Accounts, credentials and costs

| Item | Needed for | Cost |
|---|---|---|
| GitHub account and repository | Source code and deploys | Free |
| Supabase account (2 projects) | Database, auth, storage | Free (Pro $25/month optional, recommended later) |
| Cloudflare account | Hosting, Functions, Turnstile, DNS | Free |
| Resend account | Password-reset and notification emails | Free tier (needs your own domain) |
| Domain name (e.g. dirghayuastro.com) | Professional URL and email sending | ≈ US $10–15/year (**the only near-term paid item**) |
| Node.js LTS on this PC | Local dev and scripts | Free |
| **Real content from you** | WhatsApp number, email, social links, teacher's full name and verified qualifications, fees, durations | — |

## 12. Phase plan with approval gates

| Phase | Deliverable | Gate |
|---|---|---|
| 1 ✅ | This report | **Your approval** |
| 2 | Folder move, Git baseline, schema, RLS and storage SQL, Auth configuration, `/api` function skeletons | Approval |
| 3 | Seed generator, migration to the dev database, verification report | Approval |
| 4 | Admin login and reset, protected shell, all CMS screens | Approval |
| 5 | Review form, star rating, moderation, public display | Approval |
| 6 | Enquiries stored, admin enquiry management, WhatsApp kept | Approval |
| 7 | Public pages switched to the database, clean URLs, SEO functions | Approval |
| 8 | Test report: functional, RLS/security (anonymous vs admin attempts), mobile, errors | Approval |
| 9 | Production checklist, GitHub and Cloudflare setup guide, go-live (only on your instruction) | Approval |

## 13. Decisions needed from you before Phase 2

1. **Hosting:** Cloudflare Pages (recommended, free) · Vercel Pro ($20/month) · Netlify (free).
2. **Folder:** may I move the project out of OneDrive to `C:\dev\dirghayuastro`? (The original folder stays untouched as a backup copy.)
3. **Git baseline:** may I run `git init` and make a local `v1-static` commit? (It is not pushed.)
4. **Supabase:** are you OK to create the free `dirghayu-dev` project now and share its URL and anon key? (The service-role key is set only as a secret later, never pasted into chat.)
5. **Domain:** do you already own one, or plan to buy one? This affects password-reset email delivery.
6. **Admin roles:** is "owner + editor" enough, or will only Suraj ever log in?
