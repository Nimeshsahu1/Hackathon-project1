-- Row Level Security (RLS) & Private Storage Policies for ScholarGuide AI
-- Migration order: 1) schema.sql  2) policies.sql  3) seed.sql
-- Safe to re-run (drops existing named policies before recreating them).

-- Enable RLS on all 6 application tables
alter table public.profiles enable row level security;
alter table public.scholarships enable row level security;
alter table public.saved_scholarships enable row level security;
alter table public.applications enable row level security;
alter table public.documents enable row level security;
alter table public.user_settings enable row level security;

-- Force RLS even for table owners when accessed through PostgREST roles
alter table public.profiles force row level security;
alter table public.scholarships force row level security;
alter table public.saved_scholarships force row level security;
alter table public.applications force row level security;
alter table public.documents force row level security;
alter table public.user_settings force row level security;

-- =========================================================
-- 1. PROFILES POLICIES (private per user)
-- =========================================================
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- =========================================================
-- 2. SCHOLARSHIPS POLICIES (public read-only; admin/service_role writes only)
-- =========================================================
drop policy if exists "Anyone can view verified scholarships" on public.scholarships;
drop policy if exists "Anyone can view scholarships" on public.scholarships;
drop policy if exists "Authenticated users can insert scholarships" on public.scholarships;
drop policy if exists "Authenticated users can update scholarships" on public.scholarships;
drop policy if exists "Authenticated users can delete scholarships" on public.scholarships;

create policy "Anyone can view scholarships"
  on public.scholarships for select
  to anon, authenticated
  using (true);

-- Note: Intentionally NO insert/update/delete policies for anon or authenticated.
-- Only service_role / Supabase SQL Editor administrators can modify the scholarship catalog.

-- =========================================================
-- 3. SAVED SCHOLARSHIPS POLICIES (private per user)
-- =========================================================
drop policy if exists "Users can view own saved scholarships" on public.saved_scholarships;
create policy "Users can view own saved scholarships"
  on public.saved_scholarships for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own saved scholarships" on public.saved_scholarships;
create policy "Users can insert own saved scholarships"
  on public.saved_scholarships for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own saved scholarships" on public.saved_scholarships;
create policy "Users can delete own saved scholarships"
  on public.saved_scholarships for delete
  to authenticated
  using (auth.uid() = user_id);

-- =========================================================
-- 4. APPLICATIONS POLICIES (private per user)
-- =========================================================
drop policy if exists "Users can view own applications" on public.applications;
create policy "Users can view own applications"
  on public.applications for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own applications" on public.applications;
create policy "Users can insert own applications"
  on public.applications for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own applications" on public.applications;
create policy "Users can update own applications"
  on public.applications for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own applications" on public.applications;
create policy "Users can delete own applications"
  on public.applications for delete
  to authenticated
  using (auth.uid() = user_id);

-- =========================================================
-- 5. DOCUMENTS POLICIES (private per user; self-verification blocked)
-- =========================================================
drop policy if exists "Users can view own documents" on public.documents;
create policy "Users can view own documents"
  on public.documents for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own documents" on public.documents;
create policy "Users can insert own documents"
  on public.documents for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and verification_status = 'Uploaded'
    and split_part(file_path, '/', 1) = auth.uid()::text
  );

drop policy if exists "Users can update own documents" on public.documents;
create policy "Users can update own documents"
  on public.documents for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
-- Note: Trigger trg_documents_protect_fields blocks authenticated users from
-- changing user_id, file_path, or verification_status on update.

drop policy if exists "Users can delete own documents" on public.documents;
create policy "Users can delete own documents"
  on public.documents for delete
  to authenticated
  using (auth.uid() = user_id);

-- =========================================================
-- 6. USER SETTINGS POLICIES (private per user)
-- =========================================================
drop policy if exists "Users can view own settings" on public.user_settings;
create policy "Users can view own settings"
  on public.user_settings for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own settings" on public.user_settings;
create policy "Users can insert own settings"
  on public.user_settings for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own settings" on public.user_settings;
create policy "Users can update own settings"
  on public.user_settings for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- =========================================================
-- 7. SUPABASE STORAGE: PRIVATE 'documents' BUCKET & OBJECT POLICIES
-- =========================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents',
  'documents',
  false,
  5242880,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can view own document files" on storage.objects;
create policy "Users can view own document files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can upload own document files" on storage.objects;
create policy "Users can upload own document files"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete own document files" on storage.objects;
create policy "Users can delete own document files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
