# Go-live guide — Cloudflare Pages ($0)

About 30 minutes, once. Do the parts **in order**. **Never paste a secret key or password into chat.**

Your site will be at **https://dirghayuastro.pages.dev**. That's free; you can add your own domain later.

| Part | What | Where |
|---|---|---|
| A | Upload the project to GitHub | PowerShell |
| B | Create a free Cloudflare account | cloudflare.com |
| C | Get real security-check (Turnstile) keys | Cloudflare |
| D | Create the website on Cloudflare Pages | Cloudflare |
| E | Tell Supabase about the new address | Supabase |
| F | Check that everything works | Browser |
| G | Turn on the daily keep-alive and weekly backup | GitHub |

---

## A. Upload the project to GitHub

The project is already committed locally and linked to your GitHub repository (`dirghayuastro-code/dirghayuastro`). This replaces the old static website files in that repository with the new project. The old version stays in the history, so nothing is lost.

```powershell
cd C:\dev\dirghayuastro
git push origin main
```

If a sign-in window appears, sign in as **dirghayuastro-code**.
✅ Done when it ends with `main -> main`.

> The old address (`dirghayuastro-code.github.io/dirghayuastro`) keeps working: it now forwards visitors to the new site, and old links go to the matching new page.

---

## B. Create a free Cloudflare account

1. Go to **https://dash.cloudflare.com/sign-up** and sign up with your email (free, no card needed).
2. Verify your email.

---

## C. Real security-check keys (Turnstile)

1. In Cloudflare, open **Turnstile** in the left menu → **Add widget**.
2. Fill in:
   - **Widget name:** `Dirghayu Astro`
   - **Hostnames:** add `dirghayuastro.pages.dev`. Your computer keeps using Cloudflare's test keys from `.dev.vars`, so you don't need to add `localhost`.
   - **Widget mode:** **Managed**
3. Click **Create**. You'll see two keys:
   - **Site key** (public), starts with `0x4…`
   - **Secret key** (private): keep it only in Cloudflare, never anywhere else.

Leave this tab open; you'll need both keys in part D.

---

## D. Create the website on Cloudflare Pages

1. Left menu → **Workers & Pages** → **Create** → **Pages** tab → **Connect to Git**.
2. Click **Connect GitHub**, choose **Only select repositories** → `dirghayuastro`, and **Install & Authorize**.
3. Pick the **dirghayuastro** repository → **Begin setup**.
4. Settings:
   - **Project name:** `dirghayuastro` (this gives `dirghayuastro.pages.dev`; if it's taken, see the note at the end)
   - **Production branch:** `main`
   - **Framework preset:** `None`
   - **Build command:** *(leave empty)*
   - **Build output directory:** `public`
5. Open **Environment variables (advanced)** and add these six. For each one, click **Encrypt** (or choose type **Secret**):

| Variable name | Value | Where to find it |
|---|---|---|
| `SUPABASE_URL` | `https://….supabase.co` | Supabase → Project Settings → Data API → Project URL (same as in your `.dev.vars`) |
| `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` | Supabase → Project Settings → API Keys |
| `SUPABASE_SECRET_KEY` | `sb_secret_…` | Supabase → Project Settings → API Keys → Secret keys |
| `TURNSTILE_SITE_KEY` | `0x4…` | Part C |
| `TURNSTILE_SECRET_KEY` | `0x4…` (the secret one) | Part C |
| `IP_HASH_SALT` | a long random sentence | Make one up, e.g. three random words and numbers. It doesn't need to match your computer's. |

6. Click **Save and Deploy**. Wait 1–2 minutes until it says **Success**.

> If the **Environment variables** section isn't shown during setup: deploy first, then go to the project → **Settings → Variables and Secrets** → **Add**, choose type **Secret** for each of the six, save, then **Deployments → ⋯ → Retry deployment**.

`DATA_SOURCE` is already set to `supabase` in `wrangler.toml`, so you don't need to add it.

---

## E. Tell Supabase about the new address

Supabase dashboard → **Authentication → URL Configuration**:
1. **Site URL:** change to `https://dirghayuastro.pages.dev` → **Save**.
2. **Redirect URLs** → **Add URL** → `https://dirghayuastro.pages.dev/admin/reset` → **Save**.
   (Keep the `http://localhost:8788/admin/reset` one so password resets also work on your computer.)

---

## F. Check that everything works

1. **https://dirghayuastro.pages.dev/api/health**: should show `"ok":true` and `"database":"ok"`.
2. **https://dirghayuastro.pages.dev**: the website with all your content.
3. **https://dirghayuastro.pages.dev/admin**: log in with your admin email and password.
4. **Password reset (do this once):** log out → **Forgot password?** → enter your admin email → open the email → set a new password.
5. **Forms:** send yourself a test message on the Contact page with **Send Message**, check it appears in **Admin → Enquiries**, then delete it. Do the same with a test review on the Reviews page (Admin → Reviews → Delete).
6. Old address: open `https://dirghayuastro-code.github.io/dirghayuastro/about.html`; it should land on the new About page.

From now on, every `git push` to `main` updates the live site automatically within about a minute.

---

## G. Daily keep-alive and weekly encrypted backup

These run for free on GitHub.

**Keep-alive:** works automatically once the site is live. It checks the site every day, which keeps the free database from pausing.
To check it now: GitHub repository → **Actions** → **Keep database awake** → **Run workflow**. A green tick means it worked.

**Backup:** needs two secrets. GitHub repository → **Settings → Secrets and variables → Actions → New repository secret**:

| Name | Value |
|---|---|
| `SUPABASE_DB_URL` | Supabase → **Connect** (top of the dashboard) → **Session pooler** → copy the URI, then replace `[YOUR-PASSWORD]` with your **database password** (from setup Step 2) |
| `BACKUP_PASSPHRASE` | A long passphrase (at least 16 characters). **Save it in your password manager.** Without it, backups can't be opened. |

Then **Actions → Weekly backup → Run workflow** once to check it. Backups run every Sunday and are kept for 90 days (open a run → **Artifacts**). The file is encrypted, so even though the repository is public, nobody can read it without your passphrase. Uploaded images are stored separately in Supabase Storage and aren't part of this backup.

**To open a backup (only if ever needed):** ask for help. It's one `gpg` command plus a restore into Supabase.

---

## Notes

- **If `dirghayuastro` was already taken** in part D, Cloudflare gives a different address (e.g. `dirghayuastro-abc.pages.dev`). Use that address in parts C, E and F, and also:
  - change `NEW_SITE` in `redirect.js` and the two links in `index.html` / `404.html` (repository root), then push;
  - GitHub → **Settings → Secrets and variables → Actions → Variables** → add `SITE_URL` = your address.
- **Your own domain later** (e.g. `dirghayuastro.com`, about US $10/year): Cloudflare Pages → your project → **Custom domains**. Then add the domain to Turnstile hostnames and the Supabase URL settings.
- **Turning off GitHub Pages** is optional. Leave it on so old links keep forwarding.
- **Emergency switch:** if the database ever has a problem, set `DATA_SOURCE = "json"` in `wrangler.toml` and push. The site then shows the original content files (forms and reviews still need the database).
