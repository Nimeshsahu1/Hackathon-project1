-- Safe Migration: Frontend-to-Database Column Fixes
-- Migration order: Run this after schema.sql, policies.sql, seed.sql
-- This script is idempotent and non-destructive

-- ============================================================
-- 1. Add missing updated_at column to saved_scholarships
-- ============================================================
alter table public.saved_scholarships
  add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;

-- ============================================================
-- 2. Add trigger for saved_scholarships updated_at
-- ============================================================
drop trigger if exists trg_saved_scholarships_updated_at on public.saved_scholarships;
create trigger trg_saved_scholarships_updated_at
  before update on public.saved_scholarships
  for each row execute procedure public.set_updated_at();

-- ============================================================
-- 3. Verify all other triggers are active
-- ============================================================
drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

drop trigger if exists trg_scholarships_updated_at on public.scholarships;
create trigger trg_scholarships_updated_at
  before update on public.scholarships
  for each row execute procedure public.set_updated_at();

drop trigger if exists trg_applications_updated_at on public.applications;
create trigger trg_applications_updated_at
  before update on public.applications
  for each row execute procedure public.set_updated_at();

drop trigger if exists trg_documents_updated_at on public.documents;
create trigger trg_documents_updated_at
  before update on public.documents
  for each row execute procedure public.set_updated_at();

drop trigger if exists trg_user_settings_updated_at on public.user_settings;
create trigger trg_user_settings_updated_at
  before update on public.user_settings
  for each row execute procedure public.set_updated_at();

-- ============================================================
-- 4. Ensure indexes exist for saved_scholarships and documents
-- ============================================================
create index if not exists idx_saved_user on public.saved_scholarships(user_id);
create index if not exists idx_saved_scholarship on public.saved_scholarships(scholarship_id);
create index if not exists idx_documents_user on public.documents(user_id);
create index if not exists idx_documents_scholarship on public.documents(scholarship_id);

-- ============================================================
-- 5. Add missing unique constraint on saved_scholarships
-- ============================================================
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'unique_user_scholarship'
  ) then
    alter table public.saved_scholarships
      add constraint unique_user_scholarship unique (user_id, scholarship_id);
  end if;
end $$;

-- ============================================================
-- 6. Add scholarship_id column to documents (optional link to scholarships)
-- ============================================================
alter table public.documents
  add column if not exists scholarship_id uuid references public.scholarships(scholarship_id) on delete cascade;

-- ============================================================
-- 7. Verify check constraints on profiles (annual_family_income, academic_marks)
-- ============================================================
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_annual_family_income_check') then
    alter table public.profiles
      add constraint profiles_annual_family_income_check check (annual_family_income is null or annual_family_income >= 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_academic_marks_check') then
    alter table public.profiles
      add constraint profiles_academic_marks_check check (academic_marks is null or (academic_marks >= 0 and academic_marks <= 100)) not valid;
  end if;
end $$;

-- ============================================================
-- 8. Verify check constraints on scholarships (scholarship_amount)
-- ============================================================
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'scholarships_scholarship_amount_check') then
    alter table public.scholarships
      add constraint scholarships_scholarship_amount_check check (scholarship_amount >= 0) not valid;
  end if;
end $$;

-- ============================================================
-- 9. Verify check constraints on documents (file_size)
-- ============================================================
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'documents_file_size_check') then
    alter table public.documents
      add constraint documents_file_size_check check (file_size is null or (file_size >= 0 and file_size <= 5242880)) not valid;
  end if;
end $$;

-- ============================================================
-- END OF MIGRATION
-- ============================================================
-- After running this migration, RELOAD THE SCHEMA CACHE in Supabase Dashboard:
-- Go to: Supabase Dashboard > SQL Editor > Click "Reload schema cache" button
--
-- OR run this command in SQL Editor:
SELECT pg_catalog.pg_backend_pid() as pid;