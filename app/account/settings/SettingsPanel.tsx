"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { FormMessage, NameField, SubmitButton, TextField } from "../../components/form-parts";
import { signOutAndForget } from "../../lib/account";
import { authClient } from "../../lib/auth-client";
import { readAllEntries } from "../../lib/stored-value";
import { forgetDevice } from "../../lib/sync-client";

import {
  DeleteWithoutPassword,
  GoogleLogin,
  LoginsPending,
  SetPassword,
  useLogins,
} from "./logins";

const secondaryButton =
  "self-start rounded-full border border-border px-5 py-2 text-sm font-medium transition-colors hover:bg-accent-soft disabled:opacity-60";

type Message = { tone: "error" | "info"; text: string } | null;

function field(e: FormEvent<HTMLFormElement>, name: string) {
  return String(new FormData(e.currentTarget).get(name) ?? "");
}

function Section({
  title,
  description,
  danger,
  children,
}: {
  title: string;
  description?: string;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={`rounded-2xl border bg-surface p-5 sm:p-6 ${danger ? "border-danger/40" : "border-border"}`}
    >
      <h2 className={`text-lg font-semibold ${danger ? "text-danger" : ""}`}>{title}</h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function SettingsPanel() {
  const { data: session } = authClient.useSession();

  const logins = useLogins();
  // RequireSession only renders this once someone is signed in.
  if (!session) return null;
  const { user } = session;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted">Manage your profile, password and data.</p>
      </header>

      <Section title="Profile">
        <Profile name={user.name} email={user.email} verified={user.emailVerified} />
      </Section>

      <Section
        title="Google"
        description="Sign in with Google instead of your password. It must be the Google account for the email above."
      >
        {logins.status === "ready" ? (
          <GoogleLogin logins={logins} email={user.email} />
        ) : (
          <LoginsPending status={logins.status} />
        )}
      </Section>

      <Section
        title="Password"
        description={
          logins.status === "ready" && !logins.hasPassword
            ? "You sign in with Google, so there's no password yet. Setting one signs you out everywhere."
            : "Changing it signs you out on your other devices."
        }
      >
        {logins.status !== "ready" ? (
          <LoginsPending status={logins.status} />
        ) : logins.hasPassword ? (
          <ChangePassword />
        ) : (
          <SetPassword email={user.email} />
        )}
      </Section>

      <Section
        title="Your data"
        description="Settings and best scores are saved to your account and sync to every device you sign in on."
      >
        <DownloadData email={user.email} />
      </Section>

      <Section title="Sign out" description="Your progress stays in your account; it's removed from this device.">
        <SignOut userId={user.id} />
      </Section>

      <Section
        title="Delete account"
        description="Removes your account and everything saved to it, on every device. This can't be undone."
        danger
      >
        {logins.status !== "ready" ? (
          <LoginsPending status={logins.status} />
        ) : logins.hasPassword ? (
          <DeleteAccount />
        ) : (
          <DeleteWithoutPassword email={user.email} />
        )}
      </Section>
    </div>
  );
}

function Profile({ name, email, verified }: { name: string; email: string; verified: boolean }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [verifyStatus, setVerifyStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setMessage(null);
    const { error } = await authClient.updateUser({ name: field(e, "name").trim() });
    setPending(false);
    setMessage(
      error
        ? { tone: "error", text: error.message ?? "Couldn't save your name." }
        : { tone: "info", text: "Saved." },
    );
  }

  async function sendVerification() {
    setVerifyStatus("sending");
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: "/email-verified" });
    setVerifyStatus(error ? "error" : "sent");
  }

  return (
    <div className="flex max-w-sm flex-col gap-5">
      <div className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Email</span>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base">{email}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${verified ? "bg-success/10 text-success" : "bg-warning/15 text-foreground"
              }`}
          >
            {verified ? "Verified" : "Not verified"}
          </span>
        </div>
        {!verified && (
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={sendVerification}
              disabled={verifyStatus === "sending"}
              className="self-start text-accent hover:underline disabled:opacity-60"
            >
              Send a verification link
            </button>
            {verifyStatus === "sent" && <FormMessage tone="info">Sent. Check your inbox.</FormMessage>}
            {verifyStatus === "error" && (
              <FormMessage tone="error">Couldn&apos;t send it. Try again in a minute.</FormMessage>
            )}
          </div>
        )}
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <NameField defaultValue={name} />
        {message && <FormMessage tone={message.tone}>{message.text}</FormMessage>}
        <SubmitButton pending={pending}>Save name</SubmitButton>
      </form>
    </div>
  );
}

function ChangePassword() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<Message>(null);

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
    <form onSubmit={onSubmit} className="flex max-w-sm flex-col gap-3">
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

function DownloadData({ email }: { email: string }) {
  function download() {
    const data = { account: email, exportedAt: new Date().toISOString(), values: readAllEntries() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "brain-dumbell-data.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button type="button" className={secondaryButton} onClick={download}>
      Download a copy (JSON)
    </button>
  );
}

function SignOut({ userId }: { userId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setPending(true);
    setFailed(false);
    const result = await signOutAndForget(userId);
    if (result === "signed-out") {
      router.push("/");
      return; // stay "pending" while the page changes
    }
    setPending(false);
    setFailed(result === "failed");
  }

  return (
    <div className="flex flex-col gap-3">
      <button type="button" className={secondaryButton} onClick={signOut} disabled={pending}>
        {pending ? "Signing out…" : "Sign out"}
      </button>
      {failed && (
        <FormMessage tone="error">
          Couldn&apos;t sign you out. Check your connection and try again.
        </FormMessage>
      )}
    </div>
  );
}

function DeleteAccount() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = field(e, "password");
    if (!window.confirm("Delete your account and all progress saved to it? This can't be undone.")) {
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
    <form onSubmit={onSubmit} className="flex max-w-sm flex-col gap-3">
      <TextField
        label="Confirm with your password"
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
