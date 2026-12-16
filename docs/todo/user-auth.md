# User accounts, email verification and cloud sync

Goal: users can register with email (verified), sign in, and have all their
saved data (settings, best scores) stored in a cloud database and synced across
every device they sign in on. Signed-out use keeps working exactly as today.

## Stack

Vercel has no first-party auth or email product, so the pieces come from the
Vercel Marketplace (billed through Vercel, env vars injected automatically) plus
one library.

| Need | Choice | Why |
|---|---|---|
| Database | **Neon Postgres** (Vercel Marketplace) | Injects `DATABASE_URL`, can branch a database per preview deployment, generous free tier |
| Auth | **Better Auth** (library inside the app) | Email + password with required verification, password reset and rate limiting built in; free; users live in our own database |
| Verification email | **Resend** (Vercel Marketplace) | Free for 3,000 emails/month; **needs a domain we own** to send from |
| Database access | Drizzle ORM + `@neondatabase/serverless` | Works well in Vercel Functions; Better Auth can generate its schema for it |

All server code is ordinary Next.js Route Handlers, which Vercel runs as
Functions.

## Why this is easier than it looks

Every piece of saved data already goes through
[app/lib/stored-value.ts](../../app/lib/stored-value.ts). Nothing else in `app/`
touches `localStorage`, and every key starts with `brain-dumbell:` (settings
like `brain-dumbell:corsi-settings`, best scores like
`brain-dumbell:stroop-best:…`). Sync can live in that one file; the ~25
exercises barely change.

## Data model

Better Auth's own tables (`user`, `session`, `account`, `verification`,
`rateLimit`), plus one table for saved data:

```sql
user_data (
  user_id    text  references user(id) on delete cascade,
  key        text,          -- the same "brain-dumbell:…" key as localStorage
  value      jsonb,
  policy     text,          -- 'latest' | 'max' | 'min'
  updated_at timestamptz,   -- when the device changed it (decides which edit wins)
  synced_at  timestamptz,   -- server time (cursor for fetching only what changed)
  primary key (user_id, key)
)
```

Conflict rules between devices:

- **Settings** (`latest`): the most recent edit wins.
- **Best scores** (`max` / `min`): the better score always wins, so a phone
  that was offline can't overwrite a better score from the laptop.

## Phases

Each phase is its own commit. Phases 1–2 give working accounts; 3–4 add sync.

### 0. Setup (manual, in dashboards)

- [ ] Vercel dashboard → Storage → add Neon to the project.
- [ ] Add Resend and verify the sending domain (add its DNS records).
- [ ] Add env vars `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `EMAIL_FROM`
      (`RESEND_API_KEY` and `DATABASE_URL` come from the integrations).
- [ ] `vercel env pull .env.local`

### 1. Database and auth backend

- [ ] `app/lib/db/`: Drizzle schema and client. Migrations generated with
      `drizzle-kit` and run manually, not on every deploy.
- [ ] `app/lib/auth.ts`: Better Auth config
  - email + password, verification required before sign-in
  - `sendVerificationEmail` and `sendResetPassword` via Resend
  - auto sign-in after clicking the verification link
  - rate limits stored in the database (in-memory limits don't work across
    serverless Functions)
  - `trustedOrigins` covering preview URLs
- [ ] `app/api/auth/[...all]/route.ts`: auth endpoints.
- [ ] `app/lib/auth-client.ts`: client-side `authClient` and `useSession`.

### 2. Auth pages and header

- [ ] Pages: `/sign-up`, `/sign-in`, `/verify-email` ("check your inbox" with a
      resend button), `/forgot-password`, `/reset-password`.
- [ ] `SiteHeader` shows "Sign in", or an account menu when signed in. It reads
      the session in the browser with `useSession()`, so with
      `cacheComponents` on every exercise page stays static.

### 3. Make the storage layer sync-ready (`stored-value.ts`)

- [ ] Every write records a change time and the key's conflict policy, kept in
      a `brain-dumbell:__sync` entry.
- [ ] `recordBest` registers `max` / `min` for its key.
- [ ] Move Schulte, Corsi and Stroop off direct `readNumber` / `writeNumber`
      onto `recordBest`, so every best score has a direction. Stroop's
      baseline stays `latest`.
- [ ] Shared registry of open stores, so data arriving from the server updates
      screens already open in the same tab (the `storage` event only fires in
      other tabs).
- [ ] One pure `merge(local, remote)` function shared by browser and server,
      unit-tested.

### 4. Sync API and client

- [ ] `app/api/sync/route.ts`
  - **GET** `?since=<cursor>` returns this user's rows changed since then.
  - **POST** saves a batch of changes using the conflict rules.
  - Checks the session on every request; accepts only `brain-dumbell:` keys;
    caps each value at ~8 KB and each request at 500 entries.
- [ ] `SyncProvider` client component in `layout.tsx`
  - On sign-in: download everything, merge with local data (including scores
    saved before the account existed), upload whatever is newer locally.
  - After that: upload changes 2 s after they happen and when the tab is
    hidden or closed (`fetch` with `keepalive`); download on page load and
    when the tab regains focus.
- [ ] Signed-out visitors: unchanged, data stays on the device.

### 5. Account page

- [ ] `/account`: email address, change password, sign out, **delete account**
      (removes the user and all their data).
- [ ] On sign-out, clear `brain-dumbell:*` from the device so the next person
      doesn't see the data or sync it into their own account.

### 6. Testing and release

- [ ] Vitest tests for merge rules, the storage layer and the sync client
      (mocked `fetch`).
- [ ] End-to-end on a preview deployment with its own Neon branch: sign up →
      verification email → sign in on two browsers → play on one → score
      appears on the other.

## Cost

$0 at current scale: Neon free tier, Resend 100 emails/day, Better Auth is
free, Functions fit the Hobby plan.

## Open question: sending domain

Verification emails to arbitrary users must come from a domain we own. Resend's
shared test address only delivers to the account owner's inbox, and a
`*.vercel.app` address can't be used. Without a domain, the alternative is
**Clerk** (also on the Vercel Marketplace), which sends verification emails
itself. Data would still live in Neon, but users would live in Clerk, with
costs past its free tier.
