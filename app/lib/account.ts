import { authClient } from "./auth-client";
import { forgetDevice, syncNow } from "./sync-client";

/**
 * Saves any last changes to the account, signs out, and removes the account's
 * values from this device so the next person doesn't see or inherit them.
 * Returns false if the user chose to stay signed in.
 */
export async function signOutAndForget(userId: string) {
  const saved = await syncNow(userId);
  if (
    !saved &&
    !window.confirm(
      "Some recent progress hasn't reached your account yet (are you offline?). " +
        "Signing out now will lose it. Sign out anyway?",
    )
  ) {
    return false;
  }
  await authClient.signOut();
  forgetDevice();
  return true;
}
