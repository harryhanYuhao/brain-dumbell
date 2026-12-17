"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { signOutAndForget } from "../../lib/account";
import { authClient } from "../../lib/auth-client";
import { forgetDevice } from "../../lib/sync-client";
import { FormMessage, SubmitButton, TextField, linkClass } from "../form-parts";

function field(e: FormEvent<HTMLFormElement>, name: string) {
  return String(new FormData(e.currentTarget).get(name) ?? "");
}

export function AccountPanel() {
  const { data: session, isPending } = authClient.useSession();
  const router = useRouter();

  if (isPending) return <p className="text-muted">Loading…</p>;

  if (!session) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">Your account</h1>
        <p className="text-muted">You&apos;re not signed in.</p>
        <Link href="/sign-in" className={linkClass}>
          Sign in
        </Link>
      </div>
    );
  }

  const { user } = session;

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold">Your account</h1>
        <p className="text-muted">
          Signed in as <strong className="text-foreground">{user.email}</strong>. Your settings
          and best scores sync to every device you sign in on.
        </p>
        <button
          type="button"
          className={`self-start text-sm ${linkClass}`}
          onClick={async () => {
            if (await signOutAndForget(user.id)) router.push("/");
          }}
        >
          Sign out
        </button>
      </section>
      <ChangePassword />
      <DeleteAccount />
    </div>
  );
}

function ChangePassword() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "info"; text: string } | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const newPassword = field(e, "new");
    if (newPassword !== field(e, "confirm")) {
      setMessage({ tone: "error", text: "The new passwords don't match." });
      return;
    }
    setPending(true);
    setMessage(null);
    const { error } = await authClient.changePassword({
      currentPassword: field(e, "current"),
      newPassword,
      revokeOtherSessions: true,
    });
    setPending(false);
    if (error) {
      setMessage({ tone: "error", text: error.message ?? "Couldn't change the password." });
    } else {
      form.reset();
      setMessage({ tone: "info", text: "Password changed. Other devices have been signed out." });
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 border-t border-border pt-6">
      <h2 className="text-lg font-semibold">Change password</h2>
      <TextField
        label="Current password"
        name="current"
        type="password"
        required
        autoComplete="current-password"
      />
      <TextField
        label="New password"
        name="new"
        type="password"
        required
        minLength={8}
        autoComplete="new-password"
      />
      <TextField
        label="Confirm new password"
        name="confirm"
        type="password"
        required
        minLength={8}
        autoComplete="new-password"
      />
      {message && <FormMessage tone={message.tone}>{message.text}</FormMessage>}
      <SubmitButton pending={pending}>Change password</SubmitButton>
    </form>
  );
}

function DeleteAccount() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = field(e, "password");
    if (
      !window.confirm(
        "Delete your account and all progress saved to it? This can't be undone.",
      )
    ) {
      return;
    }
    setPending(true);
    setError(null);
    const { error } = await authClient.deleteUser({ password });
    if (error) {
      setPending(false);
      setError(error.message ?? "Couldn't delete the account.");
      return;
    }
    forgetDevice();
    router.push("/");
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 border-t border-border pt-6">
      <h2 className="text-lg font-semibold">Delete account</h2>
      <p className="text-sm text-muted">
        Removes your account and everything saved to it, on every device.
      </p>
      <TextField
        label="Password"
        name="password"
        type="password"
        required
        autoComplete="current-password"
      />
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <button
        type="submit"
        disabled={pending}
        className="mt-2 rounded-full border border-danger px-8 py-3 font-semibold text-danger transition hover:bg-danger hover:text-white disabled:opacity-60"
      >
        {pending ? "Deleting…" : "Delete my account"}
      </button>
    </form>
  );
}
