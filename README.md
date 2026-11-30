# Dirghayu Astro — Website

A data-driven website for Dirghayu Astro. **All content lives in simple text files** inside `data/` and `posts/`.
Edit a file on GitHub, click **Commit**, and the live website updates within about a minute — no coding needed.

---

## 1. Deploy on GitHub Pages (one time)

1. Create a new repository on GitHub, e.g. `dirghayuastro` (Public).
2. Upload **the contents of this `website` folder** (not the folder itself) to the repository:
   - On the repo page click **Add file → Upload files**, drag everything in, then **Commit changes**.
   - Or with Git:
     ```
     git init
     git add .
     git commit -m "Initial website"
     git branch -M main
     git remote add origin https://github.com/<your-username>/dirghayuastro.git
     git push -u origin main
     ```
3. In the repo go to **Settings → Pages**.
   Under *Build and deployment* choose **Source: Deploy from a branch**, **Branch: `main`**, folder **`/ (root)`**, then **Save**.
4. After 1–2 minutes your site is live at `https://<your-username>.github.io/dirghayuastro/`.

### Custom domain (optional, e.g. dirghayuastro.com)
- In **Settings → Pages → Custom domain** enter your domain and save (GitHub creates a `CNAME` file).
- At your domain registrar add DNS records:
  - `A` records for `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
  - `CNAME` record for `www` → `<your-username>.github.io`
- Tick **Enforce HTTPS** once it becomes available.

---

## 2. Before going live — replace these placeholders

Open **`data/site.json`** and update:

| Field | What to put |
|---|---|
| `contact.whatsapp` | Your WhatsApp number, digits only with country code — e.g. `9779812345678` |
| `contact.whatsappDisplay` | How the number should be shown — e.g. `+977 981-2345678` |
| `contact.email` | Your real email |
| `contact.location`, `contact.hours` | Your details (or set to `""` to hide) |
| `social` | Your real YouTube / Facebook / TikTok / Instagram links (delete any you don't use) |
| `teacher.name`, `teacher.role`, `teacher.about` | Your full name and verified background only |

In **`data/courses.json`** check every course's `fee`, `duration`, `language`, `access`, `format` and `payment`.
In **`data/services.json`** check the consultation details and fees.

The three starter articles in `posts/` are general introductions — please review them in your own words before publishing.

---

## 3. How to update content (the "dynamic" part)

Edit any file directly on GitHub: open it → click the ✏️ pencil → change text → **Commit changes**.
Keep the quotes `" "` and commas exactly as they are — a missing comma will stop the page from loading.
(Tip: paste the file into https://jsonlint.com to check it before committing.)

| To change… | Edit this file |
|---|---|
| Contact details, hero text, teacher bio, "What you will learn", booking steps | `data/site.json` |
| Courses (add / edit / remove, syllabus, fees) | `data/courses.json` |
| Consultation services | `data/services.json` |
| FAQ | `data/faqs.json` |
| Student testimonials | `data/testimonials.json` |
| YouTube videos | `data/videos.json` |
| Blog articles | `data/posts.json` + a file in `posts/` |
| Colours | top of `assets/css/style.css` (`:root` section) |
| Photo / logo | replace `assets/img/teacher.jpg` or `assets/img/logo.jpg` (same file name) |

### Add a course
Copy one `{ ... }` block in `courses.json`, paste it after a comma, and give it a new unique `id` (lowercase-with-dashes).
`step` controls the order in the learning path. `featured: true` shows it on the home page (max 3).
Its page is automatically available at `course.html?id=<id>`.

### Add a blog article
1. Create a new file in `posts/`, e.g. `posts/rahu-ketu.md`. Write in plain text:
   - `## Heading` for headings
   - `**bold**`, `*italic*`
   - lines starting with `- ` for bullet lists, `1. ` for numbered lists
   - `> text` for a highlighted quote
   - `[link text](https://...)` for links, `![description](assets/img/photo.jpg)` for images
2. Add an entry at the **top** of `data/posts.json`:
   ```json
   {
     "id": "rahu-ketu",
     "title": "Rahu and Ketu Explained",
     "date": "2026-12-05",
     "category": "Basics",
     "excerpt": "One-line summary shown on the card.",
     "file": "posts/rahu-ketu.md"
   },
   ```
   Optional: `"image": "assets/img/your-image.jpg"` to show a cover image.
   New categories automatically appear as filter buttons on the Blog page.

### Add a YouTube video
In `data/videos.json`:
```json
[
  { "title": "Introduction to the 12 Houses", "youtube": "https://www.youtube.com/watch?v=XXXXXXXXXXX", "date": "2026-12-01", "description": "Short description" }
]
```
Videos appear on the home page ("Latest lessons") and on the Blog page.

### Add a testimonial (genuine, with permission only)
In `data/testimonials.json`:
```json
[
  { "quote": "What the student said…", "name": "Student name", "course": "Basic Astrology" }
]
```
The "Student feedback" section stays hidden on the home page until at least one testimonial is added.

---

## 4. Enquiry & booking forms

By default the **Contact** and **Consultation booking** forms open WhatsApp with all the details pre-filled — the visitor just taps send.
The "Send via Email" button opens the visitor's email app.

To receive form submissions **directly in your inbox** instead (no email app needed):
1. Create a free form at https://formspree.io and copy its endpoint (looks like `https://formspree.io/f/abcdwxyz`).
2. Paste it into `data/site.json` → `"formEndpoint": "https://formspree.io/f/abcdwxyz"`.

---

## 5. Preview on your computer (optional)

The site reads its data files through the browser, so open it through a small local server rather than double-clicking `index.html`:

```
cd website
py -m http.server 8080
```
Then visit http://localhost:8080

---

## Folder structure

```
website/
├── index.html, about.html, courses.html, course.html,
│   consultation.html, blog.html, post.html, contact.html, 404.html
├── assets/
│   ├── css/style.css     ← design & colours
│   ├── js/main.js        ← renders pages from the data files
│   └── img/              ← logo, teacher photo, decorative wheel
├── data/                 ← ALL editable content (JSON)
└── posts/                ← blog articles (Markdown)
```
