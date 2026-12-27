# Supabase Setup Guide — ScholarGuide AI

This guide walks through connecting **ScholarGuide AI** (static HTML/CSS/Vanilla JS) to your own Supabase project.

---

## 1. Create a Supabase Project

1. Sign in at [supabase.com](https://supabase.com) and create a new project.
2. Open **Project Settings → API** and note:
   - **Project URL** (`https://<project-ref>.supabase.co`)
   - **Project Ref** (the short identifier before `.supabase.co`)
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
// Your Supabase Project URL
window.SUPABASE_URL = 'https://<your-project-ref>.supabase.co';

// Your Supabase Anonymous Key
window.SUPABASE_ANON_KEY = '<your-publishable-or-anon-key>';

// AI Assistant Endpoint (empty string disables AI)
window.aiEndpoint = ''; // Set to Edge Function URL after deployment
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

## 6. Google Gemini AI Assistant Setup

The AI Assistant uses **Google Gemini API** via a secure Supabase Edge Function. This ensures your API key is never exposed to the frontend.

### Step 1: Get a Google Gemini API Key

1. Go to [Google AI Studio](https://aistudio.google.com/)
2. Sign in with your Google account
3. Click "Get API Key" and copy the key
4. **Save this key securely** - it will only be shown once

### Step 2: Install Supabase CLI (if not already installed)

```bash
# macOS/Linux
curl -fsSL https://supabase.com/download/cli | sh

# Windows (via Scoop)
scoop install supabase

# Or download from: https://supabase.com/docs/guides/functions
```

### Step 3: Login and Link Your Project

```bash
supabase login
supabase link --project-ref <your-project-ref>
```

### Step 4: Set Gemini API Key as a Supabase Secret

```bash
supabase secrets set GEMINI_API_KEY=<your-gemini-api-key>
```

### Step 5: (Optional) Set the Gemini Model

The Edge Function defaults to `gemini-2.0-flash`. To use a different model:

```bash
supabase secrets set AI_MODEL=gemini-2.0-flash
# Other options: gemini-1.5-pro, gemini-1.5-flash
```

### Step 6: Set Allowed Origin for CORS

For local development:
```bash
supabase secrets set ALLOWED_ORIGIN=http://localhost:5500
```

For production:
```bash
supabase secrets set ALLOWED_ORIGIN=https://<your-domain.com>
```

### Step 7: Verify Edge Function Entry Point

Before deploying, verify the entry point configuration. The Edge Function uses:
- Entry file: `supabase/functions/ai-assistant/index.ts`
- This is a **standalone Deno module** that does NOT import from `backend/api/`

Check configuration:
```bash
# Verify the function entry point
head -20 supabase/functions/ai-assistant/index.ts
```

**Do NOT deploy `backend/api/index.ts`** - that is the Express/Fastify API router and requires `config.ts` and other local modules.

### Step 8: Deploy the Edge Function

Deploy the standalone Gemini AI Edge Function:

```bash
supabase functions deploy ai-assistant --no-verify-jwt
```

After deployment, note the function URL in the output. It will look like:
```
https://<your-project-ref>.supabase.co/functions/v1/ai-assistant
```

**Troubleshooting deployment errors:**

If you see `Module not found config.ts at source/index.ts`:
1. Verify `supabase/config.toml` has the correct entry point:
   ```toml
   [functions]
   entry_point = "supabase/functions/ai-assistant/index.ts"
   ```
2. Ensure you're deploying `ai-assistant` function, NOT `backend/api`
3. Delete any stale function deployments and redeploy:
   ```bash
   supabase functions delete ai-assistant --yes
   supabase functions deploy ai-assistant --no-verify-jwt
   ```

### Step 9: Configure `aiEndpoint` in `JavaScript/config.js`

Edit `JavaScript/config.js` and set your `aiEndpoint`:

```js
window.aiEndpoint = 'https://<your-project-ref>.supabase.co/functions/v1/ai-assistant';
```

### Verification

After deployment, test the endpoint:
1. Sign in to your ScholarGuide AI application
2. Navigate to the **AI Assistant** page
3. The status should show **"Backend configured"** 
4. Try asking: "What documents are commonly required for Indian scholarships?"
5. You should receive a response from Gemini

---

## 11. Available Gemini Models

| Model | Description |
|-------|-------------|
| `gemini-2.0-flash` | Current production model (recommended) |
| `gemini-1.5-pro` | More reasoning capabilities, higher token limit |
| `gemini-1.5-flash` | Faster, lower cost alternative |

---

## 12. Run Locally

ES modules (`<script type="module">`) and Supabase Auth redirects require serving over HTTP (not `file://`):

```bash
# Option A: Python
python -m http.server 5500

# Option B: Node.js
npx serve -l 5500 .

# Option C: VS Code Live Server extension
# Option D: Supabase CLI
supabase start
```

Open `http://localhost:5500/index.html`.

---

## 13. Deploy

Because there is no build step, deploy the repository root to any static host (GitHub Pages, Netlify, Vercel, Cloudflare Pages).
- Make sure `JavaScript/config.js` contains only your public Supabase URL and publishable/anon key.
- Update Supabase **Site URL**, **Redirect URLs**, and Edge Function `ALLOWED_ORIGIN` to match your live HTTPS URL.

---

## 14. Security Best Practices

### API Key Security
- **NEVER** put `GEMINI_API_KEY` in frontend JavaScript, HTML, or config files
- Always use Supabase Edge Functions to proxy AI requests
- Store API keys as **secrets**, not environment variables

### Supabase Security
- RLS policies protect all database access
- Storage bucket is private by default
- Service role key is never exposed to the browser
- Always use the `anon` key for frontend authentication

### Development vs Production
- Local `ALLOWED_ORIGIN` should be `http://localhost:5500` for development
- Production `ALLOWED_ORIGIN` must be your live HTTPS domain
- Update both `SUPABASE_URL` and `aiEndpoint` in `config.js` for production

---

## Troubleshooting

### "AI backend is not configured"
- Verify `aiEndpoint` is set in `JavaScript/config.js`
- Check the Edge Function was deployed successfully
- Ensure `ALLOWED_ORIGIN` matches your domain

### "GEMINI_API_KEY secret is not configured"
- Run `supabase secrets set GEMINI_API_KEY=<your-key>`
- Verify the key was set: `supabase secrets list`
- Redeploy the function: `supabase functions deploy ai-assistant`

### "AI request failed (502)"
- Check the Gemini API key is valid
- Verify the model name is correct
- Check function logs: `supabase functions logs ai-assistant`

### "Invalid or expired session"
- Sign out and sign back in
- Clear browser localStorage for the site
- Check `SUPABASE_ANON_KEY` is correct

---

## Quick Reference Commands

```bash
# Login and link
supabase login
supabase link --project-ref <your-project-ref>

# Set secrets
supabase secrets set GEMINI_API_KEY=your-key
supabase secrets set AI_MODEL=gemini-2.0-flash
supabase secrets set ALLOWED_ORIGIN=http://localhost:5500

# Deploy function
supabase functions deploy ai-assistant

# View logs
supabase functions logs ai-assistant

# List secrets (redacted)
supabase secrets list
```