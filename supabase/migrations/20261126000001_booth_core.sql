-- 20261126000001_booth_core.sql
-- booth rescope: requests -> tickets -> approval -> send; knowledge; connections; invites; settings.
--
-- Enumerations are text + CHECK (not Postgres enums) because migrations run in a
-- transaction and ALTER TYPE ... ADD VALUE cannot.
-- RLS is enabled on every table with no policies: anon/authenticated get nothing through
-- PostgREST, and the Go backend (connecting as the table owner) is the enforcement layer.

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create table public.organisation_settings (
  organisation_id uuid primary key references public.organisations(id) on delete cascade,
  approval_threshold numeric(3,2) not null default 0.75 check (approval_threshold between 0 and 1),
  auto_send boolean not null default false,
  tone text not null default 'neutral' check (tone in ('neutral','concise','friendly','formal')),
  ticket_template text not null default '',
  default_destination_connection_id uuid,
  onboarding_dismissed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger organisation_settings_set_updated_at before update on public.organisation_settings
  for each row execute function public.set_updated_at();
create or replace function public.handle_new_organisation_settings()
returns trigger language plpgsql security definer set search_path = public as $$
begin insert into public.organisation_settings (organisation_id) values (new.id) on conflict do nothing; return new; end $$;
create trigger on_organisation_created_settings after insert on public.organisations
  for each row execute function public.handle_new_organisation_settings();
insert into public.organisation_settings (organisation_id) select id from public.organisations on conflict do nothing;

create table public.organisation_invites (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('admin','member')),
  token text not null unique default encode(gen_random_bytes(24), 'hex'),
  invited_by uuid references public.user_profiles(id) on delete set null,
  accepted_at timestamptz,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);
create unique index organisation_invites_pending_email_uq on public.organisation_invites (organisation_id, lower(email)) where accepted_at is null;
create index organisation_invites_org_idx on public.organisation_invites (organisation_id, created_at desc);

create table public.connections (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  provider text not null check (provider in ('slack','teams','jira','linear','github','notion','granola')),
  role text not null check (role in ('chat','destination','source')),
  status text not null default 'pending' check (status in ('pending','connected','error','disconnected')),
  config jsonb not null default '{}'::jsonb,
  error_message text,
  connected_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organisation_id, provider)
);
create trigger connections_set_updated_at before update on public.connections for each row execute function public.set_updated_at();
alter table public.organisation_settings add constraint organisation_settings_default_destination_fk
  foreign key (default_destination_connection_id) references public.connections(id) on delete set null;

create table public.knowledge_entries (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  kind text not null check (kind in ('term','person','rule','source')),
  title text not null check (length(title) between 1 and 200),
  body text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index knowledge_entries_org_kind_idx on public.knowledge_entries (organisation_id, kind, updated_at desc);
create index knowledge_entries_search_idx on public.knowledge_entries using gin (to_tsvector('english', title || ' ' || body));
create trigger knowledge_entries_set_updated_at before update on public.knowledge_entries for each row execute function public.set_updated_at();

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  requester_id uuid references public.user_profiles(id) on delete set null,
  source text not null default 'web' check (source in ('web','slack','teams','cli','api')),
  mode text not null check (mode in ('quick','chat','transcript')),
  raw_input text not null check (length(raw_input) <= 100000),
  title text,
  status text not null default 'drafting' check (status in ('drafting','needs_review','ready','sent','discarded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index requests_org_status_idx on public.requests (organisation_id, status, created_at desc);
create index requests_org_requester_idx on public.requests (organisation_id, requester_id, created_at desc);
create trigger requests_set_updated_at before update on public.requests for each row execute function public.set_updated_at();

create table public.request_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  role text not null check (role in ('user','booth','system')),
  content text not null check (length(content) <= 100000),
  created_at timestamptz not null default now()
);
create index request_messages_request_idx on public.request_messages (request_id, created_at);

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  request_id uuid not null references public.requests(id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  type text not null default 'task' check (type in ('bug','feature','task','question')),
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  problem text not null default '',
  acceptance_criteria text[] not null default '{}',
  context text not null default '',
  notes text not null default '',
  assignee_id uuid references public.user_profiles(id) on delete set null,
  team_id uuid references public.teams(id) on delete set null,
  destination_connection_id uuid references public.connections(id) on delete set null,
  confidence numeric(3,2) check (confidence is null or confidence between 0 and 1),
  rationale text not null default '',
  status text not null default 'draft' check (status in ('draft','needs_review','approved','sent','rejected')),
  external_key text,
  external_url text,
  approved_by uuid references public.user_profiles(id) on delete set null,
  sent_by uuid references public.user_profiles(id) on delete set null,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tickets_org_status_idx on public.tickets (organisation_id, status, updated_at desc);
create index tickets_org_assignee_idx on public.tickets (organisation_id, assignee_id);
create index tickets_request_idx on public.tickets (request_id);
create index tickets_org_sent_idx on public.tickets (organisation_id, sent_at desc) where status = 'sent';
create trigger tickets_set_updated_at before update on public.tickets for each row execute function public.set_updated_at();

create table public.ticket_events (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  actor_id uuid references public.user_profiles(id) on delete set null,
  kind text not null check (kind in ('created','edited','approved','rejected','reassigned','sent')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index ticket_events_ticket_idx on public.ticket_events (ticket_id, created_at);

alter table public.user_profiles enable row level security;
alter table public.organisations enable row level security;
alter table public.organisation_members enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.notifications enable row level security;
alter table public.organisation_settings enable row level security;
alter table public.organisation_invites enable row level security;
alter table public.connections enable row level security;
alter table public.knowledge_entries enable row level security;
alter table public.requests enable row level security;
alter table public.request_messages enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_events enable row level security;
-- No policies on purpose: anon/authenticated via PostgREST get nothing; the Go service connects as the owner.
