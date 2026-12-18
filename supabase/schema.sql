-- ============================================================================
-- مدرسة عمر بن الخطاب لتعليم القرآن الكريم وترتيله — بسكرة
-- Complete Supabase PostgreSQL Schema & Row-Level Security (RLS) Setup
-- Copy and paste this entire file into the Supabase SQL Editor and click "Run"
-- ============================================================================

-- 1. USER PROFILES & ROLE-BASED ACCESS CONTROL (admin, teacher, student)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name text not null default 'مستخدم',
  role text not null default 'student' check (role in ('admin', 'teacher', 'student')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Helper function to check the current logged-in user's role safely
create or replace function public.get_my_role()
returns text
language sql
security definer
stable
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Profiles RLS Policies:
-- Every authenticated user can read their own profile; admins can read and update all profiles
drop policy if exists "Users can read own profile or admin reads all" on public.profiles;
create policy "Users can read own profile or admin reads all"
  on public.profiles for select
  using (auth.uid() = id or public.get_my_role() = 'admin');

drop policy if exists "Users can update own name" on public.profiles;
create policy "Users can update own name"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

drop policy if exists "Admins can update any profile role" on public.profiles;
create policy "Admins can update any profile role"
  on public.profiles for update
  using (public.get_my_role() = 'admin');

-- Automatically create a profile row when a new user signs up via Supabase Auth
-- Note: The very first user who registers in the database automatically becomes 'admin'!
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_count integer;
  assigned_role text;
begin
  select count(*) into existing_count from public.profiles;
  if existing_count = 0 then
    assigned_role := 'admin';
  else
    assigned_role := 'student';
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'طالب'), '@', 1)),
    assigned_role
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- 2. LESSONS TABLE (Supports Courses, Video/Audio, Quizzes, Sources & Review)
-- ============================================================================
create table if not exists public.lessons (
  id text primary key,
  title_ar text not null,
  category text not null,
  category_slug text not null,
  module text not null default 'وحدة تعليمية',
  madhhab text,
  difficulty text not null default 'مبتدئ',
  description text not null default '',
  duration_minutes integer not null default 5,
  objectives jsonb not null default '[]'::jsonb,
  keywords jsonb not null default '[]'::jsonb,
  content_markdown text not null default '',
  tunisian_explanation jsonb,
  key_concepts jsonb,
  obligations_summary jsonb,
  sources jsonb not null default '[]'::jsonb,
  quiz jsonb not null default '[]'::jsonb,
  video_id text,
  video_url text,
  audio_url text,
  review_status text not null default 'draft' check (review_status in ('draft', 'in_review', 'approved')),
  review_notice text,
  reviewer_name text,
  reviewed_at text,
  published boolean not null default false,
  is_preview_demo boolean not null default false,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.lessons enable row level security;

-- Lessons RLS Policies:
-- 1) Public visitors & students can read approved+published lessons OR preview lessons
drop policy if exists "Public can view published or preview lessons" on public.lessons;
create policy "Public can view published or preview lessons"
  on public.lessons for select
  using (
    (review_status = 'approved' and published = true)
    or is_preview_demo = true
    or public.get_my_role() in ('admin', 'teacher')
  );

-- 2) Teachers and Admins can insert new lessons
drop policy if exists "Teachers and Admins can create lessons" on public.lessons;
create policy "Teachers and Admins can create lessons"
  on public.lessons for insert
  with check (
    public.get_my_role() = 'admin'
    or (
      public.get_my_role() = 'teacher'
      and review_status in ('draft', 'in_review')
      and published = false
    )
  );

-- 3) Teachers can update drafts/previews; Admins can update & approve any lesson
drop policy if exists "Teachers and Admins can update lessons" on public.lessons;
create policy "Teachers and Admins can update lessons"
  on public.lessons for update
  using (public.get_my_role() in ('admin', 'teacher'))
  with check (
    public.get_my_role() = 'admin'
    or (
      public.get_my_role() = 'teacher'
      and review_status in ('draft', 'in_review')
      and published = false
    )
  );

-- 4) Only Admins can delete lessons
drop policy if exists "Only Admins can delete lessons" on public.lessons;
create policy "Only Admins can delete lessons"
  on public.lessons for delete
  using (public.get_my_role() = 'admin');

-- ============================================================================
-- 3. STUDENT CLOUD PROGRESS SYNC TABLE (Optional for logged-in students)
-- ============================================================================
create table if not exists public.user_progress (
  user_id uuid references auth.users on delete cascade primary key,
  progress_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_progress enable row level security;

drop policy if exists "Users manage own progress" on public.user_progress;
create policy "Users manage own progress"
  on public.user_progress for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Admins and teachers can view all student progress" on public.user_progress;
create policy "Admins and teachers can view all student progress"
  on public.user_progress for select
  using (public.get_my_role() in ('admin', 'teacher'));

-- Also allow teachers to read student profiles so they can see student names alongside progress
drop policy if exists "Users can read own profile or admin reads all" on public.profiles;
create policy "Users can read own profile or staff reads all"
  on public.profiles for select
  using (auth.uid() = id or public.get_my_role() in ('admin', 'teacher'));

-- ============================================================================
-- 4. STORAGE BUCKET FOR VIDEOS & AUDIO RECITATIONS (1 GB Free on Supabase)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('school-media', 'school-media', true)
on conflict (id) do nothing;

drop policy if exists "Public can read school media" on storage.objects;
create policy "Public can read school media"
  on storage.objects for select
  using (bucket_id = 'school-media');

drop policy if exists "Teachers and Admins can upload school media" on storage.objects;
create policy "Teachers and Admins can upload school media"
  on storage.objects for insert
  with check (
    bucket_id = 'school-media'
    and public.get_my_role() in ('admin', 'teacher')
  );

-- ============================================================================
-- 5. STUDENT MESSAGES & COURSE RECLAMATIONS TABLE
-- ============================================================================
create table if not exists public.reclamations (
  id uuid default gen_random_uuid() primary key,
  sender_name text not null,
  sender_email text,
  category text not null default 'lesson_error' check (category in ('lesson_error', 'technical', 'suggestion', 'question')),
  lesson_title text,
  message text not null,
  status text not null default 'new' check (status in ('new', 'in_review', 'resolved')),
  admin_note text,
  created_at timestamptz not null default now()
);

alter table public.reclamations enable row level security;

-- Anyone (visitor or student) can submit a message or course reclamation
drop policy if exists "Anyone can submit a reclamation" on public.reclamations;
create policy "Anyone can submit a reclamation"
  on public.reclamations for insert
  with check (true);

-- Only Admins and Teachers can read and update reclamations
drop policy if exists "Staff can read all reclamations" on public.reclamations;
create policy "Staff can read all reclamations"
  on public.reclamations for select
  using (public.get_my_role() in ('admin', 'teacher'));

drop policy if exists "Staff can update reclamations" on public.reclamations;
create policy "Staff can update reclamations"
  on public.reclamations for update
  using (public.get_my_role() in ('admin', 'teacher'));

drop policy if exists "Only Admins can delete reclamations" on public.reclamations;
create policy "Only Admins can delete reclamations"
  on public.reclamations for delete
  using (public.get_my_role() = 'admin');
