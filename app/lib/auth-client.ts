import { createAuthClient } from "better-auth/react";

/**
 * fetch, except that a failed connection comes back as an error response
 * instead of being thrown. Forms only check the `error` they get back, so an
 * exception would leave them on "Please wait…" for good. The session hook drops
 * the session only on a 401, so going offline doesn't look like signing out.
 */
async function fetchOrError(input: string | URL | Request, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch (error) {
    // Better Auth cancels its own outdated requests and expects those to throw.
    if (init?.signal?.aborted) throw error;
    return new Response(
      JSON.stringify({
        code: "NETWORK_ERROR",
        message: "Couldn't reach the server. Check your connection and try again.",
      }),
      { status: 503, headers: { "content-type": "application/json" } },
    );
  }
}

export const authClient = createAuthClient({
  fetchOptions: { customFetchImpl: fetchOrError },
});
