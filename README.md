This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Testing

The suite uses [Vitest](https://vitest.dev) with jsdom and React Testing Library.

```bash
pnpm test           # run every test once
pnpm test:watch     # re-run on change
pnpm test:coverage  # write an HTML coverage report to ./coverage
pnpm lint           # ESLint (tests included)
pnpm build          # Next.js production build (also type-checks)
```

Tests live in `tests/`:

- `tests/unit/` — pure logic: exact rational arithmetic and problem generation
  (`app/calculation`), the PRNG/shuffle helpers, localStorage helpers, the
  exercise catalogue, and the mental-rotation view geometry.
- `tests/components/` — shared UI plus individual game screens: settings,
  keyboard shortcuts and modifiers, scoring, personal bests, timers, and
  audio-context cleanup.
- `tests/integration/` — a full Quick Maths round: generated problem, answer
  checking, clock expiry, mistake list and personal best persistence.

Vitest is configured in `vitest.config.mts` (Vite 8 resolves the `@/*`
tsconfig paths natively) and `vitest.setup.ts` installs jest-dom matchers,
matchMedia, and cleanup between tests. Game timers use Vitest fake timers, so
the tests run in a couple of seconds.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
