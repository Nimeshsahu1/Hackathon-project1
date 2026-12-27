-- ScholarGuide AI Complete Database Schema
-- Migration order: 1) schema.sql  2) policies.sql  3) seed.sql
-- Safe to run on a fresh Supabase PostgreSQL project.
-- If upgrading an existing database created with the old schema.sql,
-- run database/migrations/001_upgrade_existing.sql before policies.sql and seed.sql.

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc'::text, now());
  return new;
end;
$$;

-- 1. PROFILES TABLE (extends auth.users)
create table if not exists public.profiles (
  user_id uuid references auth.users(id) on delete cascade primary key,
  full_name text not null default 'Student',
  email text not null,
  phone text,
  date_of_birth date,
  state text,
  city text,
  college text,
  education_level text,
  current_year text,
  stream text,
  annual_family_income numeric check (annual_family_income is null or annual_family_income >= 0),
  academic_marks numeric check (academic_marks is null or (academic_marks >= 0 and academic_marks <= 100)),
  category text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. SCHOLARSHIPS TABLE (public read-only catalog; admin/service_role writes)
create table if not exists public.scholarships (
  scholarship_id uuid default uuid_generate_v4() primary key,
  scholarship_name text not null,
  provider text not null,
  scholarship_type text not null check (scholarship_type in ('Government', 'Private', 'International')),
  education_level text not null,
  scholarship_amount numeric not null check (scholarship_amount >= 0),
  deadline date not null,
  basis text,
  eligibility_criteria text,
  income_limit numeric check (income_limit is null or income_limit >= 0),
  minimum_marks numeric check (minimum_marks is null or (minimum_marks >= 0 and minimum_marks <= 100)),
  state text,
  category text default 'All',
  stream text default 'All streams',
  required_documents text[] default '{}'::text[] not null,
  description text,
  official_application_url text,
  verification_status text default 'Demo' not null check (verification_status in ('Verified', 'Unverified', 'Demo')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  constraint unique_scholarship_name_provider unique (scholarship_name, provider)
);

-- 3. SAVED SCHOLARSHIPS TABLE (prevents duplicate bookmarks per user)
create table if not exists public.saved_scholarships (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(user_id) on delete cascade not null,
  scholarship_id uuid references public.scholarships(scholarship_id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  constraint unique_user_scholarship unique (user_id, scholarship_id)
);

-- 4. APPLICATIONS TABLE (prevents duplicate tracker entries per user/scholarship)
create table if not exists public.applications (
  application_id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(user_id) on delete cascade not null,
  scholarship_id uuid references public.scholarships(scholarship_id) on delete cascade not null,
  application_status text default 'Planning' not null check (application_status in ('Planning', 'In progress', 'Submitted', 'Under review', 'Selected', 'Not selected')),
  application_date date default current_date not null,
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  constraint unique_user_application unique (user_id, scholarship_id)
);

-- 5. DOCUMENTS TABLE (stores private Storage object paths, never public URLs)
create table if not exists public.documents (
  document_id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(user_id) on delete cascade not null,
  document_name text not null,
  original_filename text,
  file_path text not null unique,
  mime_type text,
  file_size bigint check (file_size is null or (file_size >= 0 and file_size <= 5242880)),
  verification_status text default 'Uploaded' not null check (verification_status in ('Uploaded', 'Verified', 'Rejected')),
  uploaded_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  scholarship_id uuid references public.scholarships(scholarship_id) on delete cascade
);

-- 6. USER SETTINGS TABLE
create table if not exists public.user_settings (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(user_id) on delete cascade unique not null,
  theme text default 'light' not null check (theme in ('light', 'dark')),
  compact_view boolean default false not null,
  notification_preferences boolean default true not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Indexes for performance
create index if not exists idx_scholarships_type on public.scholarships(scholarship_type);
create index if not exists idx_scholarships_level on public.scholarships(education_level);
create index if not exists idx_scholarships_deadline on public.scholarships(deadline);
create index if not exists idx_scholarships_state on public.scholarships(state);
create index if not exists idx_saved_user on public.saved_scholarships(user_id);
create index if not exists idx_saved_scholarship on public.saved_scholarships(scholarship_id);
create index if not exists idx_applications_user on public.applications(user_id);
create index if not exists idx_applications_scholarship on public.applications(scholarship_id);
create index if not exists idx_applications_status on public.applications(application_status);
create index if not exists idx_documents_user on public.documents(user_id);
create index if not exists idx_documents_scholarship on public.documents(scholarship_id);

-- updated_at triggers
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

-- Saved scholarships: need trigger to maintain updated_at on updates
drop trigger if exists trg_saved_scholarships_updated_at on public.saved_scholarships;
create trigger trg_saved_scholarships_updated_at
  before update on public.saved_scholarships
  for each row execute procedure public.set_updated_at();

-- Prevent authenticated users from self-verifying documents or changing ownership/file_path
create or replace function public.protect_document_privileged_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  if jwt_role = 'authenticated' then
    if new.user_id is distinct from old.user_id then
      raise exception 'Cannot modify document owner.';
    end if;
    if new.file_path is distinct from old.file_path then
      raise exception 'Cannot modify document storage path directly.';
    end if;
    if new.verification_status is distinct from old.verification_status then
      raise exception 'Only administrators can change document verification status.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_documents_protect_fields on public.documents;
create trigger trg_documents_protect_fields
  before update on public.documents
  for each row execute procedure public.protect_document_privileged_fields();

-- Automatic profile and default settings creation on Auth signup (idempotent)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (user_id, full_name, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'Student'),
    coalesce(new.email, '')
  )
  on conflict (user_id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
