-- Ticket keys (like Linear's ACM-142) and profile pictures in Supabase Storage.
--
-- 1. Ticket keys
--    Every organisation has a ticket_prefix (2-5 uppercase letters/digits, starting with a
--    letter) and a ticket_counter. Every ticket gets a number, assigned by a BEFORE INSERT
--    trigger from the organisation's counter. The key shown to people is prefix || '-' ||
--    number, computed when read, so changing the prefix changes how every key is displayed.
--    The primary key of a ticket is still its uuid. Numbers are never reused: the counter only
--    goes up, and deleting a ticket does not give its number back.
--
-- 2. Avatars
--    A public "avatars" bucket. Anyone can read; a signed-in user can only write objects in a
--    folder named after their own user id ("{auth.uid()}/avatar-....png").

-- ---------- 1. ticket keys ----------

-- Default prefix for an organisation name: the first three letters, uppercased. Digits are
-- kept after the first letter; anything else is dropped. Names with fewer than two usable
-- characters are padded with X, and names with no letters at all get "TKT".
--   Acme Robotics -> ACM, Northwind Studio -> NOR, Q -> QXX, 3M -> MXX, 42 -> TKT
create or replace function public.default_ticket_prefix(p_name text)
returns text language sql immutable as $$
  select case
    when s = '' then 'TKT'
    else rpad(left(s, 3), 3, 'X')
  end
  from (
    -- strip everything that isn't A-Z or 0-9, then anything before the first letter
    select regexp_replace(regexp_replace(upper(coalesce(p_name, '')), '[^A-Z0-9]', '', 'g'), '^[0-9]+', '') as s
  ) x
$$;

alter table public.organisations add column if not exists ticket_prefix text;
alter table public.organisations add column if not exists ticket_counter int not null default 0;

update public.organisations set ticket_prefix = public.default_ticket_prefix(name) where ticket_prefix is null;

alter table public.organisations alter column ticket_prefix set not null;
alter table public.organisations add constraint organisations_ticket_prefix_format
  check (ticket_prefix ~ '^[A-Z][A-Z0-9]{1,4}$');
alter table public.organisations add constraint organisations_ticket_counter_nonnegative
  check (ticket_counter >= 0);

-- New organisations get the default prefix unless one is given.
create or replace function public.set_default_ticket_prefix()
returns trigger language plpgsql as $$
begin
  if new.ticket_prefix is null or new.ticket_prefix = '' then
    new.ticket_prefix := public.default_ticket_prefix(new.name);
  end if;
  return new;
end $$;

drop trigger if exists organisations_set_default_ticket_prefix on public.organisations;
create trigger organisations_set_default_ticket_prefix
  before insert on public.organisations
  for each row execute function public.set_default_ticket_prefix();

-- Number existing tickets per organisation, oldest first.
alter table public.tickets add column if not exists number int;

update public.tickets t set number = n.rn
from (
  select id, row_number() over (partition by organisation_id order by created_at, id) as rn
  from public.tickets
) n
where t.id = n.id;

update public.organisations o set ticket_counter = coalesce(
  (select max(t.number) from public.tickets t where t.organisation_id = o.id), 0);

alter table public.tickets alter column number set not null;
alter table public.tickets add constraint tickets_number_positive check (number > 0);
alter table public.tickets add constraint tickets_organisation_number_key unique (organisation_id, number);

-- Assigns the next number of the ticket's organisation. The UPDATE takes a row lock on the
-- organisation, so concurrent inserts into one organisation queue behind each other and each
-- gets its own number; different organisations don't block each other. Any number given by
-- the caller is ignored.
create or replace function public.assign_ticket_number()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.organisations
     set ticket_counter = ticket_counter + 1
   where id = new.organisation_id
  returning ticket_counter into new.number;

  if new.number is null then
    raise exception 'organisation % does not exist', new.organisation_id
      using errcode = 'foreign_key_violation';
  end if;
  return new;
end $$;

drop trigger if exists tickets_assign_number on public.tickets;
create trigger tickets_assign_number
  before insert on public.tickets
  for each row execute function public.assign_ticket_number();

-- A ticket keeps its number for life.
create or replace function public.keep_ticket_number()
returns trigger language plpgsql as $$
begin
  if new.number is distinct from old.number or new.organisation_id is distinct from old.organisation_id then
    raise exception 'a ticket''s number and organisation cannot change'
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists tickets_keep_number on public.tickets;
create trigger tickets_keep_number
  before update of number, organisation_id on public.tickets
  for each row execute function public.keep_ticket_number();

-- ---------- 2. avatars ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars are public" on storage.objects;
create policy "avatars are public"
  on storage.objects for select
  to public
  using (bucket_id = 'avatars');

drop policy if exists "users upload their own avatar" on storage.objects;
create policy "users upload their own avatar"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "users replace their own avatar" on storage.objects;
create policy "users replace their own avatar"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "users delete their own avatar" on storage.objects;
create policy "users delete their own avatar"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
