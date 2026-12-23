"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormMessage, secondaryButton } from "../../components/form-parts";
import { GoogleButton } from "../../components/google";
import { authClient } from "../../lib/auth-client";
import { forgetDevice } from "../../lib/sync-client";

type Login = { id: string; providerId: string };

/** The ways this account can sign in: "credential" is email and password. */
export function useLogins() {
  const [result, setResult] = useState<Login[] | "loading" | "failed">("loading");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    authClient.listAccounts().then(({ data }) => {
      if (current) setResult(data ?? "failed");
    });
    return () => {
      current = false;
    };
  }, [version]);

  const logins = Array.isArray(result) ? result : [];
  return {
    status: Array.isArray(result) ? ("ready" as const) : result,
    hasPassword: logins.some((l) => l.providerId === "credential"),
    google: logins.find((l) => l.providerId === "google"),
    reload: () => setVersion((v) => v + 1),
  };
}

export type Logins = ReturnType<typeof useLogins>;

/** Shown in place of anything that depends on the logins until they're known. */
export function LoginsPending({ status }: { status: "loading" | "failed" }) {
  if (status === "loading") return <p className="text-sm text-muted">Loading…</p>;
  return (
    <FormMessage tone="error">Couldn&apos;t load this. Reload the page to try again.</FormMessage>
  );
}

export function GoogleLogin({ logins, email }: { logins: Logins; email: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { google, hasPassword, reload } = logins;

  if (!google) return <GoogleButton connect returnTo="/account/settings" email={email} />;

  async function disconnect(accountId: string) {
    setPending(true);
    setError(null);
    const { error } = await authClient.unlinkAccount({ accountId });
    if (!error) {
      reload();
      return; // stay "pending" until the new list arrives
    }
    setPending(false);
    setError(
      error.code === "SESSION_NOT_FRESH"
        ? "You signed in a while ago. Sign out and back in, then try again."
        : (error.message ?? "Couldn't disconnect Google."),
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
          Connected
        </span>
      </p>
      {hasPassword ? (
        <button
          type="button"
          className={secondaryButton}
          onClick={() => disconnect(google.id)}
          disabled={pending}
        >
          {pending ? "Disconnecting…" : "Disconnect Google"}
        </button>
      ) : (
        <p className="text-sm text-muted">
          Google is your only way to sign in. Set a password before disconnecting it.
        </p>
      )}
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </div>
  );
}

/** For accounts made with Google. The reset link creates a password if there isn't one. */
export function SetPassword({ email }: { email: string }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function send() {
    setStatus("sending");
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setStatus(error ? "error" : "sent");
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        className={secondaryButton}
        onClick={send}
        disabled={status === "sending"}
      >
        Email me a link to set a password
      </button>
      {status === "sent" && <FormMessage tone="info">Sent. Check your inbox.</FormMessage>}
      {status === "error" && (
        <FormMessage tone="error">Couldn&apos;t send it. Try again in a minute.</FormMessage>
      )}
    </div>
  );
}

/** With no password to ask for, Better Auth wants a sign-in from the last 24 hours instead. */
export function DeleteWithoutPassword({ email }: { email: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);

  async function onDelete() {
    if (!window.confirm(`Delete the account for ${email} and all progress saved to it? This can't be undone.`)) {
      return;
    }
    setPending(true);
    setError(null);
    const { error } = await authClient.deleteUser({});
    if (error) {
      setPending(false);
      if (error.code === "SESSION_EXPIRED") setStale(true);
      else setError(error.message ?? "Couldn't delete the account.");
      return;
    }
    forgetDevice();
    router.push("/");
  }

  if (stale) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm">
          To confirm it&apos;s you, sign in with Google again. Then come back here to delete the
          account.
        </p>
        <GoogleButton returnTo="/account/settings" email={email} />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-3">
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <button
        type="button"
        onClick={onDelete}
        disabled={pending}
        className="rounded-full border border-danger px-8 py-3 font-semibold text-danger transition hover:bg-danger hover:text-white disabled:opacity-60"
      >
        {pending ? "Deleting…" : "Delete my account"}
      </button>
    </div>
  );
}
