# Setup guide — Development environment ($0)

Do these steps once. They take about 20 minutes. **Never paste a secret key into chat.**

---

## Step 1 — Install Node.js (free)

Open PowerShell and run:

```powershell
winget install OpenJS.NodeJS.LTS
```

Close and reopen PowerShell, then:

```powershell
cd C:\dev\dirghayuastro
npm install
```

This installs Cloudflare's local development server (`wrangler`) into the project only.

---

## Step 2 — Create the free Supabase project

1. Go to https://supabase.com and sign up (free, no card needed).
2. **New project**
   - Name: `dirghayu-dev`
   - Database password: click **Generate**, and save it in your password manager
   - Region: **South Asia (Mumbai)** or **Southeast Asia (Singapore)** (closest to Nepal)
   - Plan: **Free**
3. Wait about 2 minutes for the project to be created.

---

## Step 3 — Lock down sign-ups (important)

Supabase dashboard → **Authentication**:

1. **Sign In / Providers** → turn **OFF** "Allow new users to sign up".
   Admins are only ever added by you, so nobody can register themselves.
2. Keep the **Email** provider enabled, with "Confirm email" ON.
3. **URL Configuration**
   - Site URL: `http://localhost:8788`
   - Redirect URLs → add `http://localhost:8788/admin/reset`

---

## Step 4 — Create the database (run the 3 migration files)

Supabase dashboard → **SQL Editor** → **New query**. Then, **in this order**:

1. Open `C:\dev\dirghayuastro\supabase\migrations\0001_schema.sql` in Notepad, copy everything, paste it into the editor and click **Run**. You should see "Success. No rows returned".
2. Do the same with `0002_security.sql`.
3. Do the same with `0003_storage.sql`.
4. Do the same with `0004_service_role_grants.sql`. This lets the website's server read and write the database.
5. Do the same with `C:\dev\dirghayuastro\supabase\seed\0100_content.sql`. This copies your current website content (courses, services, FAQs, blog posts, teacher info) into the database.

If any file shows an error, stop and send me a screenshot of the error.

---

## Step 5 — Create the first admin (the owner)

**Use the same email address you signed up to Supabase with.** On the free plan, Supabase's built-in email service only delivers password-reset emails to members of your Supabase team. That's enough for one owner and costs $0.

1. **Authentication → Users → Add user → Create new user**
   - Email: your Supabase account email
   - Password: a strong password (at least 10 characters)
   - Tick **Auto Confirm User**
2. **SQL Editor → New query**. Paste the following, replacing the email, then click **Run**:

```sql
insert into public.admin_profiles (id, full_name, role)
select id, 'Suraj', 'owner'
from auth.users
where email = 'YOUR-EMAIL@example.com';
```

You should see "1 row affected".

---

## Step 6 — Connect the project to the code

Supabase dashboard → **Project Settings → API Keys** (and **Data API** for the URL).

1. In `C:\dev\dirghayuastro`, copy `.dev.vars.example` to a new file named `.dev.vars`.
2. Fill in:
   - `SUPABASE_URL`: the Project URL
   - `SUPABASE_PUBLISHABLE_KEY`: the **publishable** key (`sb_publishable_…`)
   - `SUPABASE_SECRET_KEY`: the **secret** key (`sb_secret_…`). This one is private: keep it only in this file.
   - `IP_HASH_SALT`: type any long random sentence
   - Leave the Turnstile test keys as they are.
3. `.dev.vars` is git-ignored, so it will never be uploaded to GitHub.

**You may share with me in chat:** the Project URL and the publishable key. Both are public by design.
**Never share:** the secret key, the database password or your admin password.

---

## Step 7 — Check that everything is connected

```powershell
cd C:\dev\dirghayuastro
npm run dev
```

Open http://localhost:8788/api/health. You should see `"database": "ok"` and every setting marked `true`.
The public website is available at http://localhost:8788 and works exactly as before.

---

### Free-plan notes
- **Pausing:** free projects pause after 7 days with no activity. Normal visitor traffic keeps the project awake. A free automatic keep-alive and daily backup (GitHub Actions) will be added in Phase 9.
- **Emails:** the built-in sender is limited to a few emails per hour, which is fine for one admin's password resets. Adding more admins with email resets later would need a free Resend account and your own domain.
