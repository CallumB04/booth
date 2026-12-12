-- 20261126000000_baseline.sql
--
-- !! HAND-WRITTEN RECONSTRUCTION. NOT PULLED FROM THE LIVE PROJECT. !!
--
-- The live booth schema (project ref uoahryacwtomfpeacpah) could not be read when
-- this file was written, so the six tables and two triggers below were reconstructed
-- from what the Go backend reads and writes. Column types, defaults, nullability,
-- constraint names and the exact trigger bodies are assumptions.
--
-- Before ANY push to the live project:
--   1. npx supabase login
--      npx supabase link --project-ref uoahryacwtomfpeacpah
--      npx supabase db pull --remote
--      npx supabase db pull --remote --schema auth   (catches the trigger on auth.users)
--   2. Reconcile this file against the pulled output (the pulled output wins), keep the
--      result in this file under this same version, and delete the auto-named pull files.
--      In particular check whether the live handle_new_user() inserts the welcome
--      notification; supabase/seed.sql relies on it doing so.
--   3. Mark this baseline as already applied on the remote instead of executing it there:
--        npx supabase migration repair --remote --status applied 20261126000000
--      The live database already has these objects. This file must never run against it.
--
-- Everything is written idempotently (if not exists / or replace / drop if exists)
-- so an accidental execution cannot destroy data, but that is a safety net, not a plan.

create extension if not exists pgcrypto with schema extensions;

-- ---------- user profiles (1:1 with auth.users) ----------
create table if not exists public.user_profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  first_name  text not null default '',
  last_name   text not null default '',
  avatar_url  text,
  country     text,
  created_at  timestamptz not null default now()
);

-- ---------- organisations ----------
create table if not exists public.organisations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  logo_url    text,
  created_by  uuid references public.user_profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.organisation_members (
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  user_id         uuid not null references public.user_profiles(id) on delete cascade,
  role            text not null default 'member' check (role in ('owner','admin','member')),
  invited_by      uuid references public.user_profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  primary key (organisation_id, user_id)
);

-- ---------- teams ----------
create table if not exists public.teams (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  name            text not null,
  description     text,
  color           text not null default 'blue',
  created_at      timestamptz not null default now()
);

create table if not exists public.team_members (
  team_id    uuid not null references public.teams(id) on delete cascade,
  user_id    uuid not null references public.user_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

-- ---------- notifications ----------
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.user_profiles(id) on delete cascade,
  type        text not null check (type in ('welcome','org-invite')),
  description text not null default '',
  read        boolean not null default false,
  archived    boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ---------- trigger: auth.users -> user_profiles (+ welcome notification) ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_profiles (id) values (new.id)
  on conflict (id) do nothing;
  insert into public.notifications (user_id, type, description)
  values (new.id, 'welcome', 'Welcome to booth');
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- trigger: organisations -> owner membership ----------
create or replace function public.handle_new_organisation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.created_by is not null then
    insert into public.organisation_members (organisation_id, user_id, role)
    values (new.id, new.created_by, 'owner')
    on conflict do nothing;
  end if;
  return new;
end $$;

drop trigger if exists on_organisation_created on public.organisations;
create trigger on_organisation_created
  after insert on public.organisations
  for each row execute function public.handle_new_organisation();
