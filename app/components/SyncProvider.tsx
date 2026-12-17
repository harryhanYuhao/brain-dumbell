"use client";

import { useEffect } from "react";
import { authClient } from "../lib/auth-client";
import { hasPendingChanges, syncNow, trackLocalChanges } from "../lib/sync-client";

// Upload this long after the last change, so a burst of changes is one request.
const PUSH_DELAY_MS = 2_000;
// Coming back to the tab fetches other devices' changes at most this often.
const PULL_INTERVAL_MS = 30_000;

/**
 * Keeps a signed-in user's saved values in step with their account: syncs on
 * sign-in, shortly after each change, when the tab is hidden, and when it is
 * shown again. Renders nothing; signed-out visitors are left alone.
 */
export function SyncProvider() {
  const { data: session } = authClient.useSession();
  const userId = session?.user.id ?? null;

  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastSync = 0;

    const sync = (keepalive = false) => {
      clearTimeout(timer);
      timer = undefined;
      lastSync = Date.now();
      void syncNow(userId, { keepalive });
    };

    const stopTracking = trackLocalChanges(() => {
      clearTimeout(timer);
      timer = setTimeout(sync, PUSH_DELAY_MS);
    });

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        // The page may be closing: send now, and let the request outlive it.
        if (hasPendingChanges()) sync(true);
      } else if (Date.now() - lastSync > PULL_INTERVAL_MS) {
        sync();
      }
    };
    const onOnline = () => sync();

    sync();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    return () => {
      stopTracking();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
    };
  }, [userId]);

  return null;
}
