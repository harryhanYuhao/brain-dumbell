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

- [x] Vercel dashboard → Storage → add Neon to the project.
- [x] Add Resend and verify the sending domain (add its DNS records).
- [x] Add env vars `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `EMAIL_FROM`,
      `RESEND_API_KEY` (`DATABASE_URL` comes from the Neon integration).
- [x] `vercel env pull .env.local`

### 1. Database and auth backend

- [x] `app/lib/db/`: Drizzle schema and client. Migrations generated with
      `drizzle-kit` and run manually, not on every deploy.
- [x] `app/lib/auth.ts`: Better Auth config
  - email + password, verification required before sign-in
  - `sendVerificationEmail` and `sendResetPassword` via Resend
  - auto sign-in after clicking the verification link
  - rate limits stored in the database (in-memory limits don't work across
    serverless Functions)
  - `trustedOrigins` covering preview URLs
- [x] `app/api/auth/[...all]/route.ts`: auth endpoints.
- [x] `app/lib/auth-client.ts`: client-side `authClient` and `useSession`.

### 2. Auth pages and header

- [x] Pages in `app/(auth)/`: `/sign-up`, `/sign-in`, `/forgot-password`,
      `/reset-password`, `/email-verified`. Instead of a `/verify-email` page,
      the forms switch to "check your inbox" (with a resend button), which keeps
      email addresses out of URLs that analytics record.
- [x] `SiteHeader` shows "Sign in", or the user's name (linking to `/account`)
      and "Sign out". It reads the session in the browser with `useSession()`,
      so with `cacheComponents` on every exercise page stays static.

### 3. Make the storage layer sync-ready

- [x] `app/lib/sync-policy.ts` (shared by browser and server): `policyFor(key)`
      derives the conflict rule from the key name (`-best:` keys are `max`,
      or `min` for Schulte, Go/No-Go, Pairs, Time Sense and Trails; everything
      else `latest`), and `shouldReplace()` applies it. Deriving it from the
      key covers values saved before sync existed, and means the server never
      trusts a client's claim.
- [x] `stored-value.ts`: every write stamps a change time in
      `brain-dumbell-sync:times` and fires `CHANGE_EVENT`, so screens already
      open update when sync writes. `recordBest` takes its direction from
      `policyFor`. `readAllEntries`, `applyRemoteEntries` and
      `clearAllEntries` give sync whole-device access.

### 4. Sync API and client

- [x] `app/api/sync/route.ts`: one `POST` both uploads changes and returns rows
      changed since the client's cursor. Conflicts are resolved atomically in
      the upsert's `WHERE` (mirroring `shouldReplace`), so two devices saving
      at once can't overwrite a better score. Checks the session; accepts only
      `brain-dumbell:` keys, ≤ 8 KB per value, ≤ 500 entries per request;
      clamps future timestamps.
- [x] `app/lib/sync-client.ts` + `app/components/SyncProvider.tsx` (in
      `layout.tsx`): on sign-in uploads everything (merging guest data into the
      account) and downloads the account's; afterwards uploads only changed
      keys 2 s after a change, flushes with `keepalive` when the tab is hidden,
      and pulls when the tab is shown again (at most every 30 s) or comes back
      online. Failed uploads stay queued. If a different account signs in on
      the device, the previous account's values are dropped, not merged.
- [x] Signed-out visitors: unchanged, data stays on the device.

### 5. Account page

- [x] `/account`: email address, sign out, change password (signs out other
      devices), **delete account** (password required; removes the user and,
      by cascade, all their data).
- [x] Sign-out saves last changes first (asks before losing unsaved ones), then
      clears `brain-dumbell:*` from the device.

### 6. Testing and release

- [x] Vitest tests for the conflict rules, the storage layer and the sync
      client (mocked `fetch`).
- [ ] End-to-end: sign in on two browsers → play on one → score appears on the
      other; sign out → device data cleared; delete account.
- [ ] Deploy and repeat the two-browser check in production.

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
