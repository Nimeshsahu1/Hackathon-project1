# ScholarGuide AI

A static HTML, CSS, and Vanilla JavaScript scholarship workspace powered by **Supabase** (PostgreSQL, Authentication, Row Level Security, and private Storage).

## Features
- **Public browsing:** Landing page (`index.html`), Scholarship Discovery (`scholarships.html`), Eligibility Checker (`eligibility.html`), and Scholarship Overview (`scholarship-details.html`).
- **Authentication:** Sign up, log in, sign out, password reset, and recovery flow (`login.html`, `signup.html`) via Supabase Auth.
- **Private student workspace (RLS-protected):**
  - Dashboard KPIs, profile completion progress, and deadline reminders (`dashboard.html`)
  - Matched opportunities (`matched.html`)
  - Saved scholarships (`saved-scholarships.html`)
  - Application tracker (`applications.html`)
  - Private document upload/checklist with signed URLs (`documents.html`)
  - Student profile editor (`profile.html`)
  - Account-synced settings (`settings.html`)
  - AI Assistant wired to an optional server-side Edge Function (`ai-assistant.html`)

## Project Structure
```text
├── *.html                         # 14 application pages
├── Assets/icons/logo.svg          # App icon
├── CSS/                           # Shared stylesheet, theme, brand, icons, animations, responsive
├── JavaScript/
│   ├── config.js                  # Frontend public Supabase config (URL + anon/publishable key only)
│   ├── config.example.js          # Template configuration
│   ├── services/                  # Supabase client, auth, profile, scholarship, application, document, AI services
│   ├── utils/                     # Constants and shared UI/auth/eligibility helpers
│   └── *.js                       # Page controllers (one per page)
├── database/
│   ├── schema.sql                 # Tables, constraints, indexes, triggers
│   ├── policies.sql               # RLS policies + private storage bucket policies
│   ├── seed.sql                   # Idempotent demo scholarship records
│   └── migrations/
│       └── 001_upgrade_existing.sql
├── supabase/functions/ai-assistant/index.ts  # Optional secure AI Edge Function
├── .env.example                   # Server-side secret reference
├── .gitignore
└── SUPABASE_SETUP.md              # Step-by-step setup guide
```

## Quick Start
1. Follow [`SUPABASE_SETUP.md`](SUPABASE_SETUP.md) to create your Supabase project, run the SQL scripts, and populate `JavaScript/config.js`.
2. Serve the project over HTTP (required for ES modules):
   ```bash
   python -m http.server 5500
   ```
3. Open `http://localhost:5500/index.html`.

## Known Limitations
- Scholarship entries in `database/seed.sql` are marked `Demo` and contain illustrative values — verify all schemes with official providers before production use.
- AI Assistant requires deploying `supabase/functions/ai-assistant/index.ts` with a server-side `AI_API_KEY`; without it, the page displays a clear configuration notice.
- Document uploads store files privately as `Uploaded` (unverified); verification requires an admin/`service_role` action.
- Frontend keys in `JavaScript/config.js` must be the public publishable/`anon` key only — never `service_role`.
