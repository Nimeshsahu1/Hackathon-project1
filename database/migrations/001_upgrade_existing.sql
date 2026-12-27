-- Non-destructive upgrade migration for databases created with the original schema.sql
-- Run this ONLY if you already created the tables before the audit fixes.
-- This script never drops tables or deletes existing data.

alter table public.profiles
  add column if not exists current_year text,
  add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;

alter table public.scholarships
  add column if not exists basis text,
  add column if not exists category text default 'All',
  add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;

alter table public.documents
  add column if not exists original_filename text,
  add column if not exists mime_type text,
  add column if not exists file_size bigint,
  add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;

alter table public.user_settings
  add column if not exists compact_view boolean default false not null;

-- Add missing updated_at column to saved_scholarships (was missing in original schema)
alter table public.saved_scholarships
  add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;

-- Add missing user_id column to saved_scholarships (was missing in original schema)
alter table public.saved_scholarships
  alter column user_id set not null;

-- Add missing unique constraint on saved_scholarships(user_id, scholarship_id)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'unique_user_scholarship'
  ) then
    alter table public.saved_scholarships
      add constraint unique_user_scholarship unique (user_id, scholarship_id);
  end if;
end $$;

-- Add unique constraint on scholarships(scholarship_name, provider) only if missing
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'unique_scholarship_name_provider'
  ) then
    alter table public.scholarships
      add constraint unique_scholarship_name_provider unique (scholarship_name, provider);
  end if;
end $$;

-- Add unique constraint on documents(file_path) only if missing
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'documents_file_path_key'
  ) then
    alter table public.documents
      add constraint documents_file_path_key unique (file_path);
  end if;
end $$;

-- Backfill check constraints safely if missing (uses NOT VALID to avoid failing on legacy rows)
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
  if not exists (select 1 from pg_constraint where conname = 'scholarships_scholarship_amount_check') then
    alter table public.scholarships
      add constraint scholarships_scholarship_amount_check check (scholarship_amount >= 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'documents_file_size_check') then
    alter table public.documents
      add constraint documents_file_size_check check (file_size is null or (file_size >= 0 and file_size <= 5242880)) not valid;
  end if;
end $$;

-- Re-run schema.sql functions/triggers/indexes and policies.sql after this migration.
