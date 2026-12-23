# Sign in with Google

Goal: people can create an account or sign in with their Google account, next
to the existing email and password. A Google sign-in with the same email as an
existing account reaches that account, keeping its scores and sync.

Better Auth (1.7.30) has Google built in, so the server change is a few lines.
Most of the work is in the UI and in accounts that have no password.

## What Better Auth already does

Checked against the installed source in `node_modules/better-auth/dist`:

- **Linking:** if a Google email matches an existing account that has
  **verified** its email, Google is attached to that account. If the existing
  account **isn't verified**, Better Auth refuses with `account_not_linked`
  (`requireLocalEmailVerified` defaults to true). This stops someone who
  registered your email first from taking over the account.
- **Verification:** Google reports `email_verified`, so Google users arrive
  already verified and `requireEmailVerification` never blocks them.
- **Errors:** a failed Google sign-in redirects to `errorCallbackURL?error=<code>`.
  The codes we care about are `account_not_linked`, `access_denied` (the user
  cancelled at Google) and `email_does_not_match` (connecting a different Google
  account from Settings).
- **Adding a password later:** password reset creates a password login when the
  user has none (`resetCredentialPassword` in `utils/password.mjs`). So "Set a
  password" can reuse the reset email, with no custom server code.
  (`setPassword` exists but is server-only.)
- **Deleting without a password:** `deleteUser` with no password is allowed
  only if the session is less than a day old (`session.freshAge`, default
  86400 s). Otherwise it returns `SESSION_EXPIRED`.
- **Disconnecting:** `unlinkAccount` takes the `id` of a row from
  `listAccounts()`, refuses to remove the last way to sign in, and needs a
  session less than a day old (otherwise `SESSION_NOT_FRESH`).
- **Tokens:** `encryptOAuthTokens` leaves Google's ID token (name and email)
  readable, so we store no tokens at all, using `databaseHooks.account`.

## Phases

### 0. Google Cloud setup (manual, in the browser)

- [x] console.cloud.google.com → new project "Brain Dumbell" →
      **Google Auth Platform**.
- [x] **Branding:**
  - app name: Brain Dumbell; support email: `privacy@braindumbbell.com`, once
    it receives mail;
  - home page `https://www.braindumbbell.com`;
  - privacy policy `https://www.braindumbbell.com/privacy`;
  - terms of service `https://www.braindumbbell.com/terms`;
  - authorized domain `braindumbbell.com`.

  Skip the logo for now: adding one triggers brand verification, which takes
  days and needs a domain-ownership TXT record at GoDaddy.
- [x] **Audience:** External.
- [x] **Data access:** only `openid`, `email` and `profile`. These basic scopes
      need no Google review.
- [x] **Clients → Create client → Web application:**
  - authorized JavaScript origins: `https://www.braindumbbell.com`,
    `http://localhost:3000`;
  - authorized redirect URIs:
    `https://www.braindumbbell.com/api/auth/callback/google`,
    `http://localhost:3000/api/auth/callback/google`.
- [x] Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to Vercel (all
      environments), then `vercel env pull .env.local`.
- [x] Audience → **Publish app**. While in "Testing", only listed test users
      can sign in.

### 1. Server config (`app/lib/auth.ts`)

- [ ] Add the provider, and drop the tokens Google issues. We never use them,
      but Better Auth stores them in the `account` table by default.

  ```ts
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      prompt: "select_account", // let people pick which Google account
    },
  },
  // noTokens = { accessToken: null, refreshToken: null, idToken: null }
  databaseHooks: {
    account: {
      create: { before: async () => ({ data: noTokens }) },
      update: { before: async () => ({ data: noTokens }) },
    },
  },
  ```

- [ ] Keep the default linking rule. Don't add Google to `trustedProviders`:
      that would also link to unverified accounts.
- [ ] Update the "already registered" message (the hook in `auth.ts` and the
      alert in `forms.tsx`): "Sign in (with Google if you used it) or reset
      your password."

### 2. Sign-in and sign-up pages (`app/(auth)/forms.tsx`)

- [ ] A "Continue with Google" button at the top of both cards, then an "or"
      divider, then the email form. Follow Google's branding rules: the
      official multicolour "G", the wording "Continue with Google", and a
      white or dark button.

  ```ts
  authClient.signIn.social({
    provider: "google",
    callbackURL: "/",
    errorCallbackURL: "/sign-in",
  });
  ```

- [ ] Show the agreement notice ("By continuing, you agree to our privacy and
      data agreement") under the Google button on **both** pages. On the
      sign-in page, Google also creates accounts for new users.
- [ ] Show a message for `?error=`. The part that reads it needs a
      `<Suspense>` wrapper. Messages:
  - `account_not_linked`: "This email has an account that isn't verified yet.
    Sign in with your password and confirm your email, then Google will
    work."
  - `access_denied`: "Google sign-in was cancelled."
  - anything else: "Couldn't sign in with Google."

### 3. Account settings (`app/account/settings/SettingsPanel.tsx`)

These parts currently assume every user has a password.

- [ ] New **Sign-in methods** card, using `authClient.listAccounts()` to see
      which methods are linked (`credential`, `google`):
  - **Connect Google:**
    `authClient.linkSocial({ provider: "google", callbackURL: "/account/settings", errorCallbackURL: "/account/settings" })`.
    The Google email must match the account's email; show a message for
    `email_does_not_match`.
  - **Disconnect Google:** `authClient.unlinkAccount({ accountId })`, with
    the `id` from `listAccounts()`.
- [ ] **Password card:** accounts without a password get **Set a password**,
      which sends the reset email
      (`authClient.requestPasswordReset({ email, redirectTo: "/reset-password" })`),
      instead of the change form. Using
      the link signs them out everywhere.
- [ ] **Delete account card:**
  - with a password: as now;
  - without one: a confirm button only (`authClient.deleteUser({})`). On
    `SESSION_EXPIRED`, offer "Sign in with Google again to confirm"
    (`signIn.social` with `callbackURL: "/account/settings"`).
- [ ] Optional: show the Google profile picture (`user.image`) in the account
      sidebar instead of the initial. Use a plain `<img>` with
      `referrerPolicy="no-referrer"`, or add `lh3.googleusercontent.com` to
      the `next/image` remote patterns.

Sync needs no changes: it keys data by user ID, not by sign-in method.

### 4. Privacy agreement (`app/privacy/page.tsx`)

- [ ] Section 2: Google gives us your name, email, profile picture address and
      Google account ID. We don't keep the tokens Google issues.
- [ ] Section 4: Google now also provides sign-in.
- [ ] Update `EFFECTIVE_DATE`.

### 5. Testing and release

- [ ] Give Development its own Neon branch first. Local and production
      currently share one database, so local testing creates real accounts in
      production.
- [ ] Component tests:
  - the Google button calls `signIn.social` with `"google"`;
  - each `?error=` code shows the right message;
  - Settings shows "Set a password" and the confirm-only delete for an account
    without a password (mock `listAccounts`).
- [ ] Manual checks on localhost:
  1. A brand-new Google user is signed in and verified.
  2. An existing verified user signing in with Google gets the same account,
     with the same scores.
  3. An existing unverified user sees the `account_not_linked` message.
  4. A user without a password sets one via email, then signs in with it.
  5. Connecting and disconnecting Google works, and disconnecting the last
     method is refused.
  6. A user without a password can delete their account.
- [ ] Deploy and repeat checks 1 and 2 with a real Google account in
      production.

## Not doing (for now)

- **Google on preview deployments.** Google doesn't accept wildcard redirect
  URIs. If needed later, Better Auth's `oAuthProxy` plugin
  (`better-auth/plugins`) routes previews through production.
- **Google One Tap.** Better Auth has a `one-tap` plugin; it could come after
  the button works.
