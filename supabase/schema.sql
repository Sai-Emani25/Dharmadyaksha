create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key,
  name text not null,
  email text not null,
  phone text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.cases (
  id uuid primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  summary text not null,
  strength_score integer,
  language text,
  status text,
  next_step text,
  updated_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  type text,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.evidence (
  id uuid primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  summary text not null,
  sha256 text not null,
  md5_placeholder text,
  certificate text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.lawyers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text,
  state text,
  court text,
  languages text[] not null default '{}',
  specialties text[] not null default '{}',
  years_experience integer not null default 0,
  bar_registration text,
  contact_email text,
  contact_phone text,
  profile_url text,
  verified boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.users enable row level security;
alter table public.cases enable row level security;
alter table public.documents enable row level security;
alter table public.evidence enable row level security;
alter table public.lawyers enable row level security;

drop policy if exists "anon full access users" on public.users;
drop policy if exists "anon full access cases" on public.cases;
drop policy if exists "anon full access documents" on public.documents;
drop policy if exists "anon full access evidence" on public.evidence;
drop policy if exists "anon full access lawyers" on public.lawyers;

create policy "anon full access users" on public.users for all to anon using (true) with check (true);
create policy "anon full access cases" on public.cases for all to anon using (true) with check (true);
create policy "anon full access documents" on public.documents for all to anon using (true) with check (true);
create policy "anon full access evidence" on public.evidence for all to anon using (true) with check (true);
create policy "anon full access lawyers" on public.lawyers for all to anon using (true) with check (true);

create index if not exists cases_user_id_idx on public.cases(user_id);
create index if not exists documents_user_id_idx on public.documents(user_id);
create index if not exists evidence_user_id_idx on public.evidence(user_id);
create index if not exists lawyers_verified_idx on public.lawyers(verified);
