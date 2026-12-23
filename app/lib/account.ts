import { authClient } from "./auth-client";
import { forgetDevice, hasPendingChanges, syncNow } from "./sync-client";

export type SignOutResult = "signed-out" | "cancelled" | "failed";

/**
 * Saves any last changes to the account, signs out, and removes the account's
 * values from this device so the next person doesn't see or inherit them.
 * If the server can't be reached the session is still live, so nothing is
 * removed and the result is "failed".
 */
export async function signOutAndForget(userId: string): Promise<SignOutResult> {
  const saved = await syncNow(userId);
  if (
    !saved &&
    hasPendingChanges() &&
    !window.confirm(
      "Some recent progress hasn't reached your account yet (are you offline?). " +
        "Signing out now will lose it. Sign out anyway?",
    )
  ) {
    return "cancelled";
  }
  const { error } = await authClient.signOut();
  if (error) return "failed";
  forgetDevice();
  return "signed-out";
}
