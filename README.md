# booth

booth is a full-stack internal ticketing system app I am building, using React/TypeScript (frontend) and Go (backend). The app will be AI powered, targeted at teams with varying technical knowledge, to assist in translating non-technical requests into technical solutions.

## Installation and Setup

### Prerequisites

- Docker (running)
- Node 22+ (for the Supabase CLI)
- Go 1.25+ only if you want to run the backend tests outside Docker

### First run

```bash
npm install        # installs the pinned Supabase CLI
npm run setup      # generates a local signing key, starts local Supabase, writes the .env.local files
docker compose up  # API on http://localhost:8080, app on http://localhost:5173
```

`npm run setup` applies everything in `supabase/migrations/` and then `supabase/seed.sql`. It writes `backend/.env.local` and `frontend/.env.local` (both gitignored) from the running stack, and `docker compose up` loads them. After the first run, `docker compose up` is all you need while the Supabase stack is running.

The compose services use the host network (Linux), so they reach Supabase on `127.0.0.1` exactly as the browser does. The API checks each token's issuer against `SUPABASE_URL`, so the two must match.

| Service | URL |
|---|---|
| App | http://localhost:5173 |
| API | http://localhost:8080/v1 |
| Supabase API (auth) | http://127.0.0.1:58321 |
| Postgres | `postgresql://postgres:postgres@127.0.0.1:58322/postgres` |
| Supabase Studio | http://127.0.0.1:58323 |
| Mailpit (local email) | http://127.0.0.1:58324 |

### Seed logins

Every seeded user has the password `password`.

| Email | Who | Organisations |
|---|---|---|
| callum@booth.test | Callum Burgoyne | Acme Robotics (owner), Northwind Studio (member) |
| maya@booth.test | Maya Chen | Acme Robotics (admin) |
| dev@booth.test | Devon Okafor | Acme Robotics (member, Backend team) |
| priya@booth.test | Priya Natarajan | Northwind Studio (owner); has a pending invite to Acme |
| newbie@booth.test | no name yet (opens the profile setup popup) | Acme Robotics (member) |

Acme Robotics has requests, tickets, connections, knowledge and invites in every state. Rows use fixed ids, listed at the top of `supabase/seed.sql`. Nobody in the seed has a profile picture, so everyone shows initials.

### Ticket keys

Every ticket has a uuid primary key and, like Linear, a human key: the organisation's prefix and a number that counts up per organisation (`ACM-142`). The number is assigned by the `tickets_assign_number` trigger from `organisations.ticket_counter`, is never reused and never changes. The key is computed when read, so when an owner or admin changes the prefix (settings → organisation) every key is shown with the new one. New organisations get the first three letters of their name (`Acme Robotics` → `ACM`); a prefix is 2 to 5 uppercase letters or digits, starting with a letter.

- Ticket DTOs carry `number` and `key`; organisations carry `ticket_prefix` and `next_ticket_number`.
- `GET /v1/organisations/{orgID}/tickets?q=acm-12` matches titles and keys (`12` alone finds ticket 12).
- `GET /v1/organisations/{orgID}/tickets/by-key/{key}` returns one ticket by its key, 404 if there is none. The command palette uses it: type a key to jump to the ticket.

A key from the destination (Jira's `ACME-375`) is a different thing. It is stored in `external_key`, and the app always shows it labelled with the tool ("in jira ACME-375") as the link out.

### Profile pictures

Pictures are stored in Supabase Storage, in the public `avatars` bucket (2 MB, png/jpeg/webp). Storage policies let a signed-in user write, replace and delete only objects under a folder named with their own user id (`avatars/{userId}/...`); anyone can read. The app crops a picked or dropped picture to a 256px square in the browser, uploads it as `avatars/{userId}/avatar-{timestamp}.webp`, saves the public URL with `PATCH /v1/profile`, then deletes the previous file. `PATCH /v1/profile` only accepts `avatar_url` values under `${SUPABASE_URL}/storage/v1/object/public/avatars/{your user id}/` (422 otherwise); `null` or `""` removes the picture. Without one, initials are shown.

### Commands

| Command | What it does |
|---|---|
| `docker compose up` | Run the API and the web app against the local stack |
| `npm run setup` | First-time setup: signing key, local Supabase, env files |
| `npm run db:start` / `npm run db:stop` | Start or stop local Supabase |
| `npm run db:reset` | Re-apply every migration and the seed (wipes local data) |
| `npm run env` | Rewrite `backend/.env.local` and `frontend/.env.local` |
| `npm run keys` | Generate `supabase/signing_key.json` if it is missing |
| `npm run test:backend` | Go tests, including integration tests against the seeded local database |
| `npm run db:push-remote` | Apply pending migrations to the live project (see below) |

Without `TEST_DATABASE_URL` (plain `go test ./...`), the integration tests are skipped.

### How auth works locally

The backend verifies Supabase access tokens against the project's JWKS and only accepts ES256/RS256. The local stack is configured with its own ES256 signing key (`supabase/signing_key.json`, generated by `npm run keys`, never committed), so local tokens are verified through exactly the same code path as live ones. Regenerating the key signs everyone out locally.

### Schema changes

The repo is the source of truth for the schema.

```bash
npx supabase migration new <name>   # creates supabase/migrations/<timestamp>_<name>.sql
npm run db:reset                    # apply it locally, with the seed
npm run test:backend
```

Every table in `public` has row level security enabled with no policies. The Supabase REST API therefore exposes nothing, and the Go backend (which connects as the table owner) is the only way to the data. The live `DATABASE_URL` must use the `postgres` role for the same reason. The one thing the browser talks to directly is Storage, for profile pictures (see above).

### Before the first push to the live project

`supabase/migrations/20261126000000_baseline.sql` describes the tables that already exist on the live project. It was written by hand, because the live schema could not be read at the time. Before anything is pushed:

```bash
npx supabase login
npx supabase link --project-ref <project ref>
npx supabase db pull --remote                 # the real schema
npx supabase db pull --remote --schema auth   # catches the trigger on auth.users
```

1. Reconcile the baseline file with what was pulled (the pulled schema wins), keep the result as `20261126000000_baseline.sql`, and delete the auto-named pull files.
2. Mark the baseline as already applied on the live project, so it is never executed there:
   ```bash
   npx supabase migration repair --remote --status applied 20261126000000
   ```
3. Check, then push:
   ```bash
   npx supabase migration list --remote
   npx supabase db push --remote --dry-run
   npm run db:push-remote
   ```
