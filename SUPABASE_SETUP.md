# Supabase Setup Guide — ScholarGuide AI

This guide walks through connecting **ScholarGuide AI** (static HTML/CSS/Vanilla JS) to your own Supabase project.

---

## 1. Create a Supabase Project

1. Sign in at [supabase.com](https://supabase.com) and create a new project.
2. Open **Project Settings → API** and note:
   - **Project URL** (`https://<project-ref>.supabase.co`)
   - **Publishable / `anon` key** (safe for frontend browser use **only** because RLS is enabled)
3. **Never** copy the `service_role` key into frontend JavaScript, HTML, or Git.

---

## 2. Run Database SQL Scripts (in order)

Open **SQL Editor** in your Supabase Dashboard and execute each file **in this exact order**:

### Fresh database
1. [`database/schema.sql`](database/schema.sql) — creates all 6 tables (`profiles`, `scholarships`, `saved_scholarships`, `applications`, `documents`, `user_settings`), constraints, indexes, `updated_at` triggers, document protection trigger, and automatic signup trigger `handle_new_user()`.
2. [`database/policies.sql`](database/policies.sql) — enables & forces Row Level Security (RLS) on all 6 tables, restricts writes on `scholarships` to admins/`service_role`, creates the **private** `documents` storage bucket (5 MB max; PDF/JPG/PNG/WEBP), and configures per-user `storage.objects` policies.
3. [`database/seed.sql`](database/seed.sql) — inserts illustrative sample scholarships idempotently (`ON CONFLICT DO NOTHING`). Entries are marked `Demo` until verified against official portals.

### Upgrading an existing database (non-destructive)
If you previously executed an older `schema.sql`:
1. Run [`database/migrations/001_upgrade_existing.sql`](database/migrations/001_upgrade_existing.sql) first (adds missing columns/constraints without dropping tables or deleting data).
2. Re-run `database/schema.sql` (functions, triggers, indexes are idempotent).
3. Re-run `database/policies.sql` (drops & recreates named policies safely).
4. Optionally re-run `database/seed.sql` (skips duplicates).

---

## 3. Configure Frontend (`JavaScript/config.js`)

Because this is a static Vanilla JS application with no bundler, `.env` files are **not** loaded by the browser. Edit [`JavaScript/config.js`](JavaScript/config.js):

```js
window.SCHOLARGUIDE_CONFIG = {
  supabaseUrl: 'https://<your-project-ref>.supabase.co',
  supabaseAnonKey: '<your-publishable-or-anon-key>',
  aiEndpoint: '' // Optional: deployed Edge Function URL
};
```

> **Security note:** Frontend keys in `config.js` are visible to anyone visiting the website. Security is enforced on the server by **PostgreSQL Row Level Security (RLS)** and **private Storage policies**, not by hiding the anon key.

---

## 4. Configure Authentication URLs

In **Supabase Dashboard → Authentication → URL Configuration**:
- Set **Site URL** to your local dev URL (e.g. `http://localhost:5500`) or production domain.
- Add **Redirect URLs**:
  - `http://localhost:5500/dashboard.html`
  - `http://localhost:5500/login.html`
  - (plus your deployed HTTPS domain equivalents)

For local testing without email verification delays, you may temporarily toggle email confirmation in **Authentication → Providers → Email**. Keep email confirmation **enabled** in production.

---

## 5. Verify Private Storage Bucket (`documents`)

`database/policies.sql` creates the bucket automatically. Confirm under **Storage → Buckets**:
- Bucket name: `documents`
- **Public bucket: OFF (Private)**
- File size limit: `5 MB`
- Allowed MIME types: `application/pdf`, `image/jpeg`, `image/png`, `image/webp`
- Storage path format: `<auth.uid()>/<timestamp>-<filename>` (enforced by RLS policy)
- Files are opened via short-lived **signed URLs** (5-minute expiry).

---

## 6. Optional: Deploy Secure AI Assistant Edge Function

The frontend never holds an AI provider API key. To enable live responses in `ai-assistant.html`:

```bash
# Install Supabase CLI, login, and link your project
supabase login
supabase link --project-ref <your-project-ref>

# Set server-side secrets
supabase secrets set \
  AI_API_KEY=<your-provider-key> \
  AI_API_URL=https://api.openai.com/v1/chat/completions \
  AI_MODEL=gpt-4o-mini \
  ALLOWED_ORIGIN=http://localhost:5500

# Deploy the Edge Function
supabase functions deploy ai-assistant
```

Then set `aiEndpoint` in `JavaScript/config.js` to:
```
https://<your-project-ref>.supabase.co/functions/v1/ai-assistant
```

If `aiEndpoint` is left blank, `ai-assistant.html` safely shows a configuration notice rather than generating fake AI responses.

---

## 7. Run Locally

ES modules (`<script type="module">`) and Supabase Auth redirects require serving over HTTP (not `file://`):

```bash
# Option A: Python
python -m http.server 5500

# Option B: Node.js
npx serve -l 5500 .
```

Open `http://localhost:5500/index.html`.

---

## 8. Deploy

Because there is no build step, deploy the repository root to any static host (GitHub Pages, Netlify, Vercel, Cloudflare Pages).
- Make sure `JavaScript/config.js` contains only your public Supabase URL and publishable/anon key.
- Update Supabase **Site URL**, **Redirect URLs**, and Edge Function `ALLOWED_ORIGIN` to match your live HTTPS URL.
