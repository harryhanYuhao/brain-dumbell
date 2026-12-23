"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { authClient } from "../lib/auth-client";
import { FormMessage } from "./form-parts";

// Better Auth comes back with ?error=<code> when Google sign-in doesn't work out.
const ERRORS: Record<string, string> = {
  access_denied: "Google sign-in was cancelled.",
  account_not_linked:
    "This email has an account that isn't verified yet. Sign in with your password and confirm your email, then Google will work.",
  email_does_not_match: "That Google account uses a different email address from this account.",
  account_already_linked_to_different_user:
    "That Google account is already connected to another Brain Dumbell account.",
};

function ReturnedError() {
  const code = useSearchParams().get("error");
  if (!code) return null;
  return (
    <FormMessage tone="error">
      {ERRORS[code] ?? "Something went wrong with Google. Please try again."}
    </FormMessage>
  );
}

/** Sends the user to Google, and shows what went wrong if they come back with an error. */
export function GoogleButton({
  connect = false,
  returnTo,
  errorTo = returnTo,
  email,
}: {
  /** Add Google to the signed-in account instead of signing in with it. */
  connect?: boolean;
  returnTo: string;
  errorTo?: string;
  /** Suggests this Google account in Google's account picker. */
  email?: string;
}) {
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setError(null);
    const options = {
      provider: "google" as const,
      callbackURL: returnTo,
      errorCallbackURL: errorTo,
      loginHint: email,
    };
    // When this works, the browser is already on its way to Google.
    const { error } = connect
      ? await authClient.linkSocial(options)
      : await authClient.signIn.social(options);
    if (error) setError(error.message ?? "Couldn't reach Google. Please try again.");
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={onClick}
        className="flex w-full max-w-sm items-center justify-center gap-3 rounded-full border border-[#747775] bg-white px-6 py-3 font-medium text-[#1f1f1f] transition hover:bg-[#f7f8f8] active:scale-95"
      >
        <GoogleLogo />
        Continue with Google
      </button>
      {error ? (
        <FormMessage tone="error">{error}</FormMessage>
      ) : (
        // useSearchParams needs a Suspense boundary, or the production build fails.
        <Suspense>
          <ReturnedError />
        </Suspense>
      )}
    </div>
  );
}

/** Google's official mark. Its branding rules don't allow recolouring it. */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className="size-5 shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
