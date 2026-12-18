-- Квест дня: схема + RLS. Выполнить целиком в Supabase → SQL Editor → Run.

create table if not exists public.profiles (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  total_xp       int  not null default 0,
  streak         int  not null default 0,
  last_done_day  date,
  day_key        date,
  stage          int  not null default 1,
  branch         text,
  picked         text,
  contacts       int  not null default 0,
  messages       int  not null default 0,
  tv_used_ms     bigint not null default 0,
  tv_started_at  timestamptz,
  created_at     timestamptz not null default now()
);

create table if not exists public.choice_log (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind       text not null check (kind in ('chore','workout')),
  choice     text not null,
  created_at timestamptz not null default now()
);
create index if not exists choice_log_user_idx on public.choice_log (user_id, created_at);

create table if not exists public.dishes (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null,
  day        date not null,
  created_at timestamptz not null default now()
);
create index if not exists dishes_user_idx on public.dishes (user_id, created_at);

alter table public.profiles   enable row level security;
alter table public.choice_log enable row level security;
alter table public.dishes     enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own choices" on public.choice_log;
create policy "own choices" on public.choice_log
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own dishes" on public.dishes;
create policy "own dishes" on public.dishes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
