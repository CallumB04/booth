-- Notifications about the request -> ticket -> send flow, alongside the membership ones.
--
--   ticket-needs-review  a drafted ticket is waiting for a human
--   ticket-sent          a ticket of your request was sent to its destination
--   request-ready        every ticket of a request is reviewed and something is waiting to be sent
--
-- The type column is text + CHECK, so adding values means replacing the constraint.
-- notifications_type_check is the name Postgres gave the inline check in the baseline
-- (20261126000000), which is a hand-written reconstruction: before pushing to the live
-- project, confirm the constraint has the same name there (see the header of the baseline).
-- If it is named differently, "drop constraint if exists" does nothing and the old check stays.

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('welcome', 'org-invite', 'ticket-needs-review', 'ticket-sent', 'request-ready'));
