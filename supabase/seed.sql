-- supabase/seed.sql
-- Local development data only. Applied by `supabase db reset --local` / `supabase start`.
-- Every row uses a fixed UUID so the Go integration tests (backend/internal/api/*_test.go)
-- and the frontend walkthrough can reference them. Password for every user: password
--
-- UUID scheme (all end in a sequence number):
--   00000000-0000-4000-8000-0000000000NN  users / profiles
--   10000000-...                          organisations
--   20000000-...                          teams
--   30000000-...                          connections
--   40000000-...                          knowledge entries
--   50000000-...                          requests        (51000000-... request messages)
--   60000000-...                          tickets
--   70000000-...                          ticket events
--   80000000-...                          invites
--   90000000-...                          notifications
--
-- The first half of this file is a small fixed core (ids ending 01-16). The second half,
-- "EXPANDED DEMO DATA", adds the bulk on top of it.

-- ---------- users ----------
-- Inserts an auth.users row GoTrue can log in with, plus the matching email identity.
-- The token columns must be empty strings, not NULL, or GoTrue fails to scan the row on login.
-- The on_auth_user_created trigger creates the profile and the welcome notification.
create or replace function public.seed_user(p_id uuid, p_email text, p_password text)
returns void language plpgsql as $$
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
  ) values (
    '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
    '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), p_id, p_id::text, 'email',
    jsonb_build_object('sub', p_id::text, 'email', p_email, 'email_verified', true, 'phone_verified', false),
    now(), now(), now()
  );
end $$;

select public.seed_user('00000000-0000-4000-8000-000000000001', 'callum@booth.test', 'password');
select public.seed_user('00000000-0000-4000-8000-000000000002', 'maya@booth.test',   'password');
select public.seed_user('00000000-0000-4000-8000-000000000003', 'dev@booth.test',    'password');
select public.seed_user('00000000-0000-4000-8000-000000000004', 'priya@booth.test',  'password');
select public.seed_user('00000000-0000-4000-8000-000000000005', 'newbie@booth.test', 'password');

-- seed_user is used again for the expanded demo data further down, and dropped there.

-- Profiles were created by the trigger; fill in names. newbie keeps an empty first name
-- so signing in as them opens the profile-setup popup.
update public.user_profiles set first_name = 'Callum', last_name = 'Burgoyne',  country = 'gb' where id = '00000000-0000-4000-8000-000000000001';
update public.user_profiles set first_name = 'Maya',   last_name = 'Chen',      country = 'sg' where id = '00000000-0000-4000-8000-000000000002';
update public.user_profiles set first_name = 'Devon',  last_name = 'Okafor',    country = 'ng' where id = '00000000-0000-4000-8000-000000000003';
update public.user_profiles set first_name = 'Priya',  last_name = 'Natarajan', country = 'in' where id = '00000000-0000-4000-8000-000000000004';

-- ---------- organisations ----------
-- Triggers add the creator as owner and create the organisation_settings row.
insert into public.organisations (id, name, logo_url, created_by, created_at) values
  ('10000000-0000-4000-8000-000000000001', 'Acme Robotics',    null, '00000000-0000-4000-8000-000000000001', now() - interval '60 days'),
  ('10000000-0000-4000-8000-000000000002', 'Northwind Studio', null, '00000000-0000-4000-8000-000000000004', now() - interval '30 days');

insert into public.organisation_members (organisation_id, user_id, role, invited_by, created_at) values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'admin',  '00000000-0000-4000-8000-000000000001', now() - interval '55 days'),
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'member', '00000000-0000-4000-8000-000000000001', now() - interval '50 days'),
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'member', '00000000-0000-4000-8000-000000000002', now() - interval '2 days'),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'member', '00000000-0000-4000-8000-000000000004', now() - interval '20 days');

-- ---------- teams ----------
insert into public.teams (id, organisation_id, name, description, color, created_at) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Backend',  'APIs, billing, data pipelines and the robot fleet service', 'blue',   now() - interval '50 days'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Frontend', 'The customer portal and the operator dashboard',            'violet', now() - interval '49 days'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'Design',   null,                                                        'pink',   now() - interval '48 days'),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'Ops',      'Studio operations and client delivery',                     'teal',   now() - interval '20 days');

insert into public.team_members (team_id, user_id) values
  ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003'),
  ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002'),
  ('20000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000005'),
  ('20000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000004');

-- ---------- connections (one in every status) ----------
insert into public.connections (id, organisation_id, provider, role, status, config, error_message, connected_by, created_at) values
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'slack',  'chat',        'connected',    '{"workspace":"acme-robotics","channel":"#requests"}', null,            '00000000-0000-4000-8000-000000000001', now() - interval '40 days'),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'jira',   'destination', 'connected',    '{"site":"acme.atlassian.net","project_key":"ACME"}',  null,            '00000000-0000-4000-8000-000000000001', now() - interval '40 days'),
  ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'linear', 'destination', 'pending',      '{}',                                                  null,            '00000000-0000-4000-8000-000000000002', now() - interval '3 days'),
  ('30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'github', 'destination', 'error',        '{"repo":"acme-robotics/fleet"}',                      'token expired', '00000000-0000-4000-8000-000000000002', now() - interval '25 days'),
  ('30000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', 'notion', 'source',      'disconnected', '{"workspace":"Acme wiki"}',                           null,            '00000000-0000-4000-8000-000000000001', now() - interval '35 days'),
  ('30000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000002', 'teams',  'chat',        'pending',      '{}',                                                  null,            '00000000-0000-4000-8000-000000000004', now() - interval '10 days'),
  ('30000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002', 'linear', 'destination', 'connected',    '{"team_key":"NW"}',                                   null,            '00000000-0000-4000-8000-000000000004', now() - interval '18 days');

-- ---------- organisation settings (rows already exist via trigger) ----------
update public.organisation_settings set
  approval_threshold = 0.70,
  tone = 'concise',
  ticket_template = E'## problem\n\n## acceptance criteria\n\n## context\n\n## notes\n',
  default_destination_connection_id = '30000000-0000-4000-8000-000000000002'
where organisation_id = '10000000-0000-4000-8000-000000000001';

update public.organisation_settings set
  default_destination_connection_id = '30000000-0000-4000-8000-000000000007'
where organisation_id = '10000000-0000-4000-8000-000000000002';

-- ---------- knowledge (two of each kind for Acme, one of each for Northwind) ----------
insert into public.knowledge_entries (id, organisation_id, kind, title, body, metadata, created_by, created_at) values
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'term',   'RMA',        'Return merchandise authorisation. When support says "an RMA" they mean a robot coming back to the depot for repair, tracked in the fleet service.', '{"aliases":["return","depot return"]}', '00000000-0000-4000-8000-000000000001', now() - interval '30 days'),
  ('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'term',   'the portal', 'The customer-facing web app at portal.acme.test. Not the operator dashboard, which is internal.', '{"aliases":["customer portal","client site"]}', '00000000-0000-4000-8000-000000000002', now() - interval '29 days'),
  ('40000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'person', 'Devon Okafor', 'Owns billing, invoicing and the exports pipeline. First choice for anything involving payments or CSV exports.', '{"user_id":"00000000-0000-4000-8000-000000000003","team_id":"20000000-0000-4000-8000-000000000001","handles":{"slack":"@devon","github":"devon-ok"}}', '00000000-0000-4000-8000-000000000001', now() - interval '28 days'),
  ('40000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'person', 'Maya Chen', 'Leads the portal and dashboard UI. Anything visual, responsive or accessibility related.', '{"user_id":"00000000-0000-4000-8000-000000000002","team_id":"20000000-0000-4000-8000-000000000002","handles":{"slack":"@maya"}}', '00000000-0000-4000-8000-000000000001', now() - interval '28 days'),
  ('40000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', 'rule',   'anything touching billing goes to Backend', 'Invoices, payments, refunds and pricing changes are always routed to the Backend team, even when the request starts in the portal.', '{"team_id":"20000000-0000-4000-8000-000000000001"}', '00000000-0000-4000-8000-000000000002', now() - interval '20 days'),
  ('40000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', 'rule',   'safety reports are always high priority', 'If a request mentions a robot behaving unsafely around people, mark it as a high priority bug regardless of how it is phrased.', '{"type":"bug","priority":"high"}', '00000000-0000-4000-8000-000000000001', now() - interval '18 days'),
  ('40000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000001', 'source', 'Granola call notes', 'Weekly customer call notes. Useful context for requests that reference "what we promised on the call".', '{"provider":"granola"}', '00000000-0000-4000-8000-000000000001', now() - interval '15 days'),
  ('40000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000001', 'source', 'engineering handbook', 'How Acme engineering writes tickets, names branches and defines done.', '{"url":"https://wiki.acme.test/engineering/handbook"}', '00000000-0000-4000-8000-000000000002', now() - interval '14 days'),
  ('40000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000002', 'term',   'retainer',   'A client paying monthly for a fixed number of studio days.', '{"aliases":["monthly"]}', '00000000-0000-4000-8000-000000000004', now() - interval '12 days'),
  ('40000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000002', 'person', 'Priya Natarajan', 'Runs studio operations. Default owner for anything without a clear home.', '{"user_id":"00000000-0000-4000-8000-000000000004","team_id":"20000000-0000-4000-8000-000000000004"}', '00000000-0000-4000-8000-000000000004', now() - interval '12 days'),
  ('40000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000002', 'rule',   'client-facing copy needs a review', 'Any ticket that changes words a client will read gets a second pair of eyes before it ships.', '{}', '00000000-0000-4000-8000-000000000004', now() - interval '11 days'),
  ('40000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000002', 'source', 'studio playbook', 'How Northwind scopes and prices work.', '{"url":"https://northwind.test/playbook"}', '00000000-0000-4000-8000-000000000004', now() - interval '10 days');

-- ---------- requests (every status) ----------
insert into public.requests (id, organisation_id, requester_id, source, mode, raw_input, title, status, created_at) values
  -- R1: just submitted, nothing drafted yet
  ('50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'web',   'quick',      'customers keep asking if they can pause a robot from their phone instead of calling us. can we add that?', null, 'drafting', now() - interval '20 minutes'),
  -- R2: coaching conversation, two tickets waiting on a human
  ('50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'web',   'chat',       'the dashboard is broken on mobile and the export is slow with big datasets', 'dashboard on mobile and slow exports', 'needs_review', now() - interval '3 hours'),
  -- R3: meeting transcript, one ticket approved and one still a draft (so it still needs review)
  ('50000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'web',   'transcript', E'maya: ok so from the depot visit, two things.\ndevon: go on.\nmaya: the rma form still asks for the old serial format, people type the new one and it rejects it.\ndevon: right, that validation is ancient.\nmaya: and nobody could tell me who owns the label printer integration. do we even know?\ndevon: not off the top of my head.', 'depot visit follow-ups', 'needs_review', now() - interval '1 day'),
  -- R4: came in from slack, everything sent
  ('50000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'slack', 'quick',      'invoices for march went out with the wrong vat number and the pdf footer still says 2025', 'march invoices: vat number and footer', 'sent', now() - interval '6 days'),
  -- R5: discarded
  ('50000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'web',   'quick',      'test test please ignore', null, 'discarded', now() - interval '2 days'),
  -- R6: from the cli, its only ticket was rejected (nothing usable, so it is back to drafting)
  ('50000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'cli',   'quick',      'add dark mode to the operator dashboard', 'dark mode for the operator dashboard', 'drafting', now() - interval '4 days'),
  -- R7: Northwind, so switching organisation shows different data
  ('50000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000004', 'teams', 'quick',      'the client wants the proposal template to include the new day rates before friday', 'new day rates in the proposal template', 'needs_review', now() - interval '5 hours');

insert into public.request_messages (id, request_id, role, content, created_at) values
  ('51000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002', 'user',  'the dashboard is broken on mobile and the export is slow with big datasets', now() - interval '3 hours'),
  ('51000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000002', 'booth', 'two things there. for the dashboard: which screen breaks, and on what phone? for the export: roughly how many rows before it gets slow?', now() - interval '2 hours 58 minutes'),
  ('51000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000002', 'user',  'the fleet overview, the table runs off the side on my iphone. exports over about 50k rows take minutes and sometimes time out', now() - interval '2 hours 50 minutes');

-- ---------- tickets (every status) ----------
insert into public.tickets (
  id, organisation_id, request_id, title, type, priority, problem, acceptance_criteria, context, notes,
  assignee_id, team_id, destination_connection_id, confidence, rationale, status,
  approved_by, sent_by, sent_at, created_at
) values
  -- T1 (R2): needs review, low confidence, unassigned
  ('60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002',
   'fix fleet overview table overflow on mobile', 'bug', 'high',
   'On narrow screens the fleet overview table extends past the viewport, so columns on the right cannot be reached.',
   array['the fleet overview is usable at 375px wide with no horizontal page scroll', 'every column is reachable, by stacking or by scrolling inside the table', 'checked on ios safari and android chrome'],
   'Reported on an iPhone. The fleet overview is part of the operator dashboard.', '',
   null, '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 0.55,
   'The request says "dashboard" without saying which one. I assumed the operator dashboard because the fleet overview lives there, and routed it to Frontend, but nobody is named as the owner of that screen.',
   'needs_review', null, null, null, now() - interval '2 hours 45 minutes'),
  -- T2 (R2): needs review, assigned to dev / Backend
  ('60000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002',
   'make large exports reliable above 50k rows', 'feature', 'medium',
   'Exports above roughly 50,000 rows take minutes and sometimes time out, so people cannot get their data out.',
   array['an export of 250k rows completes without a timeout', 'the person exporting sees progress or is told the file will be emailed', 'exports under 50k rows are no slower than today'],
   'Devon owns the exports pipeline.', 'Could be a background job with a download link rather than a faster synchronous export.',
   '00000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', 0.68,
   'Exports belong to Devon and the Backend team. I am unsure whether this is a bug or a feature: the export works, it is just too slow at a size nobody planned for.',
   'needs_review', null, null, null, now() - interval '2 hours 45 minutes'),
  -- T3 (R3): approved, ready to send
  ('60000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000003',
   'accept the new serial format in the RMA form', 'task', 'medium',
   'The RMA form validates serial numbers against the old format and rejects the current one.',
   array['serials in the new format are accepted', 'serials in the old format are still accepted', 'the error message shows an example of a valid serial'],
   'Raised during the depot visit. RMA means a robot coming back to the depot for repair.', '',
   '00000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', 0.86,
   'Clear problem with a clear owner: the validation lives in the fleet service, which Backend owns.',
   'approved', '00000000-0000-4000-8000-000000000002', null, null, now() - interval '23 hours'),
  -- T4 (R3): draft
  ('60000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000003',
   'who owns the label printer integration?', 'question', 'low',
   'Nobody at the depot visit could say who owns the label printer integration.',
   array['an owner is named and recorded in the knowledge base'],
   '', '',
   null, null, null, 0.74,
   'This is a question, not work to do. It has no destination because it may be answered without a ticket.',
   'draft', null, null, null, now() - interval '23 hours'),
  -- T5 (R4): sent
  ('60000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000004',
   'correct the vat number on march invoices', 'bug', 'high',
   'Invoices issued for March carry the wrong VAT number.',
   array['invoices generated from now on show the correct vat number', 'the affected march invoices are reissued', 'finance confirms the number against the registration certificate'],
   'Billing is routed to Backend by rule.', '',
   '00000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', 0.91,
   'Billing issues go to Backend. A wrong tax number on issued invoices is a high priority bug.',
   'sent', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', now() - interval '5 days 20 hours', now() - interval '6 days'),
  -- T6 (R4): sent
  ('60000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000004',
   'update the invoice pdf footer year', 'task', 'low',
   'The invoice PDF footer still shows 2025.',
   array['the footer shows the current year', 'the year is derived from the invoice date, not hard-coded'],
   '', '',
   '00000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', 0.88,
   'Small, self-contained change in the invoice template, owned by Backend.',
   'sent', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', now() - interval '5 days 20 hours', now() - interval '6 days'),
  -- T7 (R6): rejected
  ('60000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000006',
   'add a dark theme to the operator dashboard', 'feature', 'low',
   'Operators working night shifts want a dark theme.',
   array['a theme toggle exists in the dashboard settings', 'the choice persists between sessions'],
   '', '',
   '00000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 0.80,
   'A UI feature for the dashboard, so Frontend and Maya.',
   'rejected', null, null, null, now() - interval '4 days'),
  -- T8 (R7, Northwind): needs review
  ('60000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000007',
   'add the new day rates to the proposal template', 'task', 'high',
   'The proposal template shows last year''s day rates. A client needs a proposal with the new rates by Friday.',
   array['the template shows the new day rates', 'priya has checked the figures'],
   '', '',
   null, '20000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000007', 0.40,
   'I do not know what the new day rates are or where they are recorded, so this needs a person.',
   'needs_review', null, null, null, now() - interval '5 hours');

-- ---------- ticket events (actor null = booth) ----------
insert into public.ticket_events (id, ticket_id, actor_id, kind, payload, created_at) values
  ('70000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', null, 'created', '{}', now() - interval '2 hours 45 minutes'),
  ('70000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000002', null, 'created', '{}', now() - interval '2 hours 45 minutes'),
  ('70000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000003', null, 'created', '{}', now() - interval '23 hours'),
  ('70000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'approved', '{}', now() - interval '20 hours'),
  ('70000000-0000-4000-8000-000000000005', '60000000-0000-4000-8000-000000000004', null, 'created', '{}', now() - interval '23 hours'),
  ('70000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000005', null, 'created', '{}', now() - interval '6 days'),
  ('70000000-0000-4000-8000-000000000007', '60000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000001', 'edited', '{"fields":["priority"]}', now() - interval '5 days 23 hours'),
  ('70000000-0000-4000-8000-000000000008', '60000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000001', 'approved', '{}', now() - interval '5 days 22 hours'),
  ('70000000-0000-4000-8000-000000000009', '60000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000001', 'sent', '{"destination":"jira"}', now() - interval '5 days 20 hours'),
  ('70000000-0000-4000-8000-000000000010', '60000000-0000-4000-8000-000000000006', null, 'created', '{}', now() - interval '6 days'),
  ('70000000-0000-4000-8000-000000000011', '60000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000002', 'reassigned', '{"fields":["assignee_id"]}', now() - interval '5 days 23 hours'),
  ('70000000-0000-4000-8000-000000000012', '60000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000002', 'approved', '{}', now() - interval '5 days 22 hours'),
  ('70000000-0000-4000-8000-000000000013', '60000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000001', 'sent', '{"destination":"jira"}', now() - interval '5 days 20 hours'),
  ('70000000-0000-4000-8000-000000000014', '60000000-0000-4000-8000-000000000007', null, 'created', '{}', now() - interval '4 days'),
  ('70000000-0000-4000-8000-000000000015', '60000000-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000002', 'rejected', '{"reason":"duplicate of ACME-12"}', now() - interval '3 days 20 hours'),
  ('70000000-0000-4000-8000-000000000016', '60000000-0000-4000-8000-000000000008', null, 'created', '{}', now() - interval '5 hours');

-- updated_at for requests and tickets is set once for everything, near the end of this file.

-- ---------- invites ----------
-- Fixed tokens so invite links can be exercised locally: /invite/<token>
insert into public.organisation_invites (id, organisation_id, email, role, token, invited_by, accepted_at, expires_at, created_at) values
  -- pending
  ('80000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'sam@booth.test',    'admin',  'seedtokenpending000000000000000000000000000000001', '00000000-0000-4000-8000-000000000001', null, now() + interval '6 days', now() - interval '1 day'),
  -- expired
  ('80000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'jo@booth.test',     'member', 'seedtokenexpired000000000000000000000000000000002', '00000000-0000-4000-8000-000000000002', null, now() - interval '1 day', now() - interval '8 days'),
  -- accepted (callum joining Northwind)
  ('80000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'callum@booth.test', 'member', 'seedtokenaccepted00000000000000000000000000000003', '00000000-0000-4000-8000-000000000004', now() - interval '20 days', now() - interval '14 days', now() - interval '21 days'),
  -- pending invite addressed to an existing user, to walk the accept flow as priya
  ('80000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'priya@booth.test',  'member', 'seedtokenpriya0000000000000000000000000000000004', '00000000-0000-4000-8000-000000000001', null, now() + interval '6 days', now() - interval '2 hours');

-- ---------- notifications ----------
-- Every user already has an unread welcome notification from the on_auth_user_created trigger.
insert into public.notifications (id, user_id, type, description, read, archived, created_at) values
  ('90000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'org-invite', 'Priya Natarajan added you to Northwind Studio', false, false, now() - interval '20 days'),
  ('90000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', 'org-invite', 'Callum Burgoyne added you to Acme Robotics',    true,  true,  now() - interval '55 days'),
  ('90000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000004', 'org-invite', 'Callum Burgoyne invited you to Acme Robotics',   false, false, now() - interval '2 hours');

-- =====================================================================================
-- EXPANDED DEMO DATA
-- Everything above is the small fixed core the Go tests and docs point at by UUID.
-- Everything below makes the app look like two teams have used it for a couple of months.
-- The text is hand-written in public.seed_* staging tables (dropped at the end); ids,
-- timestamps and event trails are derived from it deterministically (md5 of the row
-- index, never random()), so every reset produces the same data relative to now().
--
-- Extra ids continue the scheme above:
--   users 06-18, teams 05-09, connections 08-11,
--   knowledge / requests / messages / tickets / events / invites / notifications from ...0101 up
--   (Acme requests 101-164, Northwind requests 201-216).
-- =====================================================================================

-- ---------- more users ----------
select public.seed_user('00000000-0000-4000-8000-000000000006', 'tomas@booth.test',  'password');
select public.seed_user('00000000-0000-4000-8000-000000000007', 'aiko@booth.test',   'password');
select public.seed_user('00000000-0000-4000-8000-000000000008', 'lena@booth.test',   'password');
select public.seed_user('00000000-0000-4000-8000-000000000009', 'kwame@booth.test',  'password');
select public.seed_user('00000000-0000-4000-8000-000000000010', 'sofia@booth.test',  'password');
select public.seed_user('00000000-0000-4000-8000-000000000011', 'liam@booth.test',   'password');
select public.seed_user('00000000-0000-4000-8000-000000000012', 'nadia@booth.test',  'password');
select public.seed_user('00000000-0000-4000-8000-000000000013', 'oliver@booth.test', 'password');
select public.seed_user('00000000-0000-4000-8000-000000000014', 'zanele@booth.test', 'password');
select public.seed_user('00000000-0000-4000-8000-000000000015', 'hugo@booth.test',   'password');
select public.seed_user('00000000-0000-4000-8000-000000000016', 'ingrid@booth.test', 'password');
select public.seed_user('00000000-0000-4000-8000-000000000017', 'mateo@booth.test',  'password');
select public.seed_user('00000000-0000-4000-8000-000000000018', 'hannah@booth.test', 'password');

drop function public.seed_user(uuid, text, text);

-- Short keys for people, teams and destinations, so the staging tables below stay readable.
create table public.seed_key (k text primary key, id uuid not null);
insert into public.seed_key (k, id) values
  ('callum', '00000000-0000-4000-8000-000000000001'), ('maya',   '00000000-0000-4000-8000-000000000002'),
  ('dev',    '00000000-0000-4000-8000-000000000003'), ('priya',  '00000000-0000-4000-8000-000000000004'),
  ('newbie', '00000000-0000-4000-8000-000000000005'), ('tomas',  '00000000-0000-4000-8000-000000000006'),
  ('aiko',   '00000000-0000-4000-8000-000000000007'), ('lena',   '00000000-0000-4000-8000-000000000008'),
  ('kwame',  '00000000-0000-4000-8000-000000000009'), ('sofia',  '00000000-0000-4000-8000-000000000010'),
  ('liam',   '00000000-0000-4000-8000-000000000011'), ('nadia',  '00000000-0000-4000-8000-000000000012'),
  ('oliver', '00000000-0000-4000-8000-000000000013'), ('zanele', '00000000-0000-4000-8000-000000000014'),
  ('hugo',   '00000000-0000-4000-8000-000000000015'), ('ingrid', '00000000-0000-4000-8000-000000000016'),
  ('mateo',  '00000000-0000-4000-8000-000000000017'), ('hannah', '00000000-0000-4000-8000-000000000018'),
  -- organisations
  ('acme', '10000000-0000-4000-8000-000000000001'), ('nw', '10000000-0000-4000-8000-000000000002'),
  -- teams: Acme backend / frontend / design / platform / data / support, Northwind ops / web / design
  ('be', '20000000-0000-4000-8000-000000000001'), ('fe', '20000000-0000-4000-8000-000000000002'),
  ('de', '20000000-0000-4000-8000-000000000003'), ('pl', '20000000-0000-4000-8000-000000000005'),
  ('da', '20000000-0000-4000-8000-000000000006'), ('su', '20000000-0000-4000-8000-000000000007'),
  ('nwops', '20000000-0000-4000-8000-000000000004'), ('nwweb', '20000000-0000-4000-8000-000000000008'),
  ('nwde',  '20000000-0000-4000-8000-000000000009'),
  -- destinations: Acme jira / github, Northwind linear
  ('jira', '30000000-0000-4000-8000-000000000002'), ('gh', '30000000-0000-4000-8000-000000000004'),
  ('nwlin', '30000000-0000-4000-8000-000000000007');

create function public.seed_id(p_key text) returns uuid language sql stable as
  $$ select id from public.seed_key where k = p_key $$;
-- A stable pseudo-random non-negative integer from any text.
create function public.seed_h(p text) returns int language sql immutable as
  $$ select ('x' || substr(md5(p), 1, 7))::bit(28)::int $$;
-- 'PREFIX-0000-4000-8000-' + zero padded sequence number.
create function public.seed_uuid(p_prefix text, p_n bigint) returns uuid language sql immutable as
  $$ select (p_prefix || '-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;

-- Nobody has uploaded a picture, so everyone shows initials. Pictures live in the
-- avatars storage bucket and are only ever set through the app.
update public.user_profiles p set first_name = v.first_name, last_name = v.last_name, country = v.country, avatar_url = null
from (values
  ('tomas',  'Tomás',  'Herrera',  'mx'),
  ('aiko',   'Aiko',   'Tanaka',   'jp'),
  ('lena',   'Lena',   'Fischer',  'de'),
  ('kwame',  'Kwame',  'Mensah',   'gh'),
  ('sofia',  'Sofia',  'Rossi',    'it'),
  ('liam',   'Liam',   'O''Connor','ie'),
  ('nadia',  'Nadia',  'Haddad',   'lb'),
  ('oliver', 'Oliver', 'Bennett',  'au'),
  ('zanele', 'Zanele', 'Dlamini',  'za'),
  ('hugo',   'Hugo',   'Lefèvre',  'fr'),
  ('ingrid', 'Ingrid', 'Solberg',  'no'),
  ('mateo',  'Mateo',  'Silva',    'br'),
  ('hannah', 'Hannah', 'Kim',      'kr')
) as v(k, first_name, last_name, country)
where p.id = public.seed_id(v.k);

-- Who does what (none of this is stored as a job title; it shows in what they ask for):
--   Acme: Tomás leads Platform, Lena heads Support (both admins). Aiko frontend, Liam platform,
--   Kwame and Zanele data, Oliver support. Sofia is sales, Nadia finance, Hugo marketing.
--   Northwind: Ingrid leads Web (admin), Mateo is a developer, Hannah is an account manager.
insert into public.organisation_members (organisation_id, user_id, role, invited_by, created_at)
select public.seed_id(v.org), public.seed_id(v.k), v.role, public.seed_id(v.inviter), now() - v.age
from (values
  ('acme', 'lena',   'admin',  'callum', interval '58 days'),
  ('acme', 'sofia',  'member', 'callum', interval '58 days'),
  ('acme', 'tomas',  'admin',  'callum', interval '56 days'),
  ('acme', 'nadia',  'member', 'maya',   interval '51 days'),
  ('acme', 'kwame',  'member', 'tomas',  interval '55 days'),
  ('acme', 'oliver', 'member', 'lena',   interval '48 days'),
  ('acme', 'liam',   'member', 'tomas',  interval '46 days'),
  ('acme', 'hugo',   'member', 'maya',   interval '45 days'),
  ('acme', 'aiko',   'member', 'maya',   interval '21 days'),
  ('acme', 'zanele', 'member', 'tomas',  interval '16 days'),
  ('nw',   'ingrid', 'admin',  'priya',  interval '28 days'),
  ('nw',   'mateo',  'member', 'ingrid', interval '27 days 20 hours'),
  ('nw',   'hannah', 'member', 'priya',  interval '24 days')
) as v(org, k, role, inviter, age);

-- ---------- more teams ----------
insert into public.teams (id, organisation_id, name, description, color, created_at) values
  ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', 'Platform', 'Sign-in and SSO, the public API, webhooks, infrastructure and on-call',     'cyan',   now() - interval '55 days 22 hours'),
  ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', 'Data',     'Telemetry pipeline, the warehouse, KPI reports and anything with a number on it', 'green',  now() - interval '54 days 20 hours'),
  ('20000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000001', 'Support',  'Helpdesk tooling, macros, the help centre and customer comms',                'orange', now() - interval '57 days 12 hours'),
  ('20000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000002', 'Web',      'Client builds, hosting and the studio site',                                  'sky',    now() - interval '27 days 18 hours'),
  ('20000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000002', 'Design',   'Brand, proposals and anything a client will look at',                         'amber',  now() - interval '24 days');

insert into public.team_members (team_id, user_id, created_at)
select public.seed_id(v.team), public.seed_id(v.k), now() - v.age
from (values
  ('fe', 'aiko',   interval '21 days'),
  ('de', 'hugo',   interval '44 days'),
  ('pl', 'tomas',  interval '55 days 22 hours'), ('pl', 'liam',   interval '46 days'),
  ('da', 'kwame',  interval '54 days 20 hours'), ('da', 'zanele', interval '16 days'),
  ('su', 'lena',   interval '57 days 12 hours'), ('su', 'oliver', interval '48 days'),
  ('nwops', 'hannah', interval '24 days'),
  ('nwweb', 'ingrid', interval '27 days 18 hours'), ('nwweb', 'mateo', interval '27 days 18 hours'), ('nwweb', 'callum', interval '18 days'),
  ('nwde',  'hannah', interval '24 days'), ('nwde',  'priya', interval '24 days')
) as v(team, k, age);

-- ---------- more connections (Northwind only; Acme keeps its five, one per status) ----------
insert into public.connections (id, organisation_id, provider, role, status, config, error_message, connected_by, created_at) values
  ('30000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000002', 'slack',   'chat',        'connected',    '{"workspace":"northwind-studio","channel":"#studio-requests"}', null, '00000000-0000-4000-8000-000000000004', now() - interval '27 days'),
  ('30000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000002', 'notion',  'source',      'connected',    '{"workspace":"Northwind wiki"}',                               null, '00000000-0000-4000-8000-000000000016', now() - interval '22 days'),
  ('30000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000002', 'granola', 'source',      'connected',    '{}',                                                           null, '00000000-0000-4000-8000-000000000018', now() - interval '17 days'),
  ('30000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000002', 'github',  'destination', 'disconnected', '{"repo":"northwind-studio/client-sites"}',                     null, '00000000-0000-4000-8000-000000000016', now() - interval '26 days');

-- ---------- more knowledge ----------
-- who / team are keys from seed_key; they are merged into metadata as user_id / team_id.
create table public.seed_knowledge (
  ord int generated always as identity primary key,
  org text, kind text, title text, body text, meta jsonb, who text, team text, added_by text, age interval
);
insert into public.seed_knowledge (org, kind, title, body, meta, who, team, added_by, age) values
  -- Acme: terms
  ('acme', 'term', 'unit', 'One physical robot. Every unit has a serial like AR-2291. Customers say "robot", "bot" or "machine"; support and the fleet service say "unit".', '{"aliases":["robot","bot","machine","AMR"]}', null, null, 'lena', '44 days'),
  ('acme', 'term', 'fleet service', 'The backend service that knows where every unit is, what state it is in and what firmware it runs. Most "the robot shows the wrong thing" requests end up here.', '{"aliases":["fleet api","fleet backend"]}', null, null, 'callum', '43 days'),
  ('acme', 'term', 'operator dashboard', 'The internal tool our own operators and support agents use to watch and control units. Customers never see it. Often just called "the dashboard".', '{"aliases":["ops dashboard","the dashboard","internal dashboard"]}', null, null, 'maya', '43 days'),
  ('acme', 'term', 'depot', 'Our repair and refurbishment site in Rotterdam. Units go there on an RMA and come back with a new service record.', '{"aliases":["the workshop","Rotterdam"]}', null, null, 'lena', '40 days'),
  ('acme', 'term', 'site', 'A customer location where units run: a warehouse, a hospital wing, a factory hall. One customer can have many sites, and each site has its own map.', '{"aliases":["location","facility","building"]}', null, null, 'tomas', '38 days'),
  ('acme', 'term', 'the warehouse', 'Ambiguous on purpose, so ask. Data people mean the analytics warehouse (BigQuery). Sales and support nearly always mean a customer''s physical warehouse.', '{"aliases":["data warehouse","DWH","BigQuery"]}', null, null, 'kwame', '34 days'),
  ('acme', 'term', 'SLA credit', 'Money we owe a customer when monthly uptime drops below the contracted level. Applied as a credit note on the next invoice, never as a cash refund.', '{"aliases":["service credit","uptime credit"]}', null, null, 'nadia', '31 days'),
  ('acme', 'term', 'firmware channel', 'Which stream of firmware a unit follows: stable, beta or pinned. Firmware itself is built by the hardware group, who are not on booth.', '{"aliases":["release channel","stable","beta"]}', null, null, 'tomas', '27 days'),
  ('acme', 'term', 'P1', 'Units stopped or unsafe at a customer site, or customers unable to sign in at all. Somebody is paged. Everything else is not a P1, however it is worded.', '{"aliases":["sev1","critical","fire"]}', null, null, 'lena', '22 days'),
  ('acme', 'term', 'pilot', 'A paid 60-day trial with up to five units. Pilot accounts have an expiry date and a reduced feature set in the portal.', '{"aliases":["trial","POC","proof of concept"]}', null, null, 'sofia', '12 days'),
  -- Acme: people
  ('acme', 'person', 'Tomás Herrera', 'Leads Platform. Sign-in, SSO, permissions, the public API and anything that pages someone at night. Decides what counts as an incident.', '{"handles":{"slack":"@tomas","github":"therrera"}}', 'tomas', 'pl', 'callum', '42 days'),
  ('acme', 'person', 'Liam O''Connor', 'Platform engineer. Webhooks, API keys, rate limits and the deploy pipeline. Good first owner for integration requests from customers'' IT teams.', '{"handles":{"slack":"@liam","github":"liamoc"}}', 'liam', 'pl', 'tomas', '41 days'),
  ('acme', 'person', 'Aiko Tanaka', 'Frontend engineer on the portal. Tables, filters, forms and keyboard accessibility. New, so keep first tickets well scoped.', '{"handles":{"slack":"@aiko","github":"aiko-t"}}', 'aiko', 'fe', 'maya', '20 days'),
  ('acme', 'person', 'Lena Fischer', 'Head of Support. Owns the helpdesk, macros and the help centre, and approves anything that changes what customers are told.', '{"handles":{"slack":"@lena"}}', 'lena', 'su', 'callum', '42 days'),
  ('acme', 'person', 'Oliver Bennett', 'Support engineer. Builds the helpdesk integrations and macros, and is the bridge between agents and engineering.', '{"handles":{"slack":"@oliver","github":"obennett"}}', 'oliver', 'su', 'lena', '40 days'),
  ('acme', 'person', 'Kwame Mensah', 'Data engineer. Owns the telemetry pipeline and the nightly jobs. If a number is missing or late, start here.', '{"handles":{"slack":"@kwame","github":"kmensah"}}', 'kwame', 'da', 'tomas', '39 days'),
  ('acme', 'person', 'Zanele Dlamini', 'Analytics engineer. KPI definitions, the reporting models and the dashboards finance and sales read.', '{"handles":{"slack":"@zanele","github":"zaneled"}}', 'zanele', 'da', 'kwame', '14 days'),
  ('acme', 'person', 'Sofia Rossi', 'Account executive for logistics customers. Not an engineer: she is the person to ask what a customer was actually promised.', '{"handles":{"slack":"@sofia"}}', 'sofia', null, 'callum', '36 days'),
  ('acme', 'person', 'Nadia Haddad', 'Finance lead. Not an engineer. Signs off anything that changes an invoice, a tax rate or a number in the revenue export.', '{"handles":{"slack":"@nadia"}}', 'nadia', null, 'maya', '36 days'),
  ('acme', 'person', 'Hugo Lefèvre', 'Marketing. Owns the public website, the newsletter and brand assets, and sits with Design for anything visual.', '{"handles":{"slack":"@hugo"}}', 'hugo', 'de', 'maya', '33 days'),
  -- Acme: rules
  ('acme', 'rule', 'sign-in, SSO and permissions go to Platform', 'Password resets, SSO, roles, API keys and audit logs are Platform work even when the complaint is about a screen in the portal.', '{}', null, 'pl', 'tomas', '41 days'),
  ('acme', 'rule', 'numbers and reports go to Data', 'If the request is about a figure being wrong, missing or late in a report, dashboard tile or scheduled email, route it to Data. Exports of invoices stay with Backend.', '{}', null, 'da', 'kwame', '37 days'),
  ('acme', 'rule', 'portal screens go to Frontend', 'Layout, tables, forms and anything a customer clicks in the portal goes to Frontend unless another rule claims it first.', '{}', null, 'fe', 'maya', '37 days'),
  ('acme', 'rule', 'helpdesk changes go to Support', 'Macros, triggers, the support widget and help centre articles are owned by the Support team, not by product engineering.', '{}', null, 'su', 'lena', '35 days'),
  ('acme', 'rule', 'a named customer with a date is high priority', 'When the request names a customer and a deadline that is less than two weeks away, set priority to high and put both in the context.', '{"priority":"high"}', null, null, 'callum', '32 days'),
  ('acme', 'rule', '"nice to have" means low', 'If the requester says nice to have, someday, when you get a chance or similar, set priority to low and say so in the rationale.', '{"priority":"low"}', null, null, 'maya', '30 days'),
  ('acme', 'rule', 'questions do not get a destination', 'Something that only needs an answer is a question ticket with no destination. It is closed by answering it, not by sending it to Jira.', '{"type":"question"}', null, null, 'callum', '26 days'),
  ('acme', 'rule', 'firmware asks become a question first', 'The hardware group is not on booth. Anything about firmware behaviour becomes a question for Tomás to take to them, never a feature ticket.', '{"type":"question"}', null, 'pl', 'tomas', '24 days'),
  ('acme', 'rule', 'one ticket per outcome', 'Split a request when the parts could ship separately or have different owners. Do not split one change into frontend and backend halves.', '{}', null, null, 'maya', '19 days'),
  ('acme', 'rule', 'new customer-facing words get a Design look', 'Any ticket that adds or changes text customers read in the portal or in emails mentions Design in the notes so copy gets reviewed.', '{}', null, 'de', 'hugo', '9 days'),
  -- Acme: sources
  ('acme', 'source', 'SLA policy', 'Uptime commitments per plan, how uptime is calculated and how credits are worked out.', '{"url":"https://wiki.acme.test/legal/sla-policy"}', null, null, 'nadia', '33 days'),
  ('acme', 'source', 'fleet service API reference', 'Every endpoint the portal, the dashboard and customer integrations call. Use it to name the right endpoint in a ticket.', '{"url":"https://docs.acme.test/api/fleet"}', null, null, 'liam', '32 days'),
  ('acme', 'source', 'support macro library', 'The canned replies agents use. Shows what customers are currently being told about a problem.', '{"url":"https://acme.zendesk.test/admin/macros"}', null, null, 'oliver', '31 days'),
  ('acme', 'source', '#support-escalations', 'Where agents raise things they cannot solve. Good for checking whether a request is a one-off or the fifth this week.', '{"provider":"slack"}', null, null, 'lena', '29 days'),
  ('acme', 'source', 'on-call runbook', 'What to do when units stop, who gets paged and what counts as a P1.', '{"url":"https://wiki.acme.test/platform/on-call-runbook"}', null, null, 'tomas', '28 days'),
  ('acme', 'source', 'data dictionary', 'Definitions of every metric in the KPI reports: active unit, uptime, mission, intervention.', '{"url":"https://wiki.acme.test/data/dictionary"}', null, null, 'kwame', '25 days'),
  ('acme', 'source', 'price list and discount policy', 'Current plan prices, pilot terms and who may approve which discount.', '{"url":"https://wiki.acme.test/sales/price-list"}', null, null, 'sofia', '23 days'),
  ('acme', 'source', 'brand guidelines', 'Logo usage, colours, tone of voice and the approved product names.', '{"url":"https://brand.acme.test/guidelines"}', null, null, 'hugo', '21 days'),
  ('acme', 'source', 'customer onboarding checklist', 'The steps between a signed contract and the first unit running on site.', '{"provider":"notion"}', null, null, 'sofia', '17 days'),
  ('acme', 'source', 'portal release notes', 'What shipped in the portal and when. Check here before filing something that may already exist.', '{"url":"https://portal.acme.test/changelog"}', null, null, 'maya', '11 days'),
  -- Northwind
  ('nw', 'term', 'studio day', 'One person for one working day. Retainers and estimates are counted in studio days, not hours.', '{"aliases":["day","dev day"]}', null, null, 'priya', '11 days'),
  ('nw', 'term', 'handover', 'The point a finished site becomes the client''s: logins, documentation and a recorded walkthrough are delivered together.', '{"aliases":["hand-off","go-live pack"]}', null, null, 'ingrid', '10 days'),
  ('nw', 'term', 'preview link', 'A password-protected staging URL a client uses to review work before it goes live.', '{"aliases":["staging link","review link"]}', null, null, 'mateo', '9 days'),
  ('nw', 'person', 'Ingrid Solberg', 'Leads Web. Hosting, performance, CMS upgrades and anything that touches a live client site.', '{"handles":{"slack":"@ingrid","github":"isolberg"}}', 'ingrid', 'nwweb', 'priya', '10 days'),
  ('nw', 'person', 'Mateo Silva', 'Developer on client builds. Templates, forms and deploys.', '{"handles":{"slack":"@mateo","github":"mateosilva"}}', 'mateo', 'nwweb', 'ingrid', '9 days'),
  ('nw', 'person', 'Hannah Kim', 'Account manager. Speaks for the client: she knows what was agreed, what is in scope and what is billable.', '{"handles":{"slack":"@hannah"}}', 'hannah', 'nwde', 'priya', '9 days'),
  ('nw', 'rule', 'live client sites go to Web', 'Anything that changes or breaks a site that is already live goes to the Web team, and is high priority if visitors can see it.', '{"priority":"high"}', null, 'nwweb', 'ingrid', '9 days'),
  ('nw', 'rule', 'out-of-scope asks become a question first', 'If the client is asking for something that is not in the statement of work, raise a question for the account manager before any build ticket.', '{"type":"question"}', null, 'nwops', 'priya', '8 days'),
  ('nw', 'rule', 'proposals and templates go to Design', 'Proposal decks, document templates and case studies are Design work, with Priya checking any figures.', '{}', null, 'nwde', 'priya', '7 days'),
  ('nw', 'source', 'client kickoff notes', 'Recorded kickoff and review calls with clients.', '{"provider":"granola"}', null, null, 'hannah', '8 days'),
  ('nw', 'source', 'statements of work', 'What each client has signed up for, with dates and day counts.', '{"provider":"notion"}', null, null, 'priya', '7 days'),
  ('nw', 'source', 'hosting runbook', 'Where each client site lives, how deploys work and who to call at the host.', '{"url":"https://northwind.test/wiki/hosting-runbook"}', null, null, 'ingrid', '6 days');

insert into public.knowledge_entries (id, organisation_id, kind, title, body, metadata, created_by, created_at, updated_at)
select public.seed_uuid('40000000', 100 + k.ord), public.seed_id(k.org), k.kind, k.title, k.body,
       jsonb_strip_nulls(jsonb_build_object('user_id', public.seed_id(k.who), 'team_id', public.seed_id(k.team))) || k.meta,
       public.seed_id(k.added_by), now() - k.age,
       -- about one in four was touched up a few days after it was written
       now() - case when public.seed_h('k' || k.ord) % 4 = 0 then k.age * 0.6 else k.age end
from public.seed_knowledge k;

-- ---------- more requests ----------
-- n becomes the request id (50000000-...-000000000NNN). age is how long ago it was submitted.
create table public.seed_request (
  n int primary key, org text, who text, src text, mode text, status text, age interval, title text, raw text
);
insert into public.seed_request (n, org, who, src, mode, status, age, title, raw) values
  (101, 'acme', 'sofia', 'slack', 'quick', 'sent', '49 days 20 hours', 'monthly uptime report for Halden Logistics',
   $$hey, Halden Logistics asked on the call if they can get a monthly uptime report per robot emailed to their ops manager. we kind of said yes already 😬 can we do that? also what do we even count as "uptime", they will ask$$),
  (102, 'acme', 'lena', 'web', 'chat', 'sent', '49 days 14 hours', 'see a customer''s robots from the helpdesk',
   $$my agents waste so much time. when a ticket comes in they have to open the dashboard in another tab, search for the customer, and then find which robots they have. can we just see that inside the helpdesk?$$),
  (103, 'acme', 'callum', 'cli', 'quick', 'sent', '49 days 6 hours', null,
   $$fleet service returns a 500 on GET /units/:id when the unit has never checked in (last_seen is null). seen in the logs for AR-2291, a unit that shipped but is not switched on yet$$),
  (104, 'acme', 'dev', 'web', 'quick', 'sent', '48 days 21 hours', 'staging database password is on the wiki',
   $$the staging db password is sitting in plain text on an old wiki page (Backend > Environments > "staging setup 2024"). needs rotating and the page cleaning up$$),
  (105, 'acme', 'nadia', 'web', 'quick', 'sent', '48 days 9 hours', 'credit notes missing from the revenue export',
   $$Finance needs credit notes to show up in the monthly revenue export. Right now they are not in there at all so I add them by hand in Excel at every month end and it takes me half a day, and last month I missed one. Ideally with the original invoice number next to each one so I can match them.$$),
  (106, 'acme', 'maya', 'web', 'transcript', 'sent', '47 days 5 hours', 'portal onboarding review',
   E'Maya: ok recording. this is the walkthrough of the new customer onboarding in the portal, Hugo you had notes?\nHugo: yeah a few. first screen, the welcome one, it says "provision your fleet". nobody outside this building says provision. customers say set up.\nMaya: fair. copy change.\nHugo: second thing, step 3 where they upload the site map. I tried with the PDF a customer sent us last week and it just spun forever. no error, nothing.\nMaya: how big was it?\nHugo: 40 meg? it is a scanned floor plan.\nMaya: right, the limit is 10 but we never tell them. that is a real bug, it should say so.\nHugo: and can it take a photo? half our pilot customers just photograph the fire escape plan on the wall.\nMaya: jpg and png, sure, that is reasonable.\nHugo: last one is more of a wish. a progress bar across the top so you know there are five steps. I thought I was done after step 2.\nMaya: I like it, but I want Design to look at it before we build anything. also someone suggested skipping onboarding entirely for customers with one site, I do not think we should, it is where they accept the safety terms.\nHugo: agreed, drop that one.'),
  (107, 'acme', 'oliver', 'slack', 'quick', 'sent', '46 days 7 hours', 'robot shown in the wrong building on the portal map',
   $$customer says the map in the portal shows their unit in the wrong building. third one this week from different customers, all of them have more than one site. https://acme.zendesk.test/agent/tickets/48213 — is it the map or the robot thats confused??$$),
  (108, 'acme', 'sofia', 'web', 'quick', 'sent', '44 days 2 hours', null,
   $$when I change the owner of an account in the CRM the customer still sees the old account manager name and email on their portal home page. had an awkward one where a customer emailed someone who left in March. also can it show a phone number, people keep asking$$),
  (109, 'acme', 'hugo', 'web', 'quick', 'discarded', '43 days 5 hours', null,
   $$can someone make the logo bigger on the login page$$),
  (110, 'acme', 'lena', 'slack', 'chat', 'sent', '42 days 3 hours', 'SLA credits after the 14th outage',
   $$after the outage on the 14th we owe a bunch of customers SLA credits. last time finance worked it out by hand per customer and it took two weeks and we still got complaints. is there a way to do this properly$$),
  (111, 'acme', 'kwame', 'cli', 'quick', 'sent', '41 days 8 hours', 'nightly telemetry rollup skipped an hour on clock change',
   $$nightly telemetry rollup dropped the 02:00-03:00 bucket on the night the clocks changed. job is scheduled in local time. need it in UTC and the missing hour backfilled$$),
  (112, 'acme', 'nadia', 'web', 'quick', 'sent', '39 days 4 hours', 'PO numbers on invoices',
   $$Three customers this month have refused to pay invoices because there is no purchase order number on them. We have the PO in the contract but there is nowhere to put it so it never reaches the invoice. Can we have a PO number field per customer (some need a different one each quarter) and print it on the invoice PDF?$$),
  (113, 'acme', 'tomas', 'api', 'quick', 'sent', '38 days 1 hour', 'certificate for api.acme.test expires in 14 days',
   $$[uptime-monitor] WARNING: TLS certificate for api.acme.test expires in 14 days (issuer: internal CA, not auto-renewed). Last renewed manually by tomas.$$),
  (114, 'acme', 'oliver', 'web', 'transcript', 'sent', '36 days 6 hours', 'support weekly: things agents keep hitting',
   E'Lena: quick round, what is hurting this week. Oliver?\nOliver: number one by a mile, customers asking "where is my robot" after an RMA. we have no idea either, we ping the depot on slack and wait.\nLena: so we want RMA status somewhere agents can see it.\nOliver: ideally where customers can see it too but agents first.\nLena: ok. next.\nOliver: the "robot offline" macro still tells people to hold the power button for 10 seconds. on the new units that factory resets it. we have had two customers wipe their maps.\nLena: that is bad. that needs fixing today, not this sprint.\nOliver: I can change the macro, but the help centre article says the same thing and so does the portal troubleshooting page, I cannot edit that one.\nLena: fine, that part goes to engineering. what else.\nOliver: someone asked if we can get a robot that brings coffee to the support desk.\nLena: no.\nOliver: last real one. when a ticket is about a specific robot we type the serial into a free text field and half the time it is wrong. can it be a lookup?\nLena: that feels like the sidebar thing we already asked for.\nOliver: similar, but this is the ticket field itself, the sidebar only shows them.\nLena: ok put it in and let them decide.'),
  (115, 'acme', 'sofia', 'slack', 'quick', 'sent', '35 days 2 hours', 'demo account keeps getting messed up',
   $$the demo environment is a mess again. someone renamed all the robots to "test" and deleted two sites right before my call with Brightline. can it reset itself every night? and can we stop random people logging into it, half the company has the password$$),
  (116, 'acme', 'hugo', 'web', 'chat', 'sent', '33 days 5 hours', 'webinar sign-ups into the CRM',
   $$we are running a webinar on the 20th and I need the sign-up form on the website to put people into the CRM automatically. last time I exported a spreadsheet and sales got the leads 9 days later$$),
  (117, 'acme', 'maya', 'web', 'quick', 'sent', '32 days 3 hours', 'status chips fail contrast',
   $$accessibility audit flagged the status chips in the portal: "charging" (yellow on white) and "idle" (light grey on white) both fail contrast. also status is shown by colour only, no icon or text difference for colour blind users$$),
  (118, 'acme', 'liam', 'cli', 'quick', 'sent', '31 days 6 hours', 'rate limit the public API',
   $$public API has no rate limiting. one customer integration polled /units every 200ms all weekend and took p95 from 80ms to 1.4s for everyone. need per-key limits + 429s with Retry-After$$),
  (119, 'acme', 'nadia', 'slack', 'quick', 'sent', '30 days 2 hours', 'Norwegian customers charged the wrong VAT',
   $$we signed our first two customers in Norway and the invoices went out with Dutch VAT at 21%. Norway is not EU, it should be reverse charge / 0% with the note on the invoice. Our accountant flagged it. Need this right before the next invoice run on the 1st!$$),
  (120, 'acme', 'lena', 'web', 'quick', 'discarded', '29 days 1 hour', null,
   $$can agents get an email when a customer replies to a closed ticket — actually ignore this, Oliver just showed me the setting$$),
  (121, 'acme', 'oliver', 'slack', 'quick', 'sent', '28 days 5 hours', 'password reset emails not arriving',
   $$customer at Medway cant reset their password, says the email never arrives. checked spam. we have had 6 of these since monday and they are all on outlook / microsoft addresses. gmail ones seem fine$$),
  (122, 'acme', 'sofia', 'web', 'chat', 'sent', '27 days 4 hours', 'discount approval in the quote tool',
   $$I need to be able to give a discount on a quote without emailing three people. right now anything over 0% needs me to email my manager, wait, then edit the PDF by hand$$),
  (123, 'acme', 'kwame', 'web', 'quick', 'sent', '26 days 3 hours', 'active robot count differs between dashboard and export',
   $$sales pointed out the "active robots" tile on the operator dashboard says 1,284 and the fleet export for the same day has 1,311 rows marked active. two different queries with two different definitions of active. we should have one$$),
  (124, 'acme', 'callum', 'web', 'transcript', 'sent', '25 days 2 hours', 'Halden Logistics quarterly review call',
   E'Sofia: thanks for joining everyone. Marta, you said you had a list.\nMarta (Halden): I do. overall we are happy, uptime has been good. but four things. one, the night shift supervisors cannot pause a robot. only the day managers have that permission and at 3am there is nobody to call.\nCallum: so a role between viewer and manager.\nMarta (Halden): exactly, something that can pause and resume but not change routes.\nCallum: understood.\nMarta (Halden): two, the weekly email. it arrives Monday 9am Amsterdam time. our week starts Sunday and the ops review is Sunday evening.\nSofia: we can look at making the day configurable.\nMarta (Halden): three, we are opening the Gdansk site in six weeks. I need to know if the robots can be moved between sites in the portal or if that is a call to you every time.\nCallum: today it is a call. I will find out what it would take.\nMarta (Halden): four is small. the portal logs me out every 30 minutes. I have it on a wall screen in the control room.\nCallum: there might be a setting for that already, let me check before I promise anything.\nSofia: great. we will send these over in writing by Friday.'),
  (125, 'acme', 'dev', 'cli', 'quick', 'sent', '24 days 5 hours', null,
   $$TestExportLargeCSV fails about 1 in 5 runs on CI with "unexpected EOF". passes locally every time. it is blocking merges, people just hit retry$$),
  (126, 'acme', 'hugo', 'slack', 'quick', 'sent', '23 days 3 hours', 'customer logos and status page link on the website',
   $$two website things: 1) we got permission from Brightline and Medway to use their logos, can they go on the customers strip on the homepage 2) prospects keep asking about reliability, can we link the status page in the footer$$),
  (127, 'acme', 'lena', 'api', 'quick', 'sent', '22 days 6 hours', 'AR-3310 firmware update stuck at 62%',
   $$[helpdesk escalation #49102] Customer: Brightline Foods, Dock B. Unit AR-3310 has shown "updating firmware 62%" for 19 hours. Agent tried remote restart from the dashboard twice, no change. Customer has a second unit showing the same since this morning (AR-3312). They are down two of six units.$$),
  (128, 'acme', 'nadia', 'web', 'chat', 'sent', '21 days 4 hours', 'chasing overdue invoices',
   $$I spend every Monday morning emailing customers who have not paid. Can the system chase overdue invoices for me?$$),
  (129, 'acme', 'aiko', 'cli', 'quick', 'sent', '20 days 2 hours', null,
   $$tab order in the fleet filters is wrong: focus goes status -> apply button -> site -> date. should follow visual order. also the date picker traps focus, you cannot tab out$$),
  (130, 'acme', 'oliver', 'web', 'quick', 'sent', '19 days 5 hours', 'let customers see where their RMA is',
   $$we now have RMA status in the helpdesk (thank you!!) but customers still have to ask us. can the portal show it too? just "received at depot / being repaired / on its way back" with a date would kill about 30 tickets a week$$),
  (131, 'acme', 'sofia', 'slack', 'quick', 'sent', '18 days 3 hours', 'extend pilots without asking engineering',
   $$Kestrel Pharma's pilot expires friday and they need two more weeks for their board to sign. last time engineering had to change something in the database. can I just have a button to extend a pilot? and maybe it should warn us before one expires instead of the customer getting locked out$$),
  (132, 'acme', 'tomas', 'web', 'quick', 'sent', '17 days 6 hours', 'SSO for Medway (Okta)',
   $$Medway Hospitals security team will not renew unless staff sign in to the portal with their own Okta. They also want people removed from Okta to lose portal access the same day. Renewal is in 5 weeks.$$),
  (133, 'acme', 'maya', 'web', 'quick', 'discarded', '16 days 2 hours', null,
   $$the site switcher dropdown is clipped on small laptops — nvm, already fixed in yesterday's release$$),
  (134, 'acme', 'zanele', 'cli', 'quick', 'sent', '15 days 4 hours', 'battery health metric missing before October',
   $$battery_health_pct only exists in the warehouse from 3 Oct. raw telemetry goes back to January. need a backfill so the degradation chart is not empty for older units$$),
  (135, 'acme', 'lena', 'web', 'transcript', 'sent', '14 days 5 hours', 'retro: Brightline firmware incident',
   E'Tomás: ok, retro for the Brightline firmware incident. no blame, just what do we change. Lena, timeline?\nLena: customer reported at 08:10. agent restarted the unit twice from the dashboard, which we now know made it worse. it reached engineering at 14:30. six hours.\nTomás: why six hours?\nLena: the agent did not know it was a P1. two of six units down, is that a P1? nobody could say.\nTomás: it is. more than a quarter of a site down is a P1. that needs to be written down and it needs to be in the tool, not in my head.\nKwame: from the data side, we had the signal. both units stopped sending heartbeats mid-update. we just do not alert on that.\nTomás: so an alert when a unit is in updating state for more than, what, 30 minutes?\nKwame: 45 to be safe, big updates take 25.\nLena: and the restart button. it should not be clickable while a unit is updating. the agent did what the screen let them do.\nMaya: agreed, that is on us. disable it and say why.\nTomás: last thing, the customer found out it was fixed because the robots started moving. nobody told them.\nLena: that is mine. we need a closing message template for incidents.\nTomás: good. I will also ask hardware why a restart mid-update bricks the unit at all.'),
  (136, 'acme', 'hugo', 'web', 'quick', 'sent', '13 days 2 hours', 'newsletter unsubscribe link is broken',
   $$URGENT the unsubscribe link in this month's newsletter goes to a 404. https://acme.test/newsletter/unsubscribe?u=... we sent it to 11k people this morning and legal says we have to fix it today$$),
  (137, 'acme', 'nadia', 'slack', 'quick', 'sent', '12 days 6 hours', 'quotes in dollars, invoices in euros',
   $$US customers get a quote in USD from sales and then an invoice in EUR from us and they pay whatever their bank converts it to. We are short on nearly every one. Invoices need to be in the currency of the quote.$$),
  (138, 'acme', 'oliver', 'slack', 'chat', 'sent', '11 days 4 hours', 'customers booking their own maintenance windows',
   $$customers keep emailing us to say "dont update the robots on thursday we have an audit". can they just set that themselves somewhere$$),
  (139, 'acme', 'sofia', 'web', 'quick', 'ready', '9 days 5 hours', 'API access for Kestrel''s warehouse system',
   $$Kestrel Pharma want their warehouse management system (SAP EWM I think?) to send jobs to the robots directly instead of someone typing them into the portal. their IT guy asked for "API docs and a sandbox key". do we have that? I told them I would come back this week$$),
  (140, 'acme', 'kwame', 'web', 'quick', 'sent', '8 days 20 hours', 'weekly KPI email for leadership',
   $$leadership wants the weekly KPI numbers (active units, uptime, missions, interventions per 1k missions) in an email every Monday instead of someone screenshotting the dashboard into slack. also interventions is double counting when two agents touch the same incident$$),
  (141, 'acme', 'callum', 'cli', 'quick', 'sent', '8 days 2 hours', null,
   $$govulncheck flags GO-2026-3107 in our pgx version (connection reuse after cancelled query). bump pgx to latest patch and rerun the integration suite$$),
  (142, 'acme', 'lena', 'slack', 'quick', 'sent', '7 days 3 hours', 'CSAT survey after a ticket is solved',
   $$we have no idea if customers are happy with support. can we send a one question survey when a ticket is solved (thumbs up/down + optional comment) and see the score per agent and per week? not for tickets that were just spam obviously$$),
  (143, 'acme', 'dev', 'api', 'quick', 'sent', '6 days 12 hours', 'panic in invoice renderer',
   $$[error-tracker] panic: runtime error: invalid memory address or nil pointer dereference at invoice/render.go:212 (customer.BillingAddress). 14 events in the last hour, all for customers created through the pilot signup flow.$$),
  (144, 'acme', 'hugo', 'web', 'chat', 'needs_review', '6 days 2 hours', 'price calculator on the pricing page',
   $$I want a calculator on the pricing page. you pick how many robots and how many sites and it shows a monthly price. competitors all have one$$),
  (145, 'acme', 'nadia', 'web', 'quick', 'needs_review', '5 days 4 hours', 'all of this year''s invoices in one download',
   $$Year end is coming. The auditors want every invoice and credit note for the year as PDFs. Last year I downloaded 2,300 of them one at a time. Please can there be a "download all for date range" that gives me a zip? Would also be nice if the file names had the invoice number and customer name instead of a random id$$),
  (146, 'acme', 'sofia', 'slack', 'quick', 'needs_review', '5 days 1 hour', 'Brightline: robots stopping at dock 4',
   $$Brightline say the robots "just stop" at dock 4 every afternoon around 3 and someone has to walk over and push the button. they are annoyed, renewal conversation is next month. no idea if this is a bug or their wifi or what$$),
  (147, 'acme', 'oliver', 'web', 'quick', 'sent', '4 days 12 hours', null,
   $$the support widget in the portal still shows the old UK phone number (the 0161 one). it was disconnected last month. correct one is on the contact page$$),
  (148, 'acme', 'maya', 'web', 'transcript', 'needs_review', '4 days 3 hours', 'portal planning: what goes in next month',
   E'Maya: ok, planning. I have a list from sales and support and I want to leave with tickets. Aiko, Sofia, go.\nSofia: biggest one from customers, they want to see what the robot did. like a history. "AR-2291 did 212 missions yesterday, stopped twice, here is why".\nMaya: an activity timeline per unit. we have the data?\nAiko: the fleet service has events, yes. there is no screen for it.\nMaya: ok that is a real feature. next.\nSofia: bulk actions. a customer with 80 robots has to pause them one at a time for a fire drill.\nAiko: select many and pause, that is not hard on our side if the API takes a list.\nMaya: does it?\nAiko: I do not know.\nMaya: then someone finds out first. next.\nSofia: the site map is tiny on a phone. supervisors walk around with a phone.\nMaya: we said mobile is next quarter. I do not want to start that now.\nSofia: fine but write it down.\nMaya: write it down, low. Aiko, yours?\nAiko: the table component. we have three different tables in the portal, each sorts differently. I would like one.\nMaya: tech debt, yes, medium. and one from me: the empty states. a new customer logs in and sees a blank page with "no units". it should tell them what to do.\nSofia: oh and can customers rename their robots? they call them things like Dusty.\nMaya: ha. I think they can already? check.'),
  (149, 'acme', 'zanele', 'cli', 'quick', 'ready', '3 days 12 hours', null,
   $$the missions-by-site query behind the KPI dashboard takes 40s+. full scan on telemetry_events, no index on (site_id, occurred_at). add one, check write overhead on ingest$$),
  (150, 'acme', 'lena', 'web', 'chat', 'needs_review', '3 days 2 hours', 'paging on-call from the helpdesk',
   $$after the Brightline thing I want agents to be able to page the on-call engineer straight from a ticket instead of asking in slack and hoping$$),
  (151, 'acme', 'tomas', 'web', 'quick', 'sent', '3 days 1 hour', 'audit log for admin actions',
   $$Medway's security questionnaire asks whether we log administrative actions in the portal (who changed a role, who paused a unit, who exported data) and whether the customer can see that log. Today the answer is no to both. Needed for the same renewal as SSO.$$),
  (152, 'acme', 'newbie', 'web', 'quick', 'needs_review', '1 day 6 hours', null,
   $$the font on the dashboard looks different on my windows laptop than on everyone elses mac, kind of thin and jagged? not sure if thats a bug or just windows$$),
  (153, 'acme', 'sofia', 'slack', 'quick', 'needs_review', '2 days 3 hours', 'renewal reminders',
   $$we nearly missed the Halden renewal because nobody noticed the contract ended in 3 weeks. can something remind the account owner like 60 days before a contract ends? and maybe show upcoming renewals somewhere$$),
  (154, 'acme', 'nadia', 'web', 'quick', 'ready', '2 days 1 hour', 'let support issue small refunds',
   $$Every refund request comes to me, even 20 euros for a late delivery of a charging dock. Can support issue credit notes up to some limit (say €250) themselves, with me approving anything bigger? I still need to see all of them in the month end report.$$),
  (155, 'acme', 'oliver', 'slack', 'quick', 'needs_review', '1 day 20 hours', 'activity log as a PDF for a customer''s auditor',
   $$Medway need a PDF of everything one robot did in a given week for their infection control audit. where it went, when it was cleaned, any stops. is there anything like that? they need it by the 12th$$),
  (156, 'acme', 'hugo', 'web', 'quick', 'needs_review', '1 day 3 hours', 'website refresh before the trade fair',
   $$LogiMAT is in 7 weeks and the website needs work before then. off the top of my head: the product page still shows the old model, the "book a demo" form asks for 11 fields and nobody fills it in, we have no German version at all and its a German trade fair, and the video on the homepage autoplays with sound which everyone hates. probably more. can we get this into some kind of plan$$),
  (157, 'acme', 'kwame', 'cli', 'quick', 'ready', '22 hours', null,
   $$fleet export writes the literal string "NULL" for empty site names. breaks the finance import. should be an empty field. also wondering if we should switch the export to UTF-8 with BOM for excel, not sure$$),
  (158, 'acme', 'lena', 'slack', 'quick', 'needs_review', '9 hours', 'Medway: robots not stopping for the ward doors',
   $$!!! Medway ward 6 — nurse reports a robot did not stop for the automatic doors and bumped a meal trolley with a person behind it. nobody hurt. unit is AR-2764. agent has paused all 4 units on that ward. what do we do next$$),
  (159, 'acme', 'aiko', 'web', 'chat', 'drafting', '4 hours', null,
   $$customers want to be able to save a set of filters on the fleet page so they dont rebuild it every morning$$),
  (160, 'acme', 'sofia', 'slack', 'quick', 'drafting', '70 minutes', null,
   $$prospect wants to know if the portal works in Polish. does it? if not how hard$$),
  (161, 'acme', 'nadia', 'web', 'transcript', 'drafting', '35 minutes', 'month end close call',
   E'Nadia: so month end took four days again. I want it to be two.\nDevon: where does the time go?\nNadia: honestly three places. matching payments to invoices, that is a day. the bank file has the customer name spelled however they like.\nDevon: do they put the invoice number in the reference?\nNadia: maybe half of them do.\nDevon: we could auto-match those and only show you the rest.\nNadia: that would be most of it. second, deferred revenue. annual contracts paid up front, I spread them over twelve months in a spreadsheet.\nDevon: that is a proper feature, I would want to understand the rules first.\nNadia: I can write them down. third one is silly, the export has dates as text so Excel will not sort them.\nDevon: that one I can fix this week.'),
  (162, 'acme', 'liam', 'cli', 'quick', 'needs_review', '2 hours', null,
   $$webhook retries have no backoff. when a customer endpoint goes down we retry every 5s forever, Kestrel's IT complained we sent 17k requests overnight. want exponential backoff, a cap, and auto-disable after N failures with an email$$),
  (163, 'acme', 'dev', 'web', 'quick', 'discarded', '8 days 5 hours', null,
   $$invoice footer year again — ignore, duplicate of the one from last week$$),
  (164, 'acme', 'oliver', 'web', 'quick', 'discarded', '20 days 6 hours', null,
   $$customer (small bakery, one robot) wants to know if the robot can be programmed to play a jingle when it arrives at the counter. I said I would ask$$),

  -- Northwind Studio
  (201, 'nw', 'priya', 'web', 'quick', 'sent', '27 days 4 hours', 'timesheet reminders',
   $$half the studio forgets to fill in timesheets and I chase people every Friday. can something nag them automatically at 4pm on Friday if their week is under 30 hours logged? and tell me on Monday who still has not$$),
  (202, 'nw', 'ingrid', 'slack', 'chat', 'sent', '25 days 3 hours', 'Fjord Coffee: slow site and cookie banner',
   $$Fjord Coffee emailed, their site feels slow on phones and they got a complaint about the cookie banner$$),
  (203, 'nw', 'priya', 'teams', 'quick', 'sent', '23 days 5 hours', null,
   $$we moved! invoices and proposals still have the Storgata address in the footer. new one is Brenneriveien 9, 0182 Oslo. needs changing before the next invoice run on the 1st$$),
  (204, 'nw', 'mateo', 'cli', 'quick', 'sent', '21 days 2 hours', 'preview links for client review',
   $$clients review work from screenshots in email because staging is behind the VPN. want a password-protected preview URL per branch that we can send them. bonus: comment widget on the preview$$),
  (205, 'nw', 'callum', 'web', 'quick', 'sent', '19 days 6 hours', 'a standard handover pack',
   $$every handover looks different depending on who did it. the last client got a zip with no logins in it. can we have one handover template (logins, hosting details, how to edit content, who to call) that gets filled in for every project$$),
  (206, 'nw', 'hannah', 'web', 'transcript', 'sent', '17 days 3 hours', 'Lumen Dental kickoff call',
   E'Hannah: thanks both. so the new site for Lumen Dental, I want to check what you need for launch.\nDr. Aasen: main thing is booking. people call the front desk all day. we use Opus Dental for appointments, can the site book straight into that?\nHannah: we will need to look at what Opus allows. worst case a booking request form that goes to the front desk.\nDr. Aasen: fine as a start. second, we have three clinics now, the old site only shows Majorstuen. each one needs its own page with hours and a map.\nIngrid: that is straightforward.\nDr. Aasen: and it has to be in Norwegian and English. a lot of our patients are expats.\nIngrid: two languages, yes. who translates?\nDr. Aasen: my daughter said she would.\nHannah: we will plan for you supplying the English text then. anything else?\nDr. Aasen: can you make us first on Google?\nHannah: we can make sure the basics are right. being first is not something anyone can honestly promise.\nDr. Aasen: ha, fair enough. oh, and we want it live before the new clinic opens on the 3rd.'),
  (207, 'nw', 'priya', 'slack', 'quick', 'sent', '15 days 5 hours', 'warn me before a retainer runs out',
   $$Fjord burned through their retainer by the 18th last month and nobody noticed until I did the invoice, so we worked 4 days for free. I want a warning when any retainer client hits 80% of their days for the month$$),
  (208, 'nw', 'ingrid', 'web', 'quick', 'sent', '12 days 2 hours', 'contact form spam on the studio site',
   $$studio contact form got 340 spam submissions this week, real enquiries are getting lost. need something that stops bots without making people click on traffic lights. and can real ones go to #new-business in slack instead of just my inbox$$),
  (209, 'nw', 'hannah', 'slack', 'quick', 'needs_review', '9 days 4 hours', 'Fjord Coffee case study',
   $$Fjord said yes to a case study!! they are happy for us to share the numbers (online orders up 38% since relaunch). can we get a case study page on our site, we do not really have a template for one. I can write the words$$),
  (210, 'nw', 'priya', 'web', 'chat', 'needs_review', '6 days 3 hours', 'new client setup takes too long',
   $$when we sign a new client it takes about a week before anyone can actually start because of all the setup. can we speed that up$$),
  (211, 'nw', 'mateo', 'cli', 'quick', 'sent', '5 days 5 hours', null,
   $$security advisory for the forms plugin (< 4.8.2, unauthenticated file upload). we run it on 6 client sites. patch all, check upload dirs for anything that should not be there$$),
  (212, 'nw', 'hannah', 'teams', 'quick', 'needs_review', '3 days 2 hours', 'Lumen: holiday hours and a booking button',
   $$Lumen Dental want the Christmas opening hours on all three clinic pages (different for each clinic, I have a spreadsheet) and a big "book now" button at the top of every page. the button was not in the original scope I think?$$),
  (213, 'nw', 'ingrid', 'web', 'quick', 'discarded', '2 days 6 hours', null,
   $$sorry wrong workspace, this was meant for a client's board$$),
  (214, 'nw', 'callum', 'web', 'quick', 'needs_review', '1 day 4 hours', 'accessibility check before Lumen goes live',
   $$before Lumen Dental goes live can we do a proper accessibility pass? it is a healthcare site in Norway so WCAG 2.1 AA is a legal requirement, not a nice to have. keyboard, screen reader, contrast, the booking form especially$$),
  (215, 'nw', 'priya', 'slack', 'quick', 'drafting', '3 hours', null,
   $$can we get a simple view of who is on which project next month? I am planning in a spreadsheet and it is already wrong$$),
  (216, 'nw', 'hannah', 'web', 'quick', 'needs_review', '10 hours', 'proposal PDF loses its last page',
   $$the proposal I exported for Vinter Outdoor is missing the last page (the one with the price!). looks fine on screen. this is the second time. also the PDF is 48MB which bounced off their mail server$$);

insert into public.requests (id, organisation_id, requester_id, source, mode, raw_input, title, status, created_at)
select public.seed_uuid('50000000', r.n), public.seed_id(r.org), public.seed_id(r.who), r.src, r.mode, r.raw, r.title, r.status, now() - r.age
from public.seed_request r;

-- ---------- more request messages ----------
-- Chat requests only. The first message of each thread is the raw input and is added
-- automatically below; these are the turns that follow it, in order.
create table public.seed_message (ord int generated always as identity primary key, rn int, role text, content text);
insert into public.seed_message (rn, role, content) values
  (102, 'booth', $$that sounds fixable. a few questions so engineering gets the right ticket: which helpdesk is it, and what would an agent need to see about each robot to stop switching tabs?$$),
  (102, 'user',  $$zendesk. serial number, which site it is at, is it online right now, and the last error if there is one$$),
  (102, 'booth', $$and how does a ticket get matched to a customer today: by the email address of the person writing in, or something else?$$),
  (102, 'user',  $$by email domain mostly. sometimes its a personal gmail and then we have to ask$$),
  (102, 'booth', $$got it. i will draft two tickets: a sidebar in zendesk that lists the customer's units with site, online status and last error, and a way to link a requester to a customer by hand when the domain does not match. does that cover it?$$),
  (102, 'user',  $$yes. the second one is a good catch$$),

  (110, 'booth', $$to make sure i describe this properly: how is a credit worked out today? is it a percentage of the monthly fee based on how far uptime fell below the contract?$$),
  (110, 'user',  $$yes. its in the SLA policy. below 99.5 they get 5%, below 99 its 10%, below 95 its 25%. per site not per customer which is the annoying part$$),
  (110, 'booth', $$thanks, that matches the SLA policy in your knowledge base. who decides a credit is owed: does the customer have to claim it, or do you apply it automatically?$$),
  (110, 'user',  $$contract says they have to claim but we decided after last time to just apply it to everyone affected, its less painful than the complaints$$),
  (110, 'booth', $$understood. and where should the result land: a list for finance to approve, or straight onto the next invoice as a credit note?$$),
  (110, 'user',  $$list for nadia to approve first!! she will kill me otherwise. then onto the invoice$$),
  (110, 'booth', $$i will draft three tickets: calculate uptime per site per month from telemetry, produce a list of proposed credits for finance to approve after an incident, and apply approved credits as credit notes on the next invoice. the first goes to Data and the other two to Backend because they touch billing.$$),
  (110, 'user',  $$perfect$$),

  (116, 'booth', $$happy to help get that moving. which form is it: the one on acme.test/webinar, and which CRM should the sign-ups land in?$$),
  (116, 'user',  $$yes that one. hubspot. it should create a contact or update them if they exist already and tag them with the webinar name$$),
  (116, 'booth', $$should sales be told when someone signs up, or is appearing in the CRM enough?$$),
  (116, 'user',  $$just the crm is fine. but if they are already a customer dont assign them to a new sales rep, that happened last time and it was embarrassing$$),
  (116, 'booth', $$noted. the webinar is on the 20th, so i am marking this high. two tickets: connect the form to HubSpot with the webinar tag, and keep the existing owner when the contact already belongs to a customer account.$$),

  (122, 'booth', $$i can turn that into a ticket. what should the rule be: who can approve how much?$$),
  (122, 'user',  $$up to 10% I can just do. 10-20 my manager approves. over 20 goes to the CEO$$),
  (122, 'booth', $$that matches the discount policy in your knowledge base. when a discount needs approval, how should the approver be asked: an email, a slack message, something in the quote tool?$$),
  (122, 'user',  $$slack would be amazing. they never read email$$),
  (122, 'booth', $$and the PDF: should the discount show as a line on the quote the customer sees, or just a lower price?$$),
  (122, 'user',  $$as a line. customers like to see what they saved. oh and can it remember the reason, finance always asks why later$$),
  (122, 'booth', $$drafting three: discount field with the approval thresholds, a slack approval request for discounts above 10%, and the discount shown as a line on the quote PDF with a stored reason.$$),
  (122, 'user',  $$the slack one, i mean if its hard email is fine, dont let that block the rest$$),

  (128, 'booth', $$it can be described so engineering can build it. when does an invoice count as overdue for you, and how often do you chase?$$),
  (128, 'user',  $$Payment terms are 30 days. I email at 7 days late, 21 days late, and at 45 I call them and tell the account manager.$$),
  (128, 'booth', $$are there customers who should never get an automatic reminder?$$),
  (128, 'user',  $$Yes! Anyone with a dispute open, and the public hospitals because they pay at 60 days whatever we say. I need to be able to switch it off per customer.$$),
  (128, 'booth', $$should the emails come from you or from a general finance address, and do you want to see what was sent?$$),
  (128, 'user',  $$From finance@ with me in copy. And yes a log, I need to prove we asked.$$),
  (128, 'booth', $$three tickets then: automatic reminder emails at 7 and 21 days overdue from finance@, a per-customer switch to pause reminders, and at 45 days a task for the account manager plus a log of everything sent.$$),

  (138, 'booth', $$that seems reasonable to ask for. when they say "update", do they mean firmware updates, or any maintenance including someone visiting the site?$$),
  (138, 'user',  $$firmware mostly. the visits get booked by phone anyway$$),
  (138, 'booth', $$should a customer be able to block any time they like, or are there limits? for example a security update that cannot wait.$$),
  (138, 'user',  $$hmm good point. tomas would say security ones go out regardless. maybe they can block up to 7 days at a time?$$),
  (138, 'booth', $$i will write it with a 7 day limit and flag that as an open question for Tomás. who at the customer should be allowed to set it?$$),
  (138, 'user',  $$just the admins on their account$$),
  (138, 'booth', $$drafting three tickets: a "no updates" window per site that customer admins can set in the portal, the fleet service respecting that window when it schedules firmware, and a question for Tomás about whether security updates override it.$$),

  (144, 'booth', $$a calculator needs prices to calculate from. is the price a simple amount per robot, or does it change with volume or number of sites?$$),
  (144, 'user',  $$per robot per month, cheaper per robot above 10 and above 50. plus a fee per site. the actual numbers are in the price list$$),
  (144, 'booth', $$i can see a price list in your knowledge base. is everything on it public? some companies keep volume discounts for the sales conversation.$$),
  (144, 'user',  $$oh. hm. I dont actually know if sofia's team wants the 50+ price public$$),
  (144, 'booth', $$i will raise that as a question for sales and keep it separate so it does not block the build. what should happen after someone sees a price: a "book a demo" button, or capture their email?$$),
  (144, 'user',  $$book a demo with the numbers they picked already filled in$$),
  (144, 'booth', $$three tickets: the calculator itself on the pricing page, passing the chosen numbers into the demo form, and a question for sales about which price tiers can be shown publicly. my confidence is low on the first one because the tiers depend on that answer.$$),

  (150, 'booth', $$that makes sense after an incident. which paging tool does on-call use today?$$),
  (150, 'user',  $$pagerduty i think? tomas set it up$$),
  (150, 'booth', $$should any agent be able to page, or only for certain tickets? paging someone at 3am for a billing question would not be popular.$$),
  (150, 'user',  $$only if the ticket is marked P1. and it should make them say why$$),
  (150, 'booth', $$your knowledge base says a P1 is units stopped or unsafe at a site, or customers unable to sign in. should the tool help the agent decide, or just trust the P1 field?$$),
  (150, 'user',  $$help them decide!! that was the whole problem last time, nobody knew if 2 of 6 robots was a P1$$),
  (150, 'booth', $$drafting three: a "page on-call" button on P1 tickets that asks for a reason, a short P1 checklist in the ticket form so the priority is set consistently, and a question for Tomás to confirm the paging tool and who is allowed to trigger it. i am not sure whether the checklist belongs to Support or Platform.$$),
  (150, 'user',  $$support. its our form$$),

  (159, 'booth', $$saved filters, understood. should a saved set be private to the person who made it, or shared with everyone at that customer?$$),
  (159, 'user',  $$private I think. maybe shared later$$),
  (159, 'booth', $$and should one of them be able to load by default when they open the fleet page?$$),

  (202, 'booth', $$two separate things there. on speed: did they say which pages, or is it the whole site?$$),
  (202, 'user',  $$the menu page mostly. it has like 60 product photos$$),
  (202, 'booth', $$and the cookie banner complaint: was it about how it looks, or about it not respecting a choice?$$),
  (202, 'user',  $$someone clicked reject and still saw the facebook pixel firing. that one worries me more$$),
  (202, 'booth', $$it should. that is a compliance problem on a live client site, so i am marking it high. i will draft three tickets: block tracking scripts until consent is given, resize and lazy-load the menu photos, and add a speed check to the release checklist so it does not creep back.$$),
  (202, 'user',  $$good. third one is a nice to have$$),

  (210, 'booth', $$probably. what are the setup steps that take the week?$$),
  (210, 'user',  $$slack channel, shared drive folder, project in linear, adding them to the invoicing tool, getting their brand assets, getting hosting logins. all done by whoever remembers$$),
  (210, 'booth', $$which of those wait on the client, and which are just us?$$),
  (210, 'user',  $$assets and logins wait on the client. the rest is us being slow$$),
  (210, 'booth', $$then there are two different problems. for the internal steps, would one checklist that is created automatically when a deal is signed be enough, or do you want the channel, folder and project created for you?$$),
  (210, 'user',  $$created for me ideally. but a checklist would already be a big step up$$),
  (210, 'booth', $$drafting three: a new-client checklist created automatically when a statement of work is signed, a single intake form the client fills in for assets and logins, and automatic creation of the slack channel, drive folder and linear project. i am least sure about the last one: i do not know which of those tools can be automated from here.$$);

insert into public.request_messages (id, request_id, role, content, created_at)
select public.seed_uuid('51000000', 100 + row_number() over (order by m.rn, m.ord)),
       public.seed_uuid('50000000', m.rn), m.role, m.content,
       -- booth answers within a minute; people take a few minutes
       r.created_at + make_interval(secs => sum(case
           when m.ord = 0 then 0
           when m.role = 'booth' then 15 + public.seed_h('m' || m.ord) % 45
           else 70 + public.seed_h('m' || m.ord) % 420 end) over (partition by m.rn order by m.ord))
from (
  select n as rn, 0 as ord, 'user' as role, raw as content from public.seed_request where mode = 'chat'
  union all
  select rn, ord, role, content from public.seed_message
) m
join public.requests r on r.id = public.seed_uuid('50000000', m.rn);

-- ---------- more tickets ----------
-- rn is the request (seed_request.n). who / team / dest are keys from seed_key (null = not set).
-- conf null + empty rationale + by = a ticket somebody added by hand. reason is why it was rejected.
create table public.seed_ticket (
  ord int generated always as identity primary key,
  rn int, title text, type text, prio text, status text, conf numeric(3,2),
  who text, team text, dest text,
  problem text, ac text[], context text, notes text, rationale text, reason text, added_by text
);
insert into public.seed_ticket (rn, title, type, prio, status, conf, who, team, dest, problem, ac, context, notes, rationale, reason, added_by) values
  -- 101 uptime report
  (101, 'email a monthly per-unit uptime report to a customer contact', 'feature', 'medium', 'sent', 0.81, 'dev', 'be', 'jira',
   'Customers cannot get a regular uptime summary without asking their account manager. Halden Logistics has been told they will receive one each month.',
   array['a customer admin can add one or more recipients for a monthly uptime report', 'the report lists every unit at the customer with its uptime percentage for the previous calendar month', 'it is sent on the 1st of each month', 'uptime uses the definition in the SLA policy'],
   'Requested by Sofia for Halden Logistics. Uptime is defined in the SLA policy.', 'A PDF attachment was not asked for; a plain email table is enough for a first version.',
   'A scheduled email built from fleet data. Devon owns exports and scheduled jobs in Backend, and nothing in the request points to the portal UI.', null, null),
  (101, 'what do we count as uptime?', 'question', 'low', 'rejected', 0.77, null, null, null,
   'Sofia expects the customer to ask how uptime is calculated and does not know the answer.',
   array['a one-paragraph definition sales can paste into an email'],
   '', '', 'A question rather than work, so it has no destination. I could not find an owner for metric definitions.', 'answered in the thread: time not in fault or maintenance state, as written in the SLA policy', null),

  -- 102 helpdesk sidebar
  (102, 'show a customer''s units in a Zendesk sidebar', 'feature', 'medium', 'sent', 0.84, 'tomas', 'pl', 'jira',
   'Agents handling a ticket have to open the operator dashboard in another tab and search for the customer to find out which units they have and whether they are online.',
   array['a sidebar app in Zendesk lists the units belonging to the requester''s customer account', 'each unit shows serial, site, online or offline, and the last error if there is one', 'the list loads in under two seconds', 'clicking a unit opens it in the operator dashboard'],
   'Customers are matched by the email domain of the requester.', '',
   'An integration between the helpdesk and the fleet service. Platform owns integrations; Support will use it but does not build against the fleet API.', null, null),
  (102, 'let agents link a requester to a customer by hand', 'feature', 'low', 'sent', 0.72, 'tomas', 'pl', 'jira',
   'When someone writes in from a personal address the helpdesk cannot tell which customer they belong to, so agents have to ask.',
   array['an agent can search for and attach a customer account to a requester', 'the link is remembered for that requester''s future tickets', 'the sidebar shows units as soon as the link is made'],
   'Follows from the sidebar ticket; it is not useful without it.', '',
   'Same integration and owner as the sidebar. Marked low because it only affects requesters without a company address.', null, null),

  -- 103
  (103, 'GET /units/:id returns 500 for a unit that has never checked in', 'bug', 'medium', 'sent', 0.93, 'dev', 'be', 'jira',
   'The unit endpoint fails with a 500 when last_seen is null, which is the case for every unit that has shipped but not yet been switched on.',
   array['the endpoint returns 200 with last_seen as null for a unit that has never checked in', 'the portal and the dashboard show "never seen" for such a unit', 'a test covers a unit with no check-ins'],
   'Seen in the logs for AR-2291.', '',
   'Precise report against the fleet service from an engineer. Backend owns the fleet service.', null, null),

  -- 104
  (104, 'rotate the staging database password and remove it from the wiki', 'task', 'high', 'sent', 0.90, 'tomas', 'pl', 'jira',
   'The staging database password is readable in plain text on an old wiki page.',
   array['the staging database password is rotated', 'services on staging use the new password from the secret store', 'the wiki page no longer contains any credential', 'the wiki is searched for other pasted credentials'],
   'Page: Backend > Environments > "staging setup 2024".', '',
   'Credentials and infrastructure belong to Platform. An exposed credential is high priority even on staging.', null, null),

  -- 105 credit notes
  (105, 'include credit notes in the monthly revenue export', 'feature', 'high', 'sent', 0.88, 'dev', 'be', 'jira',
   'The monthly revenue export leaves out credit notes, so finance adds them by hand at every month end and one was missed last month.',
   array['every credit note issued in the month appears as its own row with a negative amount', 'the export total matches invoices minus credit notes for the month', 'finance confirms last month''s export against their manual figures'],
   'Billing is routed to Backend by rule. Nadia signs off changes to the revenue export.', '',
   'Anything touching billing goes to Backend, and Devon owns the exports pipeline. High because the manual step has already caused an error in the books.', null, null),
  (105, 'show the original invoice number next to each credit note in the export', 'task', 'medium', 'sent', 0.85, 'dev', 'be', 'jira',
   'Finance cannot match a credit note to the invoice it corrects without looking each one up.',
   array['credit note rows carry the number of the invoice they relate to', 'the column is empty for ordinary invoice rows'],
   '', 'Small follow-on to the credit note ticket; could ship together.',
   'Same export and owner as the first ticket. Kept separate because the export is useful without it.', null, null),

  -- 106 onboarding review
  (106, 'say "set up" instead of "provision" in portal onboarding', 'task', 'low', 'sent', 0.89, 'maya', 'fe', 'jira',
   'The onboarding welcome screen says "provision your fleet", which customers do not understand.',
   array['"provision" no longer appears anywhere in the onboarding flow', 'the welcome heading reads "set up your fleet"'],
   'From the onboarding walkthrough with marketing.', 'Copy change, so Design should see the final wording.',
   'A wording change in the portal. Portal screens go to Frontend.', null, null),
  (106, 'tell the customer when a site map upload is too large', 'bug', 'high', 'sent', 0.87, 'maya', 'fe', 'jira',
   'Uploading a site map larger than 10 MB in onboarding step 3 spins forever with no error, so the customer cannot continue and does not know why.',
   array['a file over the limit is rejected immediately with a message that states the limit', 'the upload control states the limit and accepted formats before a file is chosen', 'JPG and PNG are accepted as well as PDF'],
   'Reproduced with a 40 MB scanned floor plan from a real customer.', 'Whether to raise the limit is a separate decision.',
   'A dead end in a customer-facing flow. Frontend owns onboarding; high because it stops new customers getting started.', null, null),
  (106, 'show progress through the five onboarding steps', 'feature', 'low', 'sent', 0.71, null, 'de', 'jira',
   'Nothing in onboarding shows how many steps there are, so people think they are finished after step 2.',
   array['every onboarding screen shows which step the customer is on and how many remain', 'Design has signed off the pattern before it is built'],
   '', 'Maya asked for a Design review first.',
   'Maya said Design should look at it before anything is built, so this goes to Design rather than Frontend.', null, null),
  (106, 'skip onboarding for single-site customers', 'feature', 'low', 'rejected', 0.48, null, 'fe', 'jira',
   'It was suggested that customers with one site could skip onboarding.',
   array['customers with a single site land on the fleet page after first sign-in'],
   '', '', 'Mentioned in the call and then argued against. I drafted it in case, with low confidence.', 'decided against in the call: onboarding is where customers accept the safety terms', null),

  -- 107 map
  (107, 'portal map places units in the wrong building for multi-site customers', 'bug', 'high', 'sent', 0.79, 'dev', 'be', 'jira',
   'For customers with more than one site, the portal map sometimes draws a unit on the map of a different site. Three customers reported it in one week.',
   array['a unit is always drawn on the map of the site it is assigned to', 'the three reported accounts are checked and show correct positions', 'a test covers a customer with two sites whose maps share coordinates'],
   'Helpdesk ticket 48213. All affected customers have more than one site.', 'Unclear whether the position or the site lookup is wrong; the first step is finding out.',
   'The map is a portal screen, but the pattern (only multi-site customers) points at the site lookup in the fleet service, so I routed it to Backend rather than Frontend.', null, null),
  (107, 'is the wrong-building report a map problem or a positioning problem?', 'question', 'medium', 'rejected', 0.52, null, null, null,
   'Oliver asked whether the map or the unit is confused. The answer decides who fixes it.',
   array['someone confirms where the wrong position comes from'],
   '', '', 'I could not tell from the report, so I asked rather than guessing an owner.', 'answered by Devon: site lookup bug, covered by the other ticket', null),

  -- 108 account manager
  (108, 'portal shows the previous account manager after the owner changes in the CRM', 'bug', 'medium', 'sent', 0.83, 'liam', 'pl', 'jira',
   'Changing an account owner in the CRM does not update the account manager shown on the customer''s portal home page. A customer emailed someone who had left the company.',
   array['an owner change in the CRM appears in the portal within an hour', 'accounts whose portal contact is no longer an active employee are listed and corrected', 'if the CRM owner is empty the portal shows the general support contact'],
   '', '',
   'The data comes over the CRM sync, which is an integration owned by Platform. Liam is the usual owner for integration work.', null, null),
  (108, 'show the account manager''s phone number in the portal', 'feature', 'low', 'sent', 0.76, 'maya', 'fe', 'jira',
   'Customers ask for a phone number for their account manager and the portal only shows name and email.',
   array['the account manager card shows a phone number when the CRM has one', 'the card layout does not change when there is no number'],
   '', 'Depends on the sync carrying the phone field.',
   'A small addition to a portal screen, so Frontend.', null, null),

  -- 110 SLA credits
  (110, 'calculate monthly uptime per site from telemetry', 'feature', 'high', 'sent', 0.80, 'kwame', 'da', 'jira',
   'SLA credits depend on uptime per site per month, and today that figure is worked out by hand for each customer after an incident.',
   array['uptime per site per calendar month is available as a table in the warehouse', 'the calculation follows the SLA policy definition', 'figures for the month of the outage on the 14th match finance''s manual numbers for three sample customers'],
   'Credits are per site, not per customer: below 99.5% is 5%, below 99% is 10%, below 95% is 25%.', '',
   'A metric computed from telemetry. Numbers and reports go to Data.', null, null),
  (110, 'produce a list of proposed SLA credits for finance to approve', 'feature', 'high', 'sent', 0.78, 'dev', 'be', 'jira',
   'After an outage finance has no list of which customers are owed a credit or how much.',
   array['for a chosen month, a list shows each affected site, its uptime, the credit tier and the amount', 'finance can approve or remove each line', 'nothing reaches an invoice without approval'],
   'Credits are applied to every affected customer without waiting for a claim. Nadia approves.', '',
   'Touches billing, so Backend by rule. Depends on the uptime table from Data.', null, null),
  (110, 'apply approved SLA credits as credit notes on the next invoice', 'feature', 'medium', 'sent', 0.82, 'dev', 'be', 'jira',
   'Approved credits are currently typed onto invoices by hand.',
   array['an approved credit creates a credit note against the customer''s next invoice', 'the credit note names the month and site it relates to', 'credits appear in the monthly revenue export'],
   'An SLA credit is always a credit note, never a cash refund.', '',
   'Invoice changes are Backend work under the billing rule.', null, null),

  -- 111
  (111, 'run the nightly telemetry rollup in UTC', 'bug', 'high', 'sent', 0.92, 'kwame', 'da', 'jira',
   'The nightly rollup is scheduled in local time and lost the 02:00 to 03:00 bucket on the night the clocks changed.',
   array['the job schedule and its bucket boundaries are in UTC', 'the missing hour is backfilled', 'a test runs the rollup across both clock changes'],
   '', '',
   'Reported by the pipeline owner with the cause already identified. Data owns the telemetry pipeline.', null, null),

  -- 112 PO numbers
  (112, 'store a purchase order number per customer', 'feature', 'high', 'sent', 0.86, 'dev', 'be', 'jira',
   'There is nowhere to record a customer''s purchase order number, so it never reaches the invoice and three customers have refused to pay.',
   array['a PO number can be set on a customer account', 'a PO number can be given a validity period, for customers who issue a new one each quarter', 'finance can edit it without engineering'],
   '', '',
   'Billing data, so Backend. High because invoices are going unpaid.', null, null),
  (112, 'print the purchase order number on invoice PDFs', 'task', 'high', 'sent', 0.90, 'dev', 'be', 'jira',
   'Invoices do not show the customer''s PO number.',
   array['the invoice PDF shows the PO number valid on the invoice date', 'invoices for customers without a PO number are unchanged', 'the three disputed invoices can be reissued with the number'],
   '', '', 'Invoice template change owned by Backend. Depends on the field existing.', null, null),

  -- 113 cert
  (113, 'renew the api.acme.test certificate and automate renewal', 'task', 'high', 'sent', 0.88, 'liam', 'pl', 'jira',
   'The TLS certificate for api.acme.test expires in 14 days and is renewed by hand.',
   array['the certificate is renewed before it expires', 'renewal is automatic from now on', 'an alert fires if any certificate has fewer than 21 days left'],
   'Raised by the uptime monitor.', '',
   'Infrastructure alert, so Platform. High because expiry would take the public API down for every customer integration.', null, null),

  -- 114 support weekly
  (114, 'show RMA status to agents in the helpdesk', 'feature', 'medium', 'sent', 0.83, 'oliver', 'su', 'jira',
   'When a customer asks where their unit is after an RMA, agents have to ask the depot in chat and wait.',
   array['a ticket linked to a unit shows that unit''s current RMA stage and the date it changed', 'stages are: received at depot, being repaired, on its way back', 'agents no longer need to ask the depot for status'],
   'RMA means a unit going back to the depot for repair.', '',
   'A helpdesk change that reads from the fleet service. Oliver builds the helpdesk integrations.', null, null),
  (114, 'remove "hold the power button for 10 seconds" from the portal troubleshooting page', 'bug', 'high', 'sent', 0.91, 'maya', 'fe', 'jira',
   'The portal troubleshooting page tells customers to hold the power button for ten seconds. On current units that is a factory reset, and two customers have wiped their maps.',
   array['the instruction is removed from the portal troubleshooting page', 'the replacement text has been checked by Support', 'no other portal page gives the same instruction'],
   'Support is fixing the macro and the help centre article themselves.', 'Lena asked for this the same day.',
   'Wrong and destructive advice on a portal page. Frontend owns the page; Support cannot edit it.', null, null),
  (114, 'a robot that brings coffee to the support desk', 'feature', 'low', 'rejected', 0.31, null, null, null,
   'Someone asked whether a unit could deliver coffee to the support desk.',
   array['coffee arrives'],
   '', '', 'Almost certainly a joke. Drafted with very low confidence so a person can throw it away.', 'a joke, and Lena already said no', null),
  (114, 'make the unit serial on a ticket a lookup instead of free text', 'feature', 'low', 'sent', 0.66, 'oliver', 'su', 'jira',
   'Agents type the unit serial into a free text field and it is often wrong.',
   array['the serial field suggests matching units as the agent types', 'only real serials can be saved', 'existing tickets keep their current value'],
   'May overlap with the Zendesk sidebar already requested.', '',
   'Close to the sidebar ticket but about the ticket field itself. I was not sure it was separate work, so confidence is below the threshold.', null, null),

  -- 115 demo env
  (115, 'reset the demo environment every night', 'feature', 'medium', 'sent', 0.84, 'liam', 'pl', 'jira',
   'The shared demo account gets renamed, emptied and broken between sales calls.',
   array['the demo account returns to a known set of sites, units and history every night', 'a reset can also be triggered by hand before a call', 'the reset takes less than five minutes'],
   'Sofia lost two sites from the demo just before a call with Brightline.', '',
   'Environment tooling, so Platform.', null, null),
  (115, 'give each salesperson their own demo login', 'task', 'medium', 'sent', 0.75, 'tomas', 'pl', 'jira',
   'Half the company shares one demo password, so nobody knows who changed what.',
   array['the shared demo password is retired', 'each salesperson signs in to the demo with their own account', 'people outside sales and support no longer have access'],
   '', '', 'Sign-in and access go to Platform by rule.', null, null),
  (115, 'make demo data read-only', 'feature', 'low', 'rejected', 0.58, 'liam', 'pl', 'jira',
   'Demo data is edited by accident.',
   array['units and sites in the demo account cannot be renamed or deleted'],
   '', '', 'One way to stop the damage, but sales may need to edit during a demo. I was unsure it was wanted.', 'sales need to pause and rename units live in demos; the nightly reset covers it', null),

  -- 116 webinar
  (116, 'send webinar sign-ups from the website form to HubSpot', 'feature', 'high', 'sent', 0.82, 'liam', 'pl', 'jira',
   'Webinar sign-ups are exported as a spreadsheet by hand, and last time sales received the leads nine days late.',
   array['a sign-up on acme.test/webinar creates or updates the HubSpot contact within five minutes', 'the contact is tagged with the webinar name', 'a failed sync is retried and reported'],
   'The webinar is on the 20th.', '',
   'A website-to-CRM integration. Platform owns integrations, and the date makes it high.', null, null),
  (116, 'keep the existing owner when a webinar sign-up is already a customer', 'task', 'medium', 'sent', 0.79, 'liam', 'pl', 'jira',
   'Last time, existing customers who signed up were assigned to a new sales rep.',
   array['a sign-up from an existing customer contact keeps its current owner', 'only contacts with no owner are assigned'],
   '', '', 'A rule inside the same integration, same owner.', null, null),

  -- 117 contrast
  (117, 'fix contrast on the "charging" and "idle" status chips', 'bug', 'medium', 'sent', 0.90, 'maya', 'fe', 'jira',
   'The charging and idle status chips in the portal fail WCAG AA contrast.',
   array['every status chip meets 4.5:1 contrast for its text', 'the new colours are in the design tokens, not set per component'],
   'From the accessibility audit.', '', 'Visual and accessibility work in the portal is Maya and Frontend.', null, null),
  (117, 'do not rely on colour alone to show unit status', 'feature', 'medium', 'sent', 0.84, 'hugo', 'de', 'jira',
   'Unit status is shown by colour only, which does not work for colour-blind users.',
   array['each status has a distinct icon as well as a colour', 'the status name is always visible or available to a screen reader', 'Design supplies the icon set'],
   '', '', 'Needs new icons before anyone can build it, so I routed it to Design first.', null, null),

  -- 118
  (118, 'rate limit the public API per key', 'feature', 'high', 'sent', 0.93, 'liam', 'pl', 'gh',
   'The public API has no rate limiting. One integration polling every 200 ms raised p95 latency from 80 ms to 1.4 s for all customers.',
   array['each API key has a request limit per minute', 'requests over the limit get a 429 with a Retry-After header', 'limits can be raised per customer', 'the limit is in the API reference'],
   '', '', 'Written by the engineer who owns the public API, with the fix already described. Platform.', null, null),

  -- 119 VAT norway
  (119, 'apply reverse charge to customers outside the EU', 'bug', 'high', 'sent', 0.87, 'dev', 'be', 'jira',
   'Invoices to customers in Norway were issued with Dutch VAT at 21%. Norway is outside the EU, so no Dutch VAT should be charged.',
   array['invoices to customers outside the EU carry 0% VAT and the reverse charge note', 'the tax treatment is decided by the customer''s billing country and VAT status, not typed by hand', 'finance has confirmed the rules with the accountant'],
   'Must be right before the invoice run on the 1st.', '',
   'Tax on invoices is billing, so Backend. High: a named deadline and incorrect tax documents.', null, null),
  (119, 'reissue the two Norwegian invoices with the correct VAT', 'task', 'high', 'sent', 0.83, 'dev', 'be', 'jira',
   'Two invoices have already gone out with the wrong tax.',
   array['both invoices are credited in full', 'corrected invoices are issued and sent', 'Nadia confirms the amounts'],
   '', '', 'Cleanup that follows from the bug. Same owner, separate because it can be done today.', null, null),

  -- 121 password reset
  (121, 'password reset emails are not reaching Microsoft-hosted mailboxes', 'bug', 'high', 'sent', 0.81, 'tomas', 'pl', 'jira',
   'Six customers this week did not receive password reset emails. All use Outlook or Microsoft 365 addresses; Gmail addresses are unaffected.',
   array['a reset email sent to a Microsoft 365 mailbox arrives in the inbox', 'SPF, DKIM and DMARC pass for the sending domain', 'bounces and blocks from the mail provider raise an alert'],
   'Reported by a customer at Medway.', '',
   'Sign-in problems go to Platform by rule. Customers who cannot get in at all makes it high.', null, null),
  (121, 'let support send a customer a sign-in link', 'feature', 'medium', 'sent', 0.69, 'liam', 'pl', 'jira',
   'When a reset email does not arrive, agents have no way to get a customer back into their account.',
   array['an agent can generate a one-time sign-in link for a customer user', 'the link expires after 30 minutes', 'every use is recorded with the agent''s name'],
   '', 'Not asked for directly. Suggested as a fallback while delivery is being fixed.',
   'I inferred this from the situation rather than the words of the request, so confidence is lower.', null, null),

  -- 122 discounts
  (122, 'add a discount field to quotes with approval thresholds', 'feature', 'medium', 'sent', 0.80, 'dev', 'be', 'jira',
   'A salesperson cannot put a discount on a quote without emailing a manager and editing the PDF by hand.',
   array['a discount percentage can be entered on a quote', 'up to 10% needs no approval, above 10% up to 20% needs the sales manager, above 20% needs the CEO', 'a quote cannot be sent while an approval is outstanding', 'a reason is required and stored'],
   'Thresholds are from the price list and discount policy.', '',
   'Pricing changes are routed to Backend by the billing rule.', null, null),
  (122, 'show the discount as a line on the quote PDF', 'task', 'low', 'sent', 0.86, 'dev', 'be', 'jira',
   'The quote PDF has no way to show a discount.',
   array['a discounted quote shows list price, the discount line and the total', 'quotes without a discount look the same as today'],
   '', '', 'Template change in the quote renderer, Backend.', null, null),
  (122, 'ask for discount approval in Slack', 'feature', 'low', 'rejected', 0.61, 'liam', 'pl', 'jira',
   'Approvers do not read email quickly, which delays quotes.',
   array['the approver gets a Slack message with approve and decline buttons', 'the outcome is recorded on the quote'],
   '', 'Sofia said email is fine if this is hard.',
   'An integration, so Platform. The requester marked it optional.', 'email approval is enough for now; revisit once the approval flow exists', null),

  -- 123 active count
  (123, 'use one definition of "active unit" in the dashboard and the export', 'bug', 'medium', 'sent', 0.85, 'kwame', 'da', 'jira',
   'The active robots tile on the operator dashboard and the fleet export disagree for the same day (1,284 against 1,311) because they use different queries.',
   array['both use the definition in the data dictionary', 'for any day the tile and the export give the same count', 'the definition is shown next to the tile'],
   '', '', 'A number that differs between two places. Numbers and reports go to Data.', null, null),
  (123, 'write down what "active unit" means in the data dictionary', 'task', 'low', 'sent', 0.74, 'kwame', 'da', 'jira',
   'There is no agreed written definition of an active unit.',
   array['the data dictionary has an entry for active unit', 'sales and finance have read and agreed it'],
   '', '', 'Needed before the fix can be checked. Data owns the dictionary.', null, null),

  -- 124 Halden QBR
  (124, 'add a supervisor role that can pause and resume units', 'feature', 'high', 'sent', 0.82, 'tomas', 'pl', 'jira',
   'Night shift supervisors at Halden cannot pause a unit because only managers have that permission, and nobody with it is on site at night.',
   array['a role exists between viewer and manager', 'it can pause and resume units and nothing else', 'customer admins can assign it', 'role changes are recorded'],
   'Raised by Halden Logistics in their quarterly review.', '',
   'Roles and permissions go to Platform by rule.', null, null),
  (124, 'let customers choose which day the weekly email is sent', 'feature', 'low', 'sent', 0.79, 'dev', 'be', 'jira',
   'The weekly summary is sent on Monday at 09:00 Amsterdam time. Halden''s week starts on Sunday.',
   array['a customer admin can choose the day and hour of the weekly summary', 'the time follows the customer''s own time zone', 'existing customers keep Monday 09:00 until they change it'],
   '', '', 'Scheduled emails are Backend. Low: an inconvenience, not a blocker.', null, null),
  (124, 'can units be moved between sites from the portal?', 'question', 'high', 'rejected', 0.70, 'callum', null, null,
   'Halden opens a site in Gdansk in six weeks and wants to know whether moving units between sites needs a call to Acme each time.',
   array['Callum has an answer for Halden by Friday', 'if the answer is no, an estimate of what it would take'],
   '', '', 'Callum said he would find out, so this is a question for him rather than a feature yet.', 'answered: possible today from the operator dashboard only; follow-up feature filed directly in Jira', null),
  (124, 'make the portal session length configurable', 'feature', 'low', 'sent', 0.63, 'tomas', 'pl', 'jira',
   'The portal signs users out after 30 minutes, which does not work for a wall screen in a control room.',
   array['a customer admin can set a session length of up to 24 hours', 'the default stays at 30 minutes'],
   'Callum thought a setting might already exist.', 'Check for an existing setting before building anything.',
   'Sessions belong to Platform. Low confidence because it may already be possible.', null, null),
  (124, 'send Halden the written follow-up from the quarterly review', 'task', 'medium', 'sent', null, 'callum', null, 'jira',
   'Sofia promised Halden the four points in writing by Friday.',
   array['Halden receives an email listing the four requests and what happens next for each'],
   '', '', '', null, 'callum'),

  -- 125
  (125, 'fix the flaky TestExportLargeCSV', 'bug', 'medium', 'sent', 0.91, 'dev', 'be', 'gh',
   'TestExportLargeCSV fails about one run in five on CI with "unexpected EOF" and passes locally, so people retry until it goes green.',
   array['the test passes 50 runs in a row on CI', 'the cause is written up in the pull request'],
   '', 'Possibly the temp file being read before the writer is closed.', 'A test in the exports code. Devon owns exports.', null, null),

  -- 126 website
  (126, 'add Brightline and Medway logos to the homepage customer strip', 'task', 'low', 'sent', 0.86, 'hugo', 'de', 'jira',
   'Two customers have given permission for their logos to be used and they are not on the website yet.',
   array['both logos appear in the customer strip', 'they follow the brand guidelines for third-party logos', 'written permission is filed'],
   '', '', 'Website and brand assets belong to Hugo and Design.', null, null),
  (126, 'link the status page from the website footer', 'task', 'low', 'sent', 0.88, 'hugo', 'de', 'jira',
   'Prospects ask about reliability and the public status page is not linked from the website.',
   array['the footer on every page links to the status page'],
   '', '', 'A small website change, same owner.', null, null),

  -- 127 firmware stuck
  (127, 'recover AR-3310 and AR-3312 stuck at "updating firmware 62%"', 'bug', 'high', 'sent', 0.84, 'tomas', 'pl', 'jira',
   'Two of six units at Brightline Foods, Dock B have been stuck on a firmware update for up to 19 hours. Remote restarts from the dashboard did not help.',
   array['both units are running again', 'the customer is told what happened', 'the cause is known before the next firmware rollout'],
   'Helpdesk escalation 49102.', 'Firmware is built by the hardware group, who are not on booth.',
   'Units down at a customer site is a P1. Tomás decides incidents and is the route to the hardware group.', null, null),
  (127, 'pause the firmware rollout until the stuck updates are understood', 'task', 'high', 'sent', 0.67, 'tomas', 'pl', 'jira',
   'Two units at one site failed the same update. Other sites may be next.',
   array['no further units receive this firmware version until the cause is known', 'units already updated are listed and checked'],
   '', 'Not asked for in the escalation; suggested because two failures on one site looks like a pattern.',
   'My inference, not the requester''s words, so it is under the threshold for a person to judge.', null, null);

insert into public.seed_ticket (rn, title, type, prio, status, conf, who, team, dest, problem, ac, context, notes, rationale, reason, added_by) values
  -- 128 dunning
  (128, 'send automatic reminders for overdue invoices', 'feature', 'medium', 'sent', 0.85, 'dev', 'be', 'jira',
   'Finance emails every customer with an overdue invoice by hand each Monday.',
   array['a reminder email is sent when an invoice is 7 days overdue and again at 21 days', 'reminders come from finance@ with Nadia in copy', 'no reminder is sent for an invoice that has been paid or has an open dispute', 'the wording is approved by finance'],
   'Payment terms are 30 days.', 'New customer-facing email text, so Design should review the copy.',
   'Invoices and payment chasing are billing, so Backend by rule.', null, null),
  (128, 'let finance pause payment reminders for a customer', 'feature', 'medium', 'sent', 0.83, 'dev', 'be', 'jira',
   'Some customers should never get an automatic reminder, for example public hospitals that pay at 60 days.',
   array['reminders can be switched off per customer', 'a reason and the person who switched them off are recorded', 'the invoice list shows which customers have reminders paused'],
   '', '', 'Part of the same billing feature, same owner.', null, null),
  (128, 'at 45 days overdue, create a task for the account manager and keep a reminder log', 'feature', 'low', 'sent', 0.74, 'dev', 'be', 'jira',
   'At 45 days finance phones the customer and tells the account manager, and there is no record of what was sent before that.',
   array['at 45 days overdue the account owner gets a task naming the invoice and amount', 'every reminder sent is listed against the invoice with date and recipient'],
   '', 'Two small things in one ticket because the requester described them together. Could be split.',
   'Billing again. I was unsure whether the account manager task belongs in the CRM instead, hence the lower confidence.', null, null),

  -- 129 tab order
  (129, 'fix keyboard tab order in the fleet filters', 'bug', 'medium', 'sent', 0.92, 'aiko', 'fe', 'jira',
   'Keyboard focus in the fleet filters jumps from status to the apply button, then back to site and date.',
   array['focus follows the visual order: status, site, date, apply', 'checked with keyboard only in Chrome, Firefox and Safari'],
   '', '', 'A portal accessibility bug reported by the engineer who will fix it. Frontend.', null, null),
  (129, 'date picker traps keyboard focus', 'bug', 'medium', 'sent', 0.90, 'aiko', 'fe', 'jira',
   'Once focus enters the date picker in the fleet filters it cannot be moved out with the keyboard.',
   array['Tab and Shift+Tab leave the date picker', 'Escape closes it and returns focus to the field', 'the fix is in the shared component, not only on the fleet page'],
   '', '', 'Same report, separate component, so a separate ticket.', null, null),

  -- 130 RMA in portal
  (130, 'show RMA status to customers in the portal', 'feature', 'medium', 'sent', 0.86, 'aiko', 'fe', 'jira',
   'Customers have to contact support to find out where a unit is during a repair, which accounts for about 30 tickets a week.',
   array['a unit that is on an RMA shows its stage on the unit page: received at depot, being repaired, on its way back', 'each stage shows the date it was reached', 'units not on an RMA are unchanged'],
   'Agents already see this in the helpdesk.', 'New customer-facing wording, so Design should check the stage names.',
   'A new element on a portal screen. Portal screens go to Frontend.', null, null),
  (130, 'expose RMA stage and dates through the fleet API', 'task', 'medium', 'sent', 0.80, 'dev', 'be', 'jira',
   'The portal has no endpoint that returns the RMA stage of a unit to a customer user.',
   array['the unit endpoint returns the current RMA stage and stage dates to customer users', 'internal depot notes are never included', 'documented in the API reference'],
   '', '', 'The data lives in the fleet service, which Backend owns. Separate from the screen because the owners differ.', null, null),
  (130, 'email the customer when a repaired unit ships back', 'feature', 'low', 'rejected', 0.57, 'oliver', 'su', 'jira',
   'Customers might also want to be told when a unit is on its way back.',
   array['the customer contact gets an email when the stage changes to on its way back'],
   '', 'Not asked for. Suggested as a natural extension.', 'My own suggestion rather than something in the request.', 'not requested; see whether the portal status is enough first', null),

  -- 131 pilots
  (131, 'let sales extend a pilot from the admin screen', 'feature', 'high', 'sent', 0.82, 'tomas', 'pl', 'jira',
   'Extending a pilot needs an engineer to change the expiry date in the database. Kestrel Pharma''s pilot expires on Friday and they need two more weeks.',
   array['an account owner can extend a pilot by up to 30 days from the customer admin screen', 'the extension, who made it and why are recorded', 'longer extensions need an admin'],
   'A pilot is a paid 60-day trial with up to five units.', 'Kestrel''s date can be changed by hand this week if this does not ship in time.',
   'Account access and expiry are Platform. A named customer and a date this week make it high.', null, null),
  (131, 'warn the account owner before a pilot expires', 'feature', 'medium', 'sent', 0.84, 'liam', 'pl', 'jira',
   'A pilot expiring locks the customer out with no warning to them or to sales.',
   array['the account owner is notified 14 days and 3 days before a pilot expires', 'the customer admin sees the expiry date in the portal'],
   '', '', 'Same area as the extension ticket, split because it can ship on its own.', null, null),
  (131, 'do not lock a customer out the moment a pilot expires', 'feature', 'low', 'rejected', 0.44, null, 'pl', 'jira',
   'Customers are locked out at the instant of expiry.',
   array['an expired pilot keeps read-only access for seven days'],
   '', '', 'Implied by "instead of the customer getting locked out", but I may be reading too much into it.', 'the lockout is deliberate; the warning ticket solves the surprise', null),

  -- 132 SSO
  (132, 'support SAML single sign-on for a customer', 'feature', 'high', 'sent', 0.88, 'tomas', 'pl', 'jira',
   'Medway Hospitals will not renew unless their staff sign in to the portal through their own Okta.',
   array['a customer can be configured with a SAML identity provider', 'users from that customer are sent to their identity provider to sign in', 'password sign-in can be switched off for that customer', 'tested against an Okta developer tenant'],
   'Renewal is in five weeks.', '',
   'Sign-in and SSO go to Platform by rule. A renewal depending on it makes it high.', null, null),
  (132, 'remove portal access when a user is removed from the identity provider', 'feature', 'high', 'sent', 0.78, 'liam', 'pl', 'jira',
   'Medway need people removed from Okta to lose portal access the same day.',
   array['a user deprovisioned in the identity provider cannot sign in to the portal', 'their active sessions end within an hour', 'SCIM or an equivalent is documented for the customer''s IT team'],
   '', 'Whether this needs SCIM or short sessions are enough is an engineering decision.',
   'Platform, as part of the same SSO work. Split because it may need a different mechanism.', null, null),
  (132, 'write the SSO setup guide for customer IT teams', 'task', 'medium', 'sent', 0.73, 'oliver', 'su', 'jira',
   'A customer''s IT team will need instructions for connecting their identity provider.',
   array['a help centre article covers Okta setup step by step', 'it has been followed successfully by someone outside Platform'],
   '', '', 'Help centre articles are owned by Support. Not asked for directly but needed for the feature to be usable.', null, null),
  (132, 'confirm with Medway which identity provider features they require', 'question', 'medium', 'rejected', 0.60, 'sofia', null, null,
   'The request says Okta and same-day removal. It is not clear whether they also expect group-to-role mapping.',
   array['a list of requirements from Medway''s security team'],
   '', '', 'A gap I noticed in the request. Sofia is the account contact.', 'answered by Tomás after a call with Medway IT: no group mapping needed for renewal', null),

  -- 134 backfill
  (134, 'backfill battery_health_pct from January', 'task', 'medium', 'sent', 0.91, 'zanele', 'da', 'jira',
   'The battery health metric exists in the warehouse only from 3 October, so degradation charts are empty for older units.',
   array['battery_health_pct is present for every unit from the date of its first telemetry', 'backfilled values are spot-checked against raw telemetry for ten units', 'the backfill can be rerun safely'],
   '', '', 'A warehouse backfill requested by the analyst who needs it. Data.', null, null),
  (134, 'show a gap instead of a flat line when battery data is missing', 'bug', 'low', 'sent', 0.68, 'zanele', 'da', 'jira',
   'The degradation chart draws missing data as zero.',
   array['periods with no data are shown as a gap', 'the tooltip says there is no data for that period'],
   '', 'Inferred from "so the chart is not empty"; may not be needed once the backfill is done.',
   'A reporting fix, so Data. Below the threshold because the request did not ask for it.', null, null),

  -- 135 retro
  (135, 'alert when a unit has been updating firmware for more than 45 minutes', 'feature', 'high', 'sent', 0.89, 'kwame', 'da', 'jira',
   'During the Brightline incident two units stopped sending heartbeats mid-update and nothing alerted anyone for six hours.',
   array['an alert fires when a unit stays in the updating state for more than 45 minutes', 'it goes to the on-call channel with the unit, site and customer', 'normal updates of up to 25 minutes do not trigger it'],
   'From the incident retro.', '',
   'Kwame said the signal is in the telemetry pipeline, which Data owns.', null, null),
  (135, 'disable the restart button while a unit is updating', 'bug', 'high', 'sent', 0.90, 'maya', 'fe', 'jira',
   'The operator dashboard lets an agent restart a unit in the middle of a firmware update, which made the incident worse.',
   array['the restart button is disabled while a unit is in the updating state', 'a tooltip explains why', 'the API rejects a restart for a unit that is updating'],
   '', 'The API check may need a Backend change as well.', 'Maya took this in the retro. Dashboard UI is Frontend.', null, null),
  (135, 'write down what counts as a P1 and put it in the helpdesk', 'task', 'high', 'sent', 0.81, 'lena', 'su', 'jira',
   'The agent did not know that two of six units down was a P1, so the incident took six hours to reach engineering.',
   array['the on-call runbook states that more than a quarter of a site down is a P1', 'the helpdesk priority field shows the definition next to it', 'every agent has acknowledged it'],
   'The knowledge base entry for P1 should be updated to match.', '', 'Process and helpdesk change. Support owns the helpdesk.', null, null),
  (135, 'create an incident closing message template', 'task', 'medium', 'sent', 0.86, 'lena', 'su', 'jira',
   'The customer was never told the incident was resolved.',
   array['a macro exists for closing an incident: what happened, what was done, what changes', 'it is used for the Brightline incident'],
   '', '', 'Lena said this one is hers. Macros belong to Support.', null, null),
  (135, 'why does a restart during an update leave the unit unusable?', 'question', 'medium', 'rejected', 0.75, 'tomas', 'pl', null,
   'A restart in the middle of a firmware update should not brick a unit.',
   array['the hardware group explains the cause', 'a decision on whether firmware needs to change'],
   '', '', 'Firmware asks become a question for Tomás first, by rule.', 'answered by hardware: bootloader bug, fixed in firmware 4.2.1', null),

  -- 136 unsubscribe
  (136, 'fix the newsletter unsubscribe link', 'bug', 'high', 'sent', 0.94, 'liam', 'pl', 'jira',
   'The unsubscribe link in this month''s newsletter returns a 404. It was sent to 11,000 people and legal requires a working link today.',
   array['the link in the email already sent works', 'unsubscribing removes the address from the list', 'a test checks the unsubscribe URL before each send'],
   '', '', 'A broken route on the website. I sent it to Platform because it is a live fault with a legal deadline, not a design change.', null, null),
  (136, 'honour unsubscribe requests received by reply while the link was broken', 'task', 'high', 'sent', null, 'hugo', 'de', 'jira',
   'People replied to the newsletter asking to be removed because the link did not work.',
   array['every address that asked by reply is unsubscribed', 'each one gets a short confirmation'],
   '', '', '', null, 'hugo'),

  -- 137 currency
  (137, 'invoice customers in the currency of their quote', 'feature', 'high', 'sent', 0.84, 'dev', 'be', 'jira',
   'US customers are quoted in USD and invoiced in EUR. They pay whatever their bank converts, and nearly every payment is short.',
   array['a customer has a billing currency', 'invoices are issued in that currency', 'the revenue export shows the original currency and the EUR value at the invoice date', 'existing customers stay in EUR unless changed'],
   '', 'Needs finance to decide which exchange rate source to use.', 'Invoicing is Backend by the billing rule.', null, null),
  (137, 'add USD bank details to USD invoices', 'task', 'medium', 'sent', 0.77, 'dev', 'be', 'jira',
   'Invoices show only the EUR bank account.',
   array['USD invoices show the USD account details', 'EUR invoices are unchanged'],
   '', '', 'Invoice template, same owner.', null, null),
  (137, 'which exchange rate should the revenue export use?', 'question', 'medium', 'rejected', 0.72, 'nadia', null, null,
   'Reporting USD invoices in EUR needs an agreed rate.',
   array['finance names the rate source and the date it is taken'],
   '', '', 'A decision only finance can make.', 'answered by Nadia: ECB reference rate on the invoice date', null),

  -- 138 maintenance windows
  (138, 'let customer admins set a "no updates" window per site', 'feature', 'medium', 'sent', 0.83, 'aiko', 'fe', 'jira',
   'Customers email support to ask that units are not updated on particular days, for example during an audit.',
   array['a customer admin can add a no-update window to a site with a start and end', 'a window can be at most seven days', 'upcoming windows are listed and can be removed'],
   '', 'The seven day limit is a proposal from the conversation, pending Tomás.', 'A new portal screen, so Frontend.', null, null),
  (138, 'respect no-update windows when scheduling firmware', 'feature', 'medium', 'sent', 0.80, 'dev', 'be', 'jira',
   'The fleet service schedules firmware updates without knowing about customer blackout periods.',
   array['no firmware update starts on a site during a no-update window', 'updates skipped for this reason are rescheduled for after the window'],
   '', '', 'Scheduling lives in the fleet service, Backend.', null, null),
  (138, 'do security updates override a customer''s no-update window?', 'question', 'medium', 'rejected', 0.76, 'tomas', 'pl', null,
   'A customer could block a security fix by setting a window.',
   array['Tomás decides whether security updates ignore the window'],
   '', '', 'Firmware policy question for Tomás, by rule.', 'answered: yes, security updates override it and the customer is told 24 hours ahead', null),

  -- 139 API access
  (139, 'offer a sandbox API key for customer integrations', 'feature', 'high', 'approved', 0.79, 'liam', 'pl', 'jira',
   'Kestrel Pharma want their warehouse management system to send jobs to units directly, and their IT team has asked for a sandbox key.',
   array['a sandbox environment exists with simulated units', 'support can issue a sandbox key to a customer', 'sandbox calls never affect real units'],
   'Sofia promised Kestrel an answer this week.', '', 'Public API and keys are Liam and Platform.', null, null),
  (139, 'publish the job submission endpoints in the API reference', 'task', 'medium', 'approved', 0.75, 'liam', 'pl', 'jira',
   'The API reference does not cover creating jobs, which is what an integration with a warehouse system needs.',
   array['the reference documents creating, cancelling and reading a job', 'it includes an example for a pick-and-deliver job'],
   '', '', 'Documentation for the public API, same owner.', null, null),
  (139, 'reply to Kestrel''s IT contact with what exists today', 'task', 'high', 'approved', null, 'sofia', null, 'jira',
   'Kestrel were told they would hear back this week.',
   array['Kestrel receive the current API reference and a date for the sandbox'],
   '', '', '', null, 'tomas'),

  -- 140 KPI email
  (140, 'send the weekly KPI numbers by email on Monday', 'feature', 'medium', 'sent', 0.87, 'zanele', 'da', 'jira',
   'Leadership gets the weekly KPIs as a screenshot pasted into Slack.',
   array['an email goes to the leadership list every Monday at 08:00', 'it shows active units, uptime, missions and interventions per 1,000 missions with the change on the previous week', 'figures match the KPI dashboard'],
   '', '', 'Scheduled reports are Data. Zanele owns the KPI models.', null, null),
  (140, 'stop counting an incident twice when two agents handle it', 'bug', 'medium', 'sent', 0.88, 'zanele', 'da', 'jira',
   'The interventions metric counts one incident once per agent who touched it.',
   array['an incident counts as one intervention however many agents were involved', 'historic figures are restated', 'the data dictionary entry is updated'],
   '', '', 'A metric definition bug in the reporting models, Data.', null, null),
  (140, 'tell leadership the interventions figure will drop when restated', 'task', 'low', 'sent', null, 'kwame', 'da', 'jira',
   'Restating interventions will make past weeks look better than previously reported.',
   array['a short note goes out with the first corrected report'],
   '', '', '', null, 'kwame'),

  -- 141
  (141, 'upgrade pgx to the patched release for GO-2026-3107', 'task', 'high', 'sent', 0.95, 'callum', 'be', 'gh',
   'govulncheck reports GO-2026-3107 in the pgx version in use.',
   array['pgx is on the latest patch release', 'govulncheck is clean', 'the integration suite passes'],
   '', '', 'A dependency upgrade described precisely by the engineer doing it.', null, null),

  -- 142 CSAT
  (142, 'send a one-question satisfaction survey when a ticket is solved', 'feature', 'medium', 'sent', 0.85, 'oliver', 'su', 'jira',
   'Support has no measure of whether customers are satisfied.',
   array['a solved ticket triggers an email with thumbs up or down and an optional comment', 'tickets marked as spam do not trigger it', 'a customer gets at most one survey a week'],
   '', 'The weekly limit is my addition, to avoid annoying frequent requesters.', 'Helpdesk triggers belong to Support by rule.', null, null),
  (142, 'report satisfaction per agent and per week', 'feature', 'low', 'sent', 0.78, 'zanele', 'da', 'jira',
   'Survey answers need to be seen as a score over time.',
   array['a report shows the percentage of positive answers by week and by agent', 'comments can be read alongside the score'],
   '', '', 'A report, so Data rather than Support.', null, null),
  (142, 'write the survey wording', 'task', 'low', 'sent', 0.71, 'lena', 'su', 'jira',
   'The survey email needs text customers will read.',
   array['the question and the thank-you text are agreed', 'Design has checked the tone'],
   '', '', 'Customer-facing words get a Design look, and Lena approves what customers are told.', null, null),

  -- 143 panic
  (143, 'invoice renderer panics when a customer has no billing address', 'bug', 'high', 'sent', 0.92, 'dev', 'be', 'jira',
   'Rendering an invoice panics at invoice/render.go:212 when the customer has no billing address. All affected customers came through the pilot signup flow.',
   array['an invoice for a customer with no billing address renders or fails with a clear error, never a panic', 'the 14 affected invoices are generated', 'a test covers a customer with no billing address'],
   'From the error tracker: 14 events in an hour.', '', 'A crash in invoicing. Backend and Devon.', null, null),
  (143, 'require a billing address in the pilot signup flow', 'bug', 'medium', 'sent', 0.74, 'aiko', 'fe', 'jira',
   'The pilot signup flow lets a customer be created without a billing address.',
   array['pilot signup cannot be completed without a billing address', 'existing pilot customers without one are listed for sales to fill in'],
   '', '', 'The cause sits upstream in a portal form. I am fairly but not completely sure the form is where it should be enforced.', null, null),

  -- 144 pricing calculator
  (144, 'build a price calculator for the pricing page', 'feature', 'medium', 'needs_review', 0.52, 'hugo', 'de', 'jira',
   'The pricing page gives no way to estimate a monthly price. Competitors offer a calculator.',
   array['a visitor chooses a number of units and sites and sees a monthly price', 'prices come from the price list, not from numbers typed into the page', 'volume tiers apply at 10 and 50 units'],
   'Price tiers are in the price list and discount policy.', 'Blocked on whether the 50+ tier may be shown publicly.',
   'A website feature, which normally means Hugo and Design, but it needs real engineering and I do not know who builds website features. The tiers also depend on an unanswered question.', null, null),
  (144, 'pass the calculator choices into the demo form', 'feature', 'low', 'needs_review', 0.64, 'hugo', 'de', 'jira',
   'After seeing a price, the visitor should be able to book a demo without re-entering the numbers.',
   array['the book a demo button opens the form with units and sites filled in', 'the values reach the CRM with the lead'],
   '', '', 'Follows the calculator, same uncertain owner.', null, null),
  (144, 'can the 50+ unit price tier be shown publicly?', 'question', 'medium', 'approved', 0.81, 'sofia', null, null,
   'Marketing does not know whether sales want the largest volume discount on the public website.',
   array['sales confirm which tiers may be shown'],
   '', '', 'Only sales can answer this. Questions do not get a destination.', null, null),

  -- 145 invoice zip
  (145, 'download all invoices and credit notes for a date range as a zip', 'feature', 'high', 'approved', 0.86, 'dev', 'be', 'jira',
   'The auditors need every invoice and credit note for the year as PDFs. Last year 2,300 were downloaded one at a time.',
   array['finance can choose a date range and receive a zip of every invoice and credit note PDF in it', 'a full year completes without timing out', 'the zip includes a CSV index of its contents'],
   'Year end is close.', 'Likely a background job with a download link, like the large exports ticket.',
   'Invoice exports stay with Backend, and Devon owns exports.', null, null),
  (145, 'name invoice PDFs with the invoice number and customer name', 'task', 'low', 'approved', 0.83, 'dev', 'be', 'jira',
   'Invoice PDFs are named with an internal id.',
   array['files are named like 2026-00412_Halden-Logistics.pdf', 'characters that are unsafe in file names are replaced'],
   '', 'Nadia said this would be nice to have.', 'Marked low because the requester called it nice to have.', null, null),
  (145, 'check last year''s audit export for anything else the auditors asked for', 'question', 'low', 'draft', 0.59, 'nadia', null, null,
   'The request covers PDFs. Auditors often also ask for a ledger extract.',
   array['Nadia confirms whether PDFs alone are enough'],
   '', '', 'A guess that there may be more to this; left as a draft.', null, null),

  -- 146 dock 4
  (146, 'find out why units stop at dock 4 at Brightline every afternoon', 'bug', 'high', 'needs_review', 0.45, null, 'be', 'jira',
   'Units at Brightline stop at dock 4 at about 15:00 each day and need someone to press the button. The customer is unhappy and their renewal is next month.',
   array['the cause of the stops is identified from telemetry for the last two weeks', 'the customer is given an explanation', 'a follow-up ticket exists for the fix if it is on our side'],
   '', 'Could be a bug, the site Wi-Fi, an obstacle or a schedule clash. I cannot tell from the request.',
   'I do not know whether this is software, network or the site itself, so I do not know who owns it. Backend is a guess based on the fleet service holding the logs.', null, null),
  (146, 'pull dock 4 stop events from telemetry for Brightline', 'task', 'high', 'needs_review', 0.62, 'kwame', 'da', 'jira',
   'Nobody has looked at what the units report when they stop.',
   array['a list of every stop at dock 4 in the last 14 days with time, unit, stop reason and signal strength'],
   '', '', 'Reading telemetry is Data work and is the first step whoever ends up owning the fix.', null, null),
  (146, 'tell Brightline we are investigating', 'task', 'medium', 'needs_review', null, 'sofia', null, null,
   'The customer is annoyed and has heard nothing.',
   array['Brightline get a message today saying it is being looked at and when they will hear more'],
   '', '', '', null, 'lena'),

  -- 147
  (147, 'replace the disconnected phone number in the portal support widget', 'bug', 'medium', 'sent', 0.89, 'oliver', 'su', 'jira',
   'The support widget in the portal shows a UK phone number that was disconnected last month.',
   array['the widget shows the number from the contact page', 'the number is read from one setting so it cannot drift again'],
   '', '', 'The support widget is owned by the Support team by rule.', null, null),

  -- 148 planning transcript
  (148, 'add an activity timeline to the unit page', 'feature', 'high', 'needs_review', 0.66, 'aiko', 'fe', 'jira',
   'Customers want to see what a unit did: missions completed, stops and the reason for each. The events exist in the fleet service but there is no screen.',
   array['the unit page has a timeline of missions and stops for a chosen day', 'each stop shows its reason', 'a daily summary gives totals'],
   'The biggest ask from customers according to sales.', '',
   'A portal screen, so Frontend. Under the threshold because the scope is large and was only sketched in the meeting.', null, null),
  (148, 'does the fleet API accept a list of units for pause and resume?', 'question', 'medium', 'needs_review', 0.69, 'dev', 'be', null,
   'Bulk pause in the portal depends on whether the API can take many units in one call. Nobody in the meeting knew.',
   array['Backend confirms whether a bulk endpoint exists, and what it would take if not'],
   '', '', 'Maya said someone should find out first. The fleet API is Backend.', null, null),
  (148, 'pause and resume several units at once', 'feature', 'medium', 'draft', 0.58, 'aiko', 'fe', 'jira',
   'A customer with 80 units has to pause them one at a time for a fire drill.',
   array['units can be multi-selected on the fleet page', 'pause and resume apply to the whole selection', 'the result reports any unit that could not be paused'],
   '', 'Waiting on the bulk endpoint question.', 'Held as a draft until the API question is answered.', null, null),
  (148, 'make the site map usable on a phone', 'feature', 'low', 'rejected', 0.55, null, 'fe', 'jira',
   'The site map is too small to use on a phone.',
   array['the map can be pinched and panned on a phone'],
   '', '', 'Maya said mobile is next quarter but to write it down.', 'parked: mobile is on next quarter''s plan and will be scoped there', null),
  (148, 'replace the three portal table implementations with one component', 'task', 'medium', 'approved', 0.82, 'aiko', 'fe', 'jira',
   'The portal has three different tables, each with its own sorting behaviour.',
   array['one table component is used on the fleet, sites and users pages', 'sorting, empty and loading states behave the same on all three'],
   '', '', 'Tech debt Aiko raised herself. Frontend.', null, null),
  (148, 'guide new customers from empty portal pages', 'feature', 'medium', 'needs_review', 0.67, null, 'de', 'jira',
   'A new customer sees a blank page that says "no units" and nothing about what to do next.',
   array['each empty page explains what will appear there and offers the next step', 'Design supplies the wording and layout'],
   '', '', 'Needs design and copy before a build, so I sent it to Design, but Maya raised it and may want it in Frontend.', null, null),
  (148, 'can customers already rename their units?', 'question', 'low', 'draft', 0.73, 'maya', 'fe', null,
   'Sofia asked whether customers can give units their own names. Maya thought they already can.',
   array['someone checks and tells Sofia'],
   '', '', 'A quick check rather than work.', null, null),

  -- 149
  (149, 'add an index on telemetry_events (site_id, occurred_at)', 'task', 'medium', 'approved', 0.93, 'kwame', 'da', 'jira',
   'The missions-by-site query behind the KPI dashboard takes more than 40 seconds because it scans the whole telemetry_events table.',
   array['the query returns in under two seconds', 'ingest throughput is measured before and after and has not dropped by more than 5%', 'the index is created without locking writes'],
   '', '', 'A warehouse change requested by an analyst. Kwame owns the telemetry tables.', null, null),

  -- 150 paging
  (150, 'add a "page on-call" button to P1 tickets in the helpdesk', 'feature', 'high', 'needs_review', 0.65, 'oliver', 'su', 'jira',
   'To reach the on-call engineer an agent asks in Slack and hopes someone sees it.',
   array['a P1 ticket has a page on-call button', 'the agent must give a reason', 'the page includes a link to the ticket', 'the button is not available on other priorities'],
   '', 'Assumes PagerDuty; Lena was not sure.',
   'A helpdesk change, so Support, but it triggers on-call, which is Platform. I am not certain which team should own it.', null, null),
  (150, 'add a P1 checklist to the helpdesk ticket form', 'feature', 'medium', 'needs_review', 0.70, 'oliver', 'su', 'jira',
   'Agents set priority inconsistently because the definition of a P1 is not in front of them.',
   array['choosing priority shows three yes or no questions taken from the P1 definition', 'answering yes to any sets the ticket to P1'],
   'Lena confirmed the form belongs to Support.', '', 'Support owns the ticket form.', null, null),
  (150, 'confirm the paging tool and who may trigger a page', 'question', 'medium', 'approved', 0.84, 'tomas', 'pl', null,
   'The request assumes PagerDuty and that any agent can page for a P1.',
   array['Tomás confirms the tool', 'Tomás confirms which roles can page'],
   '', '', 'Tomás set up on-call and decides what counts as an incident.', null, null),

  -- 151 audit log
  (151, 'record administrative actions in an audit log', 'feature', 'high', 'sent', 0.87, 'tomas', 'pl', 'jira',
   'The portal does not record who changed a role, paused a unit or exported data. Medway''s security questionnaire asks for this.',
   array['role changes, pause and resume, exports and sign-in configuration changes are recorded with user, time and target', 'entries cannot be edited or deleted', 'entries are kept for at least 12 months'],
   'Needed for the same renewal as SSO.', '', 'Audit logs go to Platform by rule.', null, null),
  (151, 'let customer admins view and export their audit log', 'feature', 'medium', 'sent', 0.80, 'aiko', 'fe', 'jira',
   'Customers cannot see a record of administrative actions on their own account.',
   array['a customer admin can view the audit log filtered by date, user and action', 'it can be exported as CSV'],
   '', '', 'The screen is portal work. Split from the recording because the owners differ.', null, null),
  (151, 'answer the audit logging section of Medway''s security questionnaire', 'task', 'medium', 'sent', null, 'tomas', 'pl', 'jira',
   'The questionnaire has to be returned with the renewal.',
   array['the logging section is answered with what exists and what ships before renewal'],
   '', '', '', null, 'tomas'),

  -- 152 fonts
  (152, 'check font rendering on the operator dashboard on Windows', 'bug', 'low', 'needs_review', 0.41, null, 'fe', 'jira',
   'Text on the operator dashboard looks thin and jagged on a Windows laptop compared with a Mac.',
   array['the dashboard is compared on Windows and macOS at the same zoom', 'if a font is failing to load on Windows it is fixed'],
   '', 'May simply be how Windows renders the font.',
   'I cannot tell whether this is a fault or a normal platform difference, and there is no screenshot.', null, null),

  -- 153 renewals
  (153, 'remind the account owner 60 days before a contract ends', 'feature', 'medium', 'needs_review', 0.60, 'liam', 'pl', 'jira',
   'The Halden renewal was nearly missed because nobody noticed the contract ended in three weeks.',
   array['the account owner gets a reminder 60 days and 30 days before a contract end date', 'the reminder names the customer, end date and contract value'],
   '', 'This might be a CRM workflow rather than something to build.',
   'Could be done inside the CRM with no engineering at all. I routed it to Platform because they own the CRM sync, with low confidence.', null, null),
  (153, 'show upcoming renewals in one place', 'feature', 'low', 'needs_review', 0.54, 'zanele', 'da', 'jira',
   'There is no view of which contracts end soon.',
   array['a report lists contracts ending in the next 90 days with owner and value'],
   '', '', 'A report, so Data, although "somewhere" was not specific.', null, null),
  (153, 'where are contract end dates recorded today?', 'question', 'medium', 'needs_review', 0.72, 'sofia', null, null,
   'Both tickets depend on contract end dates existing in a system.',
   array['Sofia confirms whether end dates are in the CRM for every customer'],
   '', '', 'I could not find this in the knowledge base.', null, null),

  -- 154 refunds
  (154, 'let support issue credit notes up to a limit', 'feature', 'medium', 'approved', 0.81, 'dev', 'be', 'jira',
   'Every refund request goes to finance, including very small ones.',
   array['a support agent can issue a credit note of up to 250 euros against an invoice', 'a reason is required', 'the limit is a setting finance can change'],
   'Refunds are issued as credit notes.', '', 'Refunds go to Backend by the billing rule.', null, null),
  (154, 'require finance approval for credit notes above the limit', 'feature', 'medium', 'approved', 0.79, 'dev', 'be', 'jira',
   'Larger credit notes still need finance to approve them.',
   array['a credit note above the limit waits for approval from finance', 'the agent is told when it is approved or declined'],
   '', '', 'Same feature, split so the small-refund path can ship first.', null, null),
  (154, 'list support-issued credit notes in the month end report', 'task', 'low', 'approved', 0.77, 'dev', 'be', 'jira',
   'Finance needs to see every credit note support has issued.',
   array['the month end report has a section for credit notes issued by support with agent and reason'],
   '', '', 'Revenue export change, Devon.', null, null),

  -- 155 activity PDF
  (155, 'produce a weekly activity report for one unit as a PDF', 'feature', 'high', 'needs_review', 0.57, null, 'da', 'jira',
   'Medway need a PDF of everything one unit did in a given week for an infection control audit, by the 12th.',
   array['for a unit and a week, a PDF lists where it went, when it was cleaned and every stop', 'it can be produced by support on request'],
   'A named customer with a date less than two weeks away.', 'A one-off extract by hand may be enough to meet the date.',
   'Reports go to Data, but a PDF for a customer is unusual for them and overlaps with the activity timeline being planned for the portal.', null, null),
  (155, 'do we record when a unit was cleaned?', 'question', 'high', 'needs_review', 0.63, 'kwame', 'da', null,
   'The report needs cleaning times and it is not clear the fleet service has them.',
   array['Data confirms whether cleaning events exist in telemetry'],
   '', '', 'If the data does not exist the report cannot be built as asked.', null, null),
  (155, 'give Medway a manual extract for the audit week', 'task', 'high', 'draft', 0.50, 'oliver', 'su', null,
   'The audit date may arrive before any report feature exists.',
   array['Medway receive the week''s activity for the unit in some form before the 12th'],
   '', '', 'A fallback I am suggesting, not something that was asked for.', null, null),

  -- 156 website refresh (still drafting)
  (156, 'update the product page to the current model', 'task', 'high', 'draft', 0.78, 'hugo', 'de', 'jira',
   'The product page still shows the previous unit model.',
   array['photos, specifications and the model name match the current unit'],
   'LogiMAT is in seven weeks.', '', 'Website content, Hugo and Design.', null, null),
  (156, 'cut the "book a demo" form down to the fields sales need', 'task', 'medium', 'draft', 0.70, 'hugo', 'de', 'jira',
   'The demo form asks for 11 fields and few people complete it.',
   array['the form asks for no more than five fields', 'sales agree which five'],
   '', '', 'Website change. Which fields to keep needs sales.', null, null),
  (156, 'stop the homepage video playing sound automatically', 'bug', 'medium', 'draft', 0.88, 'hugo', 'de', 'jira',
   'The homepage video starts with sound.',
   array['the video starts muted', 'a visible control turns sound on'],
   '', '', 'Clear and small.', null, null),

  -- 157 NULL in csv
  (157, 'write empty fields instead of "NULL" in the fleet export', 'bug', 'medium', 'approved', 0.92, 'dev', 'be', 'jira',
   'The fleet export writes the text NULL for empty site names, which breaks the finance import.',
   array['empty values are written as empty fields in every column', 'a test covers a unit with no site'],
   '', '', 'Exports are Devon and Backend.', null, null),
  (157, 'switch the fleet export to UTF-8 with a byte order mark', 'task', 'low', 'rejected', 0.49, 'dev', 'be', 'jira',
   'Excel may misread accented characters in the export.',
   array['the export opens in Excel with accented names intact'],
   '', '', 'Kwame said he was not sure about this one, and neither am I.', 'no reports of broken characters; a BOM would break the finance import script', null),

  -- 158 safety
  (158, 'AR-2764 did not stop for automatic doors at Medway ward 6', 'bug', 'high', 'needs_review', 0.68, 'tomas', 'pl', 'jira',
   'A nurse reports that unit AR-2764 did not stop for the automatic doors on ward 6 and bumped a meal trolley with a person behind it. Nobody was hurt. All four units on the ward are paused.',
   array['the units on ward 6 stay paused until the cause is known', 'telemetry and sensor logs for AR-2764 at the time of the event are preserved', 'the cause is identified', 'Medway are told the outcome'],
   'Safety reports are always high priority.', 'This may need the hardware group.',
   'A unit behaving unsafely around people is a high priority bug by rule. Tomás decides incidents, but I cannot tell whether this is navigation software, a sensor fault or the door, so I want a person to confirm the owner.', null, null),
  (158, 'preserve logs for AR-2764 before they rotate', 'task', 'high', 'approved', 0.90, 'kwame', 'da', 'jira',
   'Raw sensor logs are kept for 72 hours.',
   array['all telemetry and sensor logs for AR-2764 for the day of the event are copied somewhere permanent'],
   '', '', 'Time-critical and clearly Data. Whatever the cause turns out to be, this is needed.', null, null),
  (158, 'call the ward manager at Medway', 'task', 'high', 'approved', null, 'lena', 'su', null,
   'The customer should hear from a person today.',
   array['Lena has spoken to the ward manager', 'the next update time is agreed'],
   '', '', '', null, 'lena'),

  -- 162 webhooks
  (162, 'retry failed webhooks with exponential backoff', 'bug', 'high', 'needs_review', 0.88, 'liam', 'pl', 'jira',
   'A failing customer endpoint is retried every five seconds without limit. Kestrel received 17,000 requests overnight.',
   array['retries back off exponentially up to a maximum interval', 'retries stop after a fixed number of attempts', 'the schedule is in the API reference'],
   '', '', 'Webhooks are Liam and Platform. Confidence is high; it is waiting only because nobody has looked yet.', null, null),
  (162, 'disable a webhook after repeated failures and email the customer', 'feature', 'medium', 'needs_review', 0.69, 'liam', 'pl', 'jira',
   'A dead endpoint keeps receiving traffic until somebody notices.',
   array['a webhook is disabled after N consecutive failures', 'the customer admin is emailed with the reason and how to re-enable it'],
   '', 'N is not specified.', 'Same owner. The email is customer-facing text, and N is left open.', null, null),

  -- 164 jingle (discarded request)
  (164, 'play a sound when a unit arrives at its destination', 'feature', 'low', 'rejected', 0.38, null, null, null,
   'A single-unit customer asked whether the unit can play a jingle when it arrives at the counter.',
   array['a customer can choose an arrival sound'],
   '', '', 'Sounds are firmware, and firmware asks should be questions. I am not confident this is worth anyone''s time.', 'not something we will build; Oliver replied to the customer', null),

  -- ================= Northwind Studio =================
  -- 201 timesheets
  (201, 'remind people on Friday afternoon when their timesheet is short', 'feature', 'medium', 'sent', 0.84, 'mateo', 'nwweb', 'nwlin',
   'Timesheets are regularly incomplete and Priya chases people by hand every Friday.',
   array['anyone with fewer than 30 hours logged for the week gets a Slack reminder at 16:00 on Friday', 'people on leave are skipped'],
   '', '', 'An automation against the time tracking tool. Web is the only team that builds things.', null, null),
  (201, 'send Priya a Monday summary of incomplete timesheets', 'feature', 'low', 'sent', 0.80, 'mateo', 'nwweb', 'nwlin',
   'Priya does not know on Monday who still has a short week.',
   array['a message on Monday at 09:00 lists everyone under 30 hours for the previous week'],
   '', '', 'Second half of the same automation.', null, null),

  -- 202 Fjord
  (202, 'block tracking scripts on the Fjord Coffee site until consent is given', 'bug', 'high', 'sent', 0.89, 'ingrid', 'nwweb', 'nwlin',
   'On the Fjord Coffee site the Facebook pixel still fires after a visitor rejects cookies.',
   array['no marketing or analytics script loads before consent', 'rejecting cookies keeps them off on later pages', 'checked with the browser network tab on a clean profile'],
   'A live client site with a compliance problem.', '', 'Live client sites go to Web and are high when visitors are affected.', null, null),
  (202, 'resize and lazy-load the photos on the Fjord menu page', 'task', 'medium', 'sent', 0.86, 'mateo', 'nwweb', 'nwlin',
   'The Fjord menu page loads about 60 full-size product photos and is slow on phones.',
   array['images are served at the size they are displayed', 'images below the fold load as the visitor scrolls', 'the page scores at least 85 for mobile performance'],
   '', '', 'Performance work on a live site, Web.', null, null),
  (202, 'add a speed check to the release checklist', 'task', 'low', 'sent', 0.75, 'ingrid', 'nwweb', 'nwlin',
   'Nothing stops a site getting slow again after launch.',
   array['the release checklist includes a mobile performance check with a minimum score'],
   '', 'Ingrid called this a nice to have.', 'Process change owned by the Web lead.', null, null),

  -- 203
  (203, 'update the studio address on invoice and proposal templates', 'task', 'high', 'sent', 0.90, 'hannah', 'nwde', 'nwlin',
   'Invoices and proposals still show the old Storgata address.',
   array['both templates show Brenneriveien 9, 0182 Oslo', 'the website footer and email signatures are checked as well', 'done before the invoice run on the 1st'],
   '', '', 'Templates go to Design by rule.', null, null),

  -- 204 preview links
  (204, 'give every branch a password-protected preview URL', 'feature', 'medium', 'sent', 0.91, 'mateo', 'nwweb', 'nwlin',
   'Staging is behind the VPN, so clients review work from screenshots sent by email.',
   array['every pushed branch gets its own preview URL', 'the URL is protected by a per-project password', 'previews are removed when the branch is deleted'],
   '', '', 'Deploy tooling, written by the developer who will build it.', null, null),
  (204, 'add a comment widget to preview links', 'feature', 'low', 'rejected', 0.62, 'mateo', 'nwweb', 'nwlin',
   'Clients could leave feedback directly on the preview.',
   array['a client can pin a comment to a point on the page'],
   '', 'Described as a bonus.', 'Optional in the request itself.', 'bonus item; clients already send feedback through the shared board', null),

  -- 205 handover
  (205, 'create a standard handover pack template', 'task', 'medium', 'sent', 0.83, 'hannah', 'nwde', 'nwlin',
   'Handover documents differ from project to project, and the last client received no logins.',
   array['one template covers logins, hosting details, how to edit content and who to call', 'it lives with the other document templates', 'the next handover uses it'],
   'A handover is delivered together with a recorded walkthrough.', '', 'Document templates go to Design by rule.', null, null),

  -- 206 Lumen kickoff
  (206, 'find out whether Opus Dental allows online booking from an external site', 'question', 'high', 'rejected', 0.78, 'ingrid', 'nwweb', null,
   'Lumen Dental want the new site to book directly into Opus Dental. It is not known whether Opus offers an API or embed.',
   array['Ingrid confirms what Opus Dental supports and what it costs'],
   '', '', 'Decides the shape of the booking work, so it comes first.', 'answered: Opus offers an embeddable booking widget, no API; build ticket added', null),
  (206, 'build a clinic page template with hours and a map', 'feature', 'medium', 'sent', 0.87, 'mateo', 'nwweb', 'nwlin',
   'Lumen Dental now have three clinics and the old site only shows one.',
   array['each clinic has its own page with address, opening hours, phone number and a map', 'adding a fourth clinic needs no developer'],
   'Launch is before the new clinic opens on the 3rd.', '', 'A standard build task for Web.', null, null),
  (206, 'set up Norwegian and English versions of the Lumen site', 'feature', 'medium', 'sent', 0.82, 'mateo', 'nwweb', 'nwlin',
   'Many of Lumen''s patients are not Norwegian speakers.',
   array['every page exists in Norwegian and English', 'a language switch is on every page', 'missing English text falls back to Norwegian rather than a blank'],
   'The client supplies the English text.', '', 'Build work for Web.', null, null),
  (206, 'embed the Opus Dental booking widget on the Lumen site', 'feature', 'high', 'sent', null, 'mateo', 'nwweb', 'nwlin',
   'Patients phone the front desk to book.',
   array['each clinic page has a booking button that opens the Opus widget for that clinic', 'it works on a phone'],
   '', '', '', null, 'ingrid'),
  (206, 'get Lumen to first place on Google', 'feature', 'low', 'rejected', 0.33, null, null, null,
   'The client asked to be first on Google.',
   array['Lumen Dental ranks first for dentist searches in Oslo'],
   '', '', 'Hannah already told the client nobody can promise this. Drafted with low confidence so it is not lost.', 'cannot be promised; SEO basics are part of the build anyway', null),

  -- 207 retainer
  (207, 'warn when a retainer client reaches 80% of their days', 'feature', 'high', 'sent', 0.85, 'mateo', 'nwweb', 'nwlin',
   'Fjord used their whole retainer by the 18th and nobody noticed until invoicing, so four days went unbilled.',
   array['when logged time for a retainer client reaches 80% of the month''s studio days, Priya and the account manager get a Slack message', 'a second message is sent at 100%'],
   'A retainer is a fixed number of studio days each month.', '', 'An automation, so Web. High because it has already cost money.', null, null),
  (207, 'show retainer usage per client for the current month', 'feature', 'low', 'sent', 0.72, 'mateo', 'nwweb', 'nwlin',
   'There is no place to see how much of each retainer has been used.',
   array['a simple page lists each retainer client with days used and days remaining'],
   '', 'Not asked for directly.', 'A likely follow-up, under the threshold because it is my suggestion.', null, null),

  -- 208 spam
  (208, 'stop bot submissions on the studio contact form', 'bug', 'high', 'sent', 0.88, 'ingrid', 'nwweb', 'nwlin',
   'The studio contact form received 340 spam submissions in a week and real enquiries are being missed.',
   array['automated submissions are rejected without a visible challenge for people', 'a week after release spam is below ten submissions'],
   '', 'A honeypot field plus a time check is usually enough.', 'The studio site is a live site, so Web.', null, null),
  (208, 'post new contact form enquiries to #new-business', 'feature', 'medium', 'sent', 0.84, 'mateo', 'nwweb', 'nwlin',
   'Enquiries go to one inbox.',
   array['each real enquiry is posted to #new-business with name, company and message', 'the email to Ingrid still arrives'],
   '', '', 'Small integration on the same form.', null, null),

  -- 209 case study
  (209, 'design a case study page template', 'feature', 'medium', 'approved', 0.80, 'hannah', 'nwde', 'nwlin',
   'The studio site has no template for a case study, and Fjord Coffee have agreed to one.',
   array['a template with headline result, the brief, what was done and a client quote', 'it works for a project with no numbers to share'],
   'Fjord are happy to share that online orders rose 38%.', 'Client-facing copy needs a second pair of eyes before it ships.', 'Case studies go to Design by rule.', null, null),
  (209, 'build the Fjord Coffee case study page', 'task', 'low', 'draft', 0.76, 'mateo', 'nwweb', 'nwlin',
   'Once the template exists it has to be built and filled in.',
   array['the page is live with Hannah''s text', 'Fjord have approved it in writing'],
   '', '', 'Build work that follows the design.', null, null),

  -- 210 new client setup
  (210, 'create a new-client checklist automatically when a statement of work is signed', 'feature', 'medium', 'needs_review', 0.71, null, 'nwops', 'nwlin',
   'Setting up a new client takes about a week because the steps are done by whoever remembers.',
   array['signing a statement of work creates a checklist with every setup step and an owner for each', 'Priya can see which clients have open steps'],
   '', '', 'An operations process. I routed it to Ops but did not name an owner.', null, null),
  (210, 'one intake form for client assets and logins', 'feature', 'medium', 'approved', 0.82, 'hannah', 'nwde', 'nwlin',
   'Brand assets and hosting logins arrive piecemeal by email and hold up the start.',
   array['a single form collects logo files, fonts, brand guidelines and hosting logins', 'logins go into the password manager, not into email'],
   '', '', 'A client-facing form, so Design, with the account manager as owner.', null, null),
  (210, 'create the Slack channel, drive folder and Linear project automatically', 'feature', 'low', 'needs_review', 0.46, 'mateo', 'nwweb', 'nwlin',
   'Three tools are set up by hand for every new client.',
   array['one action creates the channel, folder and project with the standard names'],
   '', 'Priya said a checklist alone would already help.', 'I do not know which of these tools can be automated from here, so this may be much bigger than it sounds.', null, null),

  -- 211
  (211, 'patch the forms plugin to 4.8.2 on all six client sites', 'task', 'high', 'sent', 0.94, 'mateo', 'nwweb', 'nwlin',
   'The forms plugin below 4.8.2 allows unauthenticated file upload and is installed on six client sites.',
   array['all six sites run 4.8.2 or later', 'upload directories are checked for unexpected files', 'affected clients are told if anything is found'],
   '', '', 'Security patch on live client sites, described by the developer.', null, null),

  -- 212 Lumen changes
  (212, 'add Christmas opening hours to the three Lumen clinic pages', 'task', 'medium', 'approved', 0.86, 'mateo', 'nwweb', 'nwlin',
   'Lumen Dental want holiday opening hours shown on each clinic page.',
   array['each clinic page shows its own holiday hours from Hannah''s spreadsheet', 'normal hours return automatically after the holiday'],
   '', '', 'Content change on a live client site, Web.', null, null),
  (212, 'is a "book now" button on every page within Lumen''s scope?', 'question', 'medium', 'needs_review', 0.58, 'hannah', 'nwops', null,
   'Lumen asked for a booking button at the top of every page. Hannah thinks it was not in the original scope.',
   array['Hannah checks the statement of work', 'if it is out of scope the client is given a price before any work starts'],
   '', '', 'Out-of-scope asks become a question for the account manager first, by rule.', null, null),

  -- 214 accessibility
  (214, 'run a WCAG 2.1 AA audit on the Lumen Dental site', 'task', 'high', 'approved', 0.85, 'ingrid', 'nwweb', 'nwlin',
   'The Lumen site is a healthcare site in Norway, where WCAG 2.1 AA is a legal requirement, and it has not been checked.',
   array['every template is tested with keyboard only and with a screen reader', 'contrast is checked on every colour pair', 'findings are listed with severity'],
   'Must happen before launch.', '', 'Quality work on a client site before it goes live, Web.', null, null),
  (214, 'make the Lumen booking form accessible', 'bug', 'high', 'approved', 0.77, 'mateo', 'nwweb', 'nwlin',
   'The booking form was called out as the highest risk part of the site.',
   array['every field has a label a screen reader announces', 'errors are announced and linked to their field', 'the form can be completed with the keyboard alone'],
   '', 'The embedded Opus widget may not be fixable by us.', 'Web. Some of this depends on a third-party widget.', null, null),
  (214, 'publish an accessibility statement for Lumen', 'task', 'medium', 'draft', 0.64, 'hannah', 'nwde', 'nwlin',
   'Norwegian public-facing healthcare sites are expected to publish an accessibility statement.',
   array['a statement page exists in Norwegian and English', 'it lists known issues from the audit'],
   '', '', 'Not in the request. I believe it is required but am not certain it applies to a private clinic.', null, null),

  -- 216 proposal PDF
  (216, 'proposal PDF export drops the last page', 'bug', 'high', 'needs_review', 0.60, null, 'nwde', 'nwlin',
   'A proposal exported as PDF for Vinter Outdoor was missing its final page, the one with the price. It has happened twice.',
   array['an exported proposal has the same number of pages as the on-screen version', 'the Vinter proposal is re-exported and sent'],
   '', '', 'Proposals belong to Design, but this is a fault in the export tool and I do not know who maintains it.', null, null),
  (216, 'keep proposal PDFs under 10 MB', 'task', 'medium', 'needs_review', 0.66, 'hannah', 'nwde', 'nwlin',
   'The exported proposal was 48 MB and was rejected by the client''s mail server.',
   array['images in the proposal template are compressed on export', 'a typical proposal is under 10 MB'],
   '', '', 'A template change, Design.', null, null);

-- Work out ids, people and times for every staged ticket.
--   created_at  booth drafts a minute or so after the request (or after the last chat message);
--               tickets added by hand come later.
--   span        how long the ticket took to reach its final state: up to about 40 hours, and
--               never more than 80% of the time that has passed since, so nothing is in the future.
--   lead        the owner/admin who reviews for that team; other is a second admin.
create table public.seed_t as
with base as (
  select t.*, r.id as request_id, r.organisation_id as org_id,
         greatest(r.created_at, coalesce((select max(m.created_at) from public.request_messages m where m.request_id = r.id), r.created_at))
           + make_interval(secs => 45 + public.seed_h('r' || t.rn) % 240) as drafted_at,
         public.seed_h('t' || t.ord) as h
  from public.seed_ticket t
  join public.requests r on r.id = public.seed_uuid('50000000', t.rn)
), timed as (
  select b.*,
         case when b.added_by is null then b.drafted_at
              else b.drafted_at + least(make_interval(mins => 20 + b.h % 400), (now() - b.drafted_at) * 0.5) end as created_at
  from base b
)
select t.*,
       public.seed_uuid('60000000', 100 + t.ord) as id,
       least(make_interval(mins => 25 + public.seed_h('s' || t.ord) % 2400), (now() - t.created_at) * 0.8) as span,
       public.seed_id(case
         when t.org_id = public.seed_id('nw') then case when t.team = 'nwweb' then 'ingrid' else 'priya' end
         when t.h % 6 = 0 then (array['callum','maya','tomas','lena'])[1 + t.h % 4]
         when t.team in ('fe', 'de') then 'maya'
         when t.team = 'pl' then 'tomas'
         when t.team = 'su' then 'lena'
         when t.team = 'be' then 'callum'
         when t.team = 'da' then (array['callum','tomas'])[1 + t.h % 2]
         else (array['callum','maya','lena','tomas'])[1 + t.h % 4] end) as lead,
       public.seed_id(case
         when t.org_id = public.seed_id('nw') then (array['priya','ingrid'])[1 + t.h % 2]
         else (array['callum','maya','callum','tomas'])[1 + t.h % 4] end) as other
from timed t;

insert into public.tickets (
  id, organisation_id, request_id, title, type, priority, problem, acceptance_criteria, context, notes,
  assignee_id, team_id, destination_connection_id, confidence, rationale, status,
  approved_by, sent_by, sent_at, created_at
)
select t.id, t.org_id, t.request_id, t.title, t.type, t.prio, t.problem, t.ac, t.context, t.notes,
       public.seed_id(t.who), public.seed_id(t.team), public.seed_id(t.dest), t.conf, t.rationale, t.status,
       case when t.status in ('approved', 'sent') then t.lead end,
       -- usually the approver also sends; sometimes another admin clears the queue
       case when t.status = 'sent' then case when t.h % 10 < 6 then t.lead else t.other end end,
       case when t.status = 'sent' then t.created_at + t.span end,
       t.created_at
from public.seed_t t;

-- About two thirds of sent tickets have their link back from the destination; the rest are
-- still "link pending". Keys count up in the order tickets were sent, with gaps.
update public.tickets tk set
  external_key = case s.provider
    when 'jira'   then 'ACME-' || (131 + 3 * s.k + s.h % 2)
    when 'github' then 'fleet#' || (412 + 7 * s.k)
    else 'NW-' || (18 + 2 * s.k + s.h % 2) end,
  external_url = case s.provider
    when 'jira'   then 'https://acme.atlassian.net/browse/ACME-' || (131 + 3 * s.k + s.h % 2)
    when 'github' then 'https://github.com/acme-robotics/fleet/issues/' || (412 + 7 * s.k)
    else 'https://linear.app/northwind/issue/NW-' || (18 + 2 * s.k + s.h % 2) || '/'
         || trim(both '-' from regexp_replace(lower(s.title), '[^a-z0-9]+', '-', 'g')) end
from (
  select t.id, t.h, t.ord, t.title, c.provider,
         row_number() over (partition by t.dest order by t.created_at + t.span, t.ord) as k
  from public.seed_t t
  join public.connections c on c.id = public.seed_id(t.dest)
  where t.status = 'sent'
) s
where tk.id = s.id and public.seed_h('z' || s.ord) % 3 <> 0;

-- ---------- more ticket events ----------
-- Every ticket gets a trail that explains its status: created (by booth unless added by hand),
-- sometimes edited or reassigned during review, then approved / rejected / sent.
insert into public.ticket_events (id, ticket_id, actor_id, kind, payload, created_at)
select public.seed_uuid('70000000', 100 + row_number() over (order by e.ord, e.step)), e.ticket_id, e.actor_id, e.kind, e.payload, e.at
from (
  select t.ord, 1 as step, t.id as ticket_id, public.seed_id(t.added_by) as actor_id, 'created' as kind, '{}'::jsonb as payload, t.created_at as at
  from public.seed_t t
  union all
  select t.ord, 2, t.id, t.lead, 'edited',
         jsonb_build_object('fields', (array[
           '["priority"]', '["title"]', '["problem","acceptance_criteria"]', '["acceptance_criteria"]',
           '["type","priority"]', '["notes"]', '["context","acceptance_criteria"]'
         ])[1 + public.seed_h('f' || t.ord) % 7]::jsonb),
         t.created_at + t.span * 0.35
  from public.seed_t t
  where t.added_by is null
    and public.seed_h('e' || t.ord) % 100 < case t.status when 'draft' then 0 when 'needs_review' then 22 else 40 end
  union all
  select t.ord, 3, t.id, t.other, 'reassigned',
         jsonb_build_object('fields', case when t.h % 3 = 0 then '["team_id","assignee_id"]'::jsonb else '["assignee_id"]'::jsonb end),
         t.created_at + t.span * 0.55
  from public.seed_t t
  where t.who is not null and t.status in ('approved', 'sent') and public.seed_h('a' || t.ord) % 100 < 24
  union all
  select t.ord, 4, t.id, t.lead, 'approved', '{}'::jsonb, t.created_at + t.span * 0.8
  from public.seed_t t where t.status in ('approved', 'sent')
  union all
  select t.ord, 5, t.id, t.lead, 'rejected', jsonb_build_object('reason', t.reason), t.created_at + t.span * 0.8
  from public.seed_t t where t.status = 'rejected'
  union all
  select t.ord, 6, t.id, case when t.h % 10 < 6 then t.lead else t.other end, 'sent',
         jsonb_build_object('destination', c.provider), t.created_at + t.span
  from public.seed_t t join public.connections c on c.id = public.seed_id(t.dest)
  where t.status = 'sent'
) e;

-- ---------- more invites ----------
-- Tokens are 'seedtoken' + a zero padded number (48 characters, like real ones).
insert into public.organisation_invites (id, organisation_id, email, role, token, invited_by, accepted_at, expires_at, created_at)
select public.seed_uuid('80000000', 100 + v.n), public.seed_id(v.org), v.email, v.role, 'seedtoken' || lpad((100 + v.n)::text, 39, '0'),
       public.seed_id(v.inviter), now() - v.accepted_ago, now() - v.created_ago + interval '7 days', now() - v.created_ago
from (values
  -- accepted
  (1,  'acme', 'tomas@booth.test',  'admin',  'callum', interval '57 days',  interval '56 days'),
  (2,  'acme', 'liam@booth.test',   'member', 'tomas',  interval '47 days',  interval '46 days'),
  (3,  'acme', 'hugo@booth.test',   'member', 'maya',   interval '46 days',  interval '45 days'),
  (4,  'acme', 'aiko@booth.test',   'member', 'maya',   interval '22 days',  interval '21 days'),
  (5,  'acme', 'zanele@booth.test', 'member', 'tomas',  interval '17 days',  interval '16 days'),
  (6,  'nw',   'ingrid@booth.test', 'admin',  'priya',  interval '29 days',  interval '28 days'),
  (7,  'nw',   'hannah@booth.test', 'member', 'priya',  interval '25 days',  interval '24 days'),
  -- expired, never accepted
  (8,  'acme', 'pete.contractor@booth.test', 'member', 'tomas',  interval '31 days', null),
  (9,  'acme', 'yuki@booth.test',            'admin',  'maya',   interval '19 days', null),
  (10, 'nw',   'sara.freelance@booth.test',  'member', 'priya',  interval '15 days', null),
  -- pending
  (11, 'acme', 'farah@booth.test',  'member', 'lena',   interval '3 days',   null),
  (12, 'acme', 'diego@booth.test',  'member', 'tomas',  interval '5 hours',  null),
  (13, 'nw',   'erik@booth.test',   'member', 'ingrid', interval '2 days',   null)
) as v(n, org, email, role, inviter, created_ago, accepted_ago);

-- ---------- more notifications ----------
-- Membership news. Request and ticket notifications follow in their own insert below.
insert into public.notifications (id, user_id, type, description, read, archived, created_at)
select public.seed_uuid('90000000', 100 + row_number() over (order by v.n)), public.seed_id(v.who), 'org-invite', v.description, v.read, v.archived, now() - v.age
from (values
  (1,  'callum', 'Lena Fischer accepted your invite to Acme Robotics',        true,  true,  interval '58 days'),
  (2,  'callum', 'Sofia Rossi accepted your invite to Acme Robotics',         true,  true,  interval '58 days'),
  (3,  'callum', 'Tomás Herrera accepted your invite to Acme Robotics',       true,  true,  interval '56 days'),
  (4,  'callum', 'Maya Chen invited Nadia Haddad to Acme Robotics',           true,  true,  interval '51 days'),
  (5,  'callum', 'Tomás Herrera invited Kwame Mensah to Acme Robotics',       true,  true,  interval '55 days'),
  (6,  'callum', 'Lena Fischer invited Oliver Bennett to Acme Robotics',      true,  false, interval '48 days'),
  (7,  'callum', 'Tomás Herrera invited Liam O''Connor to Acme Robotics',     true,  false, interval '46 days'),
  (8,  'callum', 'Maya Chen invited Hugo Lefèvre to Acme Robotics',           true,  false, interval '45 days'),
  (9,  'callum', 'Hannah Kim joined Northwind Studio',                        true,  false, interval '24 days'),
  (10, 'callum', 'Maya Chen invited Aiko Tanaka to Acme Robotics',            true,  false, interval '22 days'),
  (11, 'callum', 'Ingrid Solberg added you to the Web team in Northwind Studio', true, false, interval '18 days'),
  (12, 'callum', 'Tomás Herrera invited Zanele Dlamini to Acme Robotics',     true,  false, interval '17 days'),
  (13, 'callum', 'Maya Chen''s invite to yuki@booth.test expired',            false, false, interval '12 days'),
  (14, 'callum', 'Lena Fischer invited farah@booth.test to Acme Robotics',    false, false, interval '3 days'),
  (15, 'callum', 'Maya Chen added a new member to Acme Robotics',             false, false, interval '2 days'),
  (16, 'callum', 'Tomás Herrera invited diego@booth.test to Acme Robotics',   false, false, interval '5 hours'),

  (21, 'maya', 'Callum Burgoyne made you an admin of Acme Robotics',          true,  true,  interval '55 days'),
  (22, 'maya', 'Callum Burgoyne added you to the Frontend team',              true,  true,  interval '49 days'),
  (23, 'maya', 'Nadia Haddad accepted your invite to Acme Robotics',          true,  true,  interval '51 days'),
  (24, 'maya', 'Tomás Herrera invited Kwame Mensah to Acme Robotics',         true,  true,  interval '55 days'),
  (25, 'maya', 'Lena Fischer invited Oliver Bennett to Acme Robotics',        true,  false, interval '48 days'),
  (26, 'maya', 'Tomás Herrera invited Liam O''Connor to Acme Robotics',       true,  false, interval '46 days'),
  (27, 'maya', 'Hugo Lefèvre accepted your invite to Acme Robotics',          true,  false, interval '45 days'),
  (28, 'maya', 'Hugo Lefèvre joined the Design team',                         true,  false, interval '44 days'),
  (29, 'maya', 'Tomás Herrera''s invite to pete.contractor@booth.test expired', true, false, interval '24 days'),
  (30, 'maya', 'Aiko Tanaka accepted your invite to Acme Robotics',           true,  false, interval '21 days'),
  (31, 'maya', 'Aiko Tanaka joined the Frontend team',                        true,  false, interval '21 days'),
  (32, 'maya', 'Tomás Herrera invited Zanele Dlamini to Acme Robotics',       false, false, interval '17 days'),
  (33, 'maya', 'Your invite to yuki@booth.test expired',                      false, false, interval '12 days'),
  (34, 'maya', 'Your invite to jo@booth.test expired',                        false, false, interval '1 day'),
  (35, 'maya', 'Callum Burgoyne invited sam@booth.test to Acme Robotics as an admin', false, false, interval '1 day'),

  (41, 'dev', 'Callum Burgoyne added you to Acme Robotics',                   true,  true,  interval '50 days'),
  (42, 'dev', 'Callum Burgoyne added you to the Backend team',                true,  true,  interval '50 days'),
  (43, 'dev', 'Nadia Haddad joined Acme Robotics',                            true,  true,  interval '49 days'),
  (44, 'dev', 'Oliver Bennett joined Acme Robotics',                          true,  true,  interval '48 days'),
  (45, 'dev', 'Tomás Herrera added Liam O''Connor to the Platform team',      true,  false, interval '46 days'),
  (46, 'dev', 'Liam O''Connor joined Acme Robotics',                          true,  false, interval '46 days'),
  (47, 'dev', 'Lena Fischer added Oliver Bennett to the Support team',        true,  false, interval '48 days'),
  (48, 'dev', 'Hugo Lefèvre joined Acme Robotics',                            true,  false, interval '45 days'),
  (49, 'dev', 'Hugo Lefèvre joined the Design team',                          true,  false, interval '44 days'),
  (50, 'dev', 'Aiko Tanaka joined Acme Robotics',                             true,  false, interval '21 days'),
  (51, 'dev', 'Zanele Dlamini joined Acme Robotics',                          false, false, interval '16 days'),
  (52, 'dev', 'Lena Fischer invited farah@booth.test to Acme Robotics',       false, false, interval '3 days'),
  (53, 'dev', 'A new member joined Acme Robotics',                            false, false, interval '2 days'),
  (54, 'dev', 'Tomás Herrera invited diego@booth.test to Acme Robotics',      false, false, interval '5 hours'),

  (61, 'priya', 'Ingrid Solberg accepted your invite to Northwind Studio',    true,  true,  interval '28 days'),
  (62, 'priya', 'Ingrid Solberg invited Mateo Silva to Northwind Studio',     true,  true,  interval '28 days'),
  (63, 'priya', 'Mateo Silva joined Northwind Studio',                        true,  true,  interval '27 days 20 hours'),
  (64, 'priya', 'Ingrid Solberg created the Web team',                        true,  false, interval '27 days'),
  (65, 'priya', 'Hannah Kim accepted your invite to Northwind Studio',        true,  false, interval '24 days'),
  (66, 'priya', 'Hannah Kim joined the Ops team',                             true,  false, interval '24 days'),
  (67, 'priya', 'Ingrid Solberg created the Design team',                     true,  false, interval '24 days'),
  (68, 'priya', 'Callum Burgoyne accepted your invite to Northwind Studio',   true,  false, interval '20 days'),
  (69, 'priya', 'Ingrid Solberg added Callum Burgoyne to the Web team',       true,  false, interval '18 days'),
  (70, 'priya', 'Ingrid Solberg added you to the Design team',                true,  false, interval '18 days'),
  (71, 'priya', 'Your invite to sara.freelance@booth.test expired',           false, false, interval '8 days'),
  (72, 'priya', 'Ingrid Solberg invited erik@booth.test to Northwind Studio', false, false, interval '2 days'),
  (73, 'priya', 'Your invite to Acme Robotics expires in 6 days',             false, false, interval '1 hour')
) as v(n, who, description, read, archived, age);

-- ---------- request and ticket notifications ----------
-- The types added by 20261126000002_notification_types.sql. A separate insert with its own id
-- range (201 up) so the ids of the rows above never move. The ticket-sent text is what the
-- backend writes when a ticket is sent (see notifyTicketSent in backend/internal/api/notifications.go).
insert into public.notifications (id, user_id, type, description, read, archived, created_at)
select public.seed_uuid('90000000', 200 + v.n), public.seed_id(v.who), v.type, v.description, v.read, v.archived, now() - v.age
from (values
  (1,  'callum', 'ticket-sent',         'Your request “Halden Logistics quarterly review call” was sent to Jira',        true,  false, interval '24 days'),
  (2,  'callum', 'ticket-sent',         'Your request “a standard handover pack” was sent to Linear',                    true,  false, interval '11 days'),
  (3,  'callum', 'request-ready',       '“API access for Kestrel''s warehouse system” is approved and ready to send',     false, false, interval '2 days'),
  (4,  'callum', 'ticket-needs-review', '2 tickets on “dashboard on mobile and slow exports” need your review',          false, false, interval '2 hours'),

  (5,  'maya',   'ticket-sent',         'Your request “status chips fail contrast” was sent to Jira',                    true,  false, interval '30 days'),
  (6,  'maya',   'request-ready',       '“let support issue small refunds” is approved and ready to send',               false, false, interval '1 day'),
  (7,  'maya',   'ticket-needs-review', '3 tickets on “portal planning: what goes in next month” need your review',      false, false, interval '6 hours'),

  (8,  'dev',    'ticket-sent',         'Your request “staging database password is on the wiki” was sent to Jira',      true,  false, interval '40 days'),
  (9,  'dev',    'ticket-sent',         'Your request “panic in invoice renderer” was sent to Jira',                     true,  false, interval '6 days'),
  (10, 'dev',    'ticket-needs-review', 'booth drafted a ticket for your request “dark mode for the operator dashboard”; it is waiting for review', true, false, interval '4 days'),
  (11, 'dev',    'ticket-sent',         'Your request “march invoices: vat number and footer” was sent to Jira',         false, false, interval '3 hours')
) as v(n, who, type, description, read, archived, age);

-- ---------- last-updated times ----------
-- Everything above was inserted just now, so updated_at is "now" everywhere. Give requests and
-- tickets a believable last-updated time (lists are ordered by it). The updated_at triggers
-- would overwrite the value, so they are switched off for these two statements.
alter table public.requests disable trigger requests_set_updated_at;
alter table public.tickets  disable trigger tickets_set_updated_at;

update public.tickets t set updated_at = coalesce(
  (select max(e.created_at) from public.ticket_events e where e.ticket_id = t.id), t.created_at);
update public.requests r set updated_at = greatest(
  r.created_at,
  coalesce((select max(t.updated_at) from public.tickets t where t.request_id = r.id), r.created_at),
  coalesce((select max(m.created_at) from public.request_messages m where m.request_id = r.id), r.created_at));
-- Discarded requests were thrown away a little after they came in.
update public.requests r set updated_at = r.updated_at + make_interval(mins => 4 + public.seed_h(r.id::text) % 50)
where r.status = 'discarded' and r.id <> '50000000-0000-4000-8000-000000000005';

alter table public.requests enable trigger requests_set_updated_at;
alter table public.tickets  enable trigger tickets_set_updated_at;

-- ---------- ticket numbers ----------
-- The tickets_assign_number trigger numbered tickets in the order this file inserted them:
-- the small core first, then the expanded demo data, which is mostly older. Renumber them
-- oldest first so ACM-1 is the first ticket Acme ever had, exactly as the migration's
-- backfill would. Counters don't change (still one number per ticket, no gaps).
-- tickets_keep_number forbids changing a number, so it is switched off for this.
alter table public.tickets disable trigger tickets_keep_number;
alter table public.tickets disable trigger tickets_set_updated_at;
update public.tickets set number = number + 1000000;  -- out of the way, so the unique key never collides mid-update
update public.tickets t set number = n.rn
from (
  select id, row_number() over (partition by organisation_id order by created_at, id) as rn
  from public.tickets
) n
where t.id = n.id;
alter table public.tickets enable trigger tickets_set_updated_at;
alter table public.tickets enable trigger tickets_keep_number;

-- ---------- tidy up the staging objects ----------
drop table public.seed_t, public.seed_ticket, public.seed_message, public.seed_request, public.seed_knowledge, public.seed_key;
drop function public.seed_id(text);
drop function public.seed_h(text);
drop function public.seed_uuid(text, bigint);
