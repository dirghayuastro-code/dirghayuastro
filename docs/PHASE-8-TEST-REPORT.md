# Dirghayu Astro — Phase 8: Test Report

**Date:** 30 November 2026
**Tested:** the complete site running locally (`npm run dev`, http://localhost:8788) against the development Supabase database.
**Result:** all automated security tests pass (57 of 57). All pages work on desktop and phone sizes. Nothing has been deployed.

---

## 1. Summary

| Area | Result |
|---|---|
| Visitors can't read private data | ✅ 16 of 16 tests passed |
| Visitors can't change anything | ✅ 17 of 17 tests passed |
| Form abuse (spam, floods, oversized or malformed input) | ✅ 13 of 13 tests passed |
| Security headers, including a new Content Security Policy | ✅ 8 of 8 tests passed |
| Harmful code planted in reviews and articles | ✅ Never ran anywhere on the site |
| Secret keys | ✅ Not found in any file that goes to GitHub or to browsers |
| All 9 public pages on a phone screen | ✅ No sideways scrolling, no broken images, no console errors |
| Internal links | ✅ 18 of 18 work |
| Missing pages | ✅ Proper "Page not found" (HTTP 404) |
| Admin panel (from Phases 4–7) | ✅ Every screen; create, edit, reorder, publish and delete |

## 2. How to re-run the security tests

With `npm run dev` running, open a second PowerShell window and run:

```powershell
cd C:\dev\dirghayuastro
node scripts/test-security.mjs
```

The script acts as an anonymous visitor trying to break in. It creates its own test rows (all named "ZZ Test") and deletes them afterwards. It refuses to run unless Cloudflare's *test* security-check keys are in use, so it can't be pointed at the live site by accident.

## 3. What was tested

### 3.1 A visitor (not logged in) tries to read private data — all blocked
- Enquiries (names, phone numbers, birth details), enquiry notes, admin accounts, rate-limit records
- Reviewers' emails, IP fingerprints and private photo paths
- Reviews still waiting for approval, draft courses, hidden FAQs, articles scheduled for the future
- Admin dashboard numbers
- Customer photos in the private storage area, by direct link and by listing
- The public settings file and the health check contain **no key values**

### 3.2 A visitor tries to change data — all blocked, data unchanged
Edit the WhatsApp number, add or publish a course, delete all FAQs, edit the About page, hide a homepage section, write a blog post, post a fake 5-star review, approve a review, add an enquiry directly, make themselves an admin, register or upload an image, call the server-only rate-limit function. Afterwards the site settings were byte-for-byte unchanged, the pending review was still pending, and no fake review existed.

### 3.3 Abuse of the review and enquiry forms — all rejected
| Attempt | Response |
|---|---|
| Submission from another website | 403 Blocked |
| Wrong content type / broken JSON | 415 / 400 |
| Oversized enquiry (30 KB) / review (4.6 MB) | 413 Too large |
| Missing security check | 400 |
| Review for a course that doesn't exist, or a draft course | 400 |
| Bot fills the hidden trap field | Fake "success", nothing saved |
| 6th enquiry within an hour | 429 Too many |
| 4th review within a day | 429 Too many |
| A file pretending to be a photo | 400 |

### 3.4 Harmful code (cross-site scripting)
Script tags, image error handlers, `javascript:` links, iframes and inline click handlers were planted directly in the database, deliberately **bypassing** the admin panel's own cleaner:
- **Reviews (homepage and Reviews page):** shown as plain text, nothing ran.
- **Articles:** dangerous parts removed, safe formatting (headings, paragraphs) kept, nothing ran.
- **Link previews (server side):** quote marks are escaped, so nothing can break out of the tags.

### 3.5 Pages, links and phone layout
Home, About, Courses, a course page, Consultation, Blog, an article, Contact and Reviews were checked at phone width (375 px): no sideways scrolling, no broken images, no console errors. All 18 internal links return 200. Unknown pages return a proper 404 page. Unknown or unpublished courses and articles show a "not found" message.

## 4. Changes made during Phase 8

| Change | Why |
|---|---|
| **Added a Content Security Policy** to every page | The browser now only runs code from the site itself and Cloudflare's security check. This is the strongest extra protection for the admin login session. Fonts, Supabase, YouTube and the security check are explicitly allowed. |
| Moved the password-reset redirect into its own file (`admin/reset.js`) | The new policy blocks code written inside a page |
| Replaced an inline "Try again" click handler in the admin panel | Same reason |
| Added `scripts/test-security.mjs` | A repeatable security test (57 checks) |

All pages and the admin panel (including image upload and the security check) were re-tested with the new policy: no violations.

### Bugs fixed in earlier phases (for the record)
- **Phase 4:** a new course failed to save without a "step"; unused blog tags were left behind.
- **Phase 5:** the Delete button could do nothing (waited on a delayed browser event); fast clicking could attach Save to the wrong screen; hidden review photos stayed cached for a year (now 1 hour).
- **Phase 6:** WhatsApp reply links failed for local numbers without 977; birth times showed seconds.
- **Phase 7:** hidden homepage sections still showed; wrong course or article addresses showed the first item instead of "not found".

## 5. Not tested, and recommendations before going live

| # | Item | Recommendation |
|---|---|---|
| 1 | **Security-check keys** are Cloudflare's *test* keys (always pass) | Create free real Turnstile keys in Phase 9 (**required**) |
| 2 | **Password-reset email** not tested end to end (it sends a real email) | Try "Forgot password?" once yourself after go-live |
| 3 | **Second admin / "editor" role** not tested (only one account exists) | Test if you ever add a helper |
| 4 | **Automatic fallback to the original files** if the database is down: built in but not tested live | Low risk; optional test in Phase 9 |
| 5 | **Supabase free plan pauses** after 7 days with no activity | Phase 9 adds a free daily keep-alive and backup |
| 6 | **Shared mobile IPs:** many visitors on one mobile network can share an IP address, and the limit is 5 enquiries per hour per IP | Rarely a problem; WhatsApp always still works. Can be raised if needed |
| 7 | **No email alert** for new enquiries or reviews | Optional later (free Resend account + your own domain) |
| 8 | **Two-factor login** for the owner is not enabled | Recommended later (Supabase supports it for free) |
| 9 | **Placeholder content** still flagged: course fees, durations, language, service prices, YouTube link | Update in the admin panel before launch |
| 10 | The old **GitHub Pages** site keeps running separately | Phase 9: point visitors to the new site |
