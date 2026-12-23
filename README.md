# Brain Dumbell

Short exercises for memory, attention, speed, reasoning, language and
coordination, at [www.braindumbbell.com](https://www.braindumbbell.com).
Everything can be played without an account; signing in keeps settings and best
scores the same on every device.

Built with [Next.js](https://nextjs.org) (App Router), React and Tailwind CSS.
Accounts use [Better Auth](https://better-auth.com), with
[Drizzle](https://orm.drizzle.team) on [Neon](https://neon.tech) Postgres and
emails through [Resend](https://resend.com). It runs on Vercel.

## Getting started

```bash
pnpm install
pnpm dev     # http://localhost:3000
```

The exercises need nothing else. Accounts, sync and production builds need these
variables, which `vercel env pull .env.local` fetches:

| Variable | What it's for |
|---|---|
| `DATABASE_URL` | The Neon database, through its connection pool |
| `DATABASE_URL_UNPOOLED` | The same database directly, for migrations |
| `BETTER_AUTH_SECRET` | Signing sessions |
| `BETTER_AUTH_URL` | The site's address; preview deployments use Vercel's instead |
| `RESEND_API_KEY`, `EMAIL_FROM` | Sending the verification and password emails |

> [!WARNING]
> Development and production share one database for now, so an account created
> on localhost is a real one. [docs/todo/google-login.md](docs/todo/google-login.md)
> has the plan for separating them.

After changing `app/lib/db/schema.ts`, `pnpm drizzle-kit generate` writes the
migration and `pnpm drizzle-kit migrate` applies it. Deploys don't run
migrations.

## Where things are

- `app/<exercise>/`: one folder per exercise, with its page, game, settings and
  any logic that can be tested without a screen.
- `app/exercises.ts`: the catalogue behind the home page, favourites and account
  page.
- `app/components/`: shared screens, such as the setup card, countdown and
  results.
- `app/lib/stored-value.ts`: every setting and score saved in the browser goes
  through here, under keys starting with `brain-dumbell:`.
- `app/lib/sync-policy.ts`: how two devices' values for a key are reconciled.
  The browser (`sync-client.ts`) and the API (`app/api/sync/`) share it.

## Adding an exercise

1. Create `app/<name>/` with a `page.tsx` that wraps the game in
   `ExerciseIntro`. A small one to copy is `app/pairs/`.
2. List it in `app/exercises.ts`. `isNew` puts the New badge on its card.
3. Define its settings and its Easy, Standard and Hard levels in
   `app/<name>/settings.ts`, and register them in `app/game-settings.ts`.
   Scores are only comparable at equal difficulty, so every setting that affects
   the score has to be part of the best-score key.
4. Say what its best score measures in `app/account/best-scores.ts`. If lower is
   better, add it to `LOWER_IS_BETTER` in `app/lib/sync-policy.ts` too.

`pnpm test` catches most slips: some of its tests go through the whole
catalogue, down to opening every exercise, starting it and leaving with Esc.

## Checks

```bash
pnpm test           # every test once, in a few seconds
pnpm test:watch     # again on every change
pnpm test:coverage  # with an HTML report in ./coverage
pnpm lint           # ESLint, tests included
pnpm build          # production build, which also checks types
```

Tests use [Vitest](https://vitest.dev) with jsdom and React Testing Library:

- `tests/unit/`: logic without a screen, such as problem generation, scoring,
  storage and sync.
- `tests/components/`: screens, including settings, keyboard shortcuts, timers
  and personal bests.
- `tests/integration/`: a full Quick Maths round.

`vitest.setup.ts` turns the "get ready" countdown off, so games start as soon as
Start is pressed.
