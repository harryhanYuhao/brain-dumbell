"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { GoogleButton } from "../components/google";
import { authClient } from "../lib/auth-client";
import { FormMessage, NameField, SubmitButton, TextField, linkClass } from "../components/form-parts";

// Where the link in the verification email lands.
const VERIFIED_URL = "/email-verified";

function field(e: FormEvent<HTMLFormElement>, name: string) {
  return String(new FormData(e.currentTarget).get(name) ?? "");
}

function CheckInbox({
  email,
  back,
}: {
  email: string;
  /** Returns to the form the user came from, e.g. to fix a mistyped address. */
  back: { label: string; onClick: () => void };
}) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function resend() {
    setStatus("sending");
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: VERIFIED_URL });
    setStatus(error ? "error" : "sent");
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Check your inbox</h1>
      <p className="text-muted">
        We sent a link to <strong className="text-foreground">{email}</strong>. Click it to
        confirm your email address.
      </p>
      <button
        type="button"
        onClick={resend}
        disabled={status === "sending"}
        className={`self-start text-sm disabled:opacity-60 ${linkClass}`}
      >
        Resend the email
      </button>
      {status === "sent" && <FormMessage tone="info">Sent again.</FormMessage>}
      {status === "error" && (
        <FormMessage tone="error">Couldn&apos;t send it. Try again in a minute.</FormMessage>
      )}
      <button type="button" onClick={back.onClick} className={`self-start text-sm ${linkClass}`}>
        ← {back.label}
      </button>
    </div>
  );
}

function Agreement({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs leading-5 text-muted">
      {children}, you agree to our{" "}
      {/* New tabs, so reading them doesn't throw away what's been typed. */}
      <Link href="/terms" target="_blank" className={linkClass}>
        terms of service
      </Link>{" "}
      and{" "}
      <Link href="/privacy" target="_blank" className={linkClass}>
        privacy and data agreement
      </Link>
      .
    </p>
  );
}

function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-xs text-muted">
      <span className="h-px flex-1 bg-border" />
      or
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
export function SignUpForm() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = field(e, "email");
    setPending(true);
    setError(null);
    setAlreadyRegistered(false);
    const { error } = await authClient.signUp.email({
      name: field(e, "name").trim(),
      email,
      password: field(e, "password"),
      callbackURL: VERIFIED_URL,
    });
    setPending(false);
    // Set by the sign-up hook in app/lib/auth.ts.
    if (error?.code === "EMAIL_ALREADY_REGISTERED") setAlreadyRegistered(true);
    else if (error) setError(error.message ?? "Couldn't create the account.");
    else setSentTo(email);
  }

  if (sentTo) {
    return (
      <CheckInbox
        email={sentTo}
        back={{ label: "Back to sign up", onClick: () => setSentTo(null) }}
      />
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Create an account</h1>
      <GoogleButton returnTo="/" errorTo="/sign-in" />
      <OrDivider />
      <NameField />
      <TextField label="Email" name="email" type="email" required autoComplete="email" />
      <TextField
        label="Password"
        name="password"
        type="password"
        required
        minLength={8}
        autoComplete="new-password"
      />
      {error && <FormMessage tone="error">{error}</FormMessage>}
      {alreadyRegistered && (
        <FormMessage tone="error">
          This email is already registered.{" "}
          <Link href="/sign-in" className={linkClass}>
            Sign in
          </Link>{" "}
          or{" "}
          <Link href="/forgot-password" className={linkClass}>
            reset your password
          </Link>
          .
        </FormMessage>
      )}
      <Agreement>By creating an account</Agreement>
      <SubmitButton pending={pending}>Create account</SubmitButton>
      <p className="text-sm text-muted">
        Already have an account?{" "}
        <Link href="/sign-in" className={linkClass}>
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function SignInForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unverified, setUnverified] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = field(e, "email");
    setPending(true);
    setError(null);
    const { error } = await authClient.signIn.email({ email, password: field(e, "password") });
    if (!error) {
      router.push("/");
      return; // stay "pending" while the page changes
    }
    setPending(false);
    // With sendOnSignIn, Better Auth has just emailed a fresh link.
    if (error.code === "EMAIL_NOT_VERIFIED") setUnverified(email);
    else setError(error.message ?? "Couldn't sign in.");
  }

  if (unverified) {
    return (
      <CheckInbox
        email={unverified}
        back={{ label: "Back to sign in", onClick: () => setUnverified(null) }}
      />
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <GoogleButton returnTo="/" errorTo="/sign-in" />
      <Agreement>This creates an account if you&apos;re new. By continuing with Google</Agreement>
      <OrDivider />
      <TextField label="Email" name="email" type="email" required autoComplete="email" />
      <TextField
        label="Password"
        name="password"
        type="password"
        required
        autoComplete="current-password"
      />
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <SubmitButton pending={pending}>Sign in</SubmitButton>
      <div className="flex justify-between text-sm">
        <Link href="/forgot-password" className={linkClass}>
          Forgot password?
        </Link>
        <Link href="/sign-up" className={linkClass}>
          Create an account
        </Link>
      </div>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { error } = await authClient.requestPasswordReset({
      email: field(e, "email"),
      redirectTo: "/reset-password",
    });
    setPending(false);
    if (error) setError(error.message ?? "Something went wrong. Try again.");
    else setSent(true);
  }

  if (sent) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">Check your inbox</h1>
        <p className="text-muted">
          If an account exists for that email, we&apos;ve sent a link to reset your password.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Reset your password</h1>
      <TextField label="Email" name="email" type="email" required autoComplete="email" />
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <SubmitButton pending={pending}>Send reset link</SubmitButton>
      <Link href="/sign-in" className={`text-sm ${linkClass}`}>
        Back to sign in
      </Link>
    </form>
  );
}

export function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const newPassword = field(e, "password");
    if (newPassword !== field(e, "confirm")) {
      setError("The passwords don't match.");
      return;
    }
    setPending(true);
    setError(null);
    const { error } = await authClient.resetPassword({ newPassword, token: token! });
    setPending(false);
    if (error) setError(error.message ?? "Couldn't reset the password.");
    else setDone(true);
  }

  // Better Auth adds ?error=INVALID_TOKEN when the link is bad or expired.
  if (!token || params.has("error")) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">Link expired</h1>
        <p className="text-muted">This reset link is invalid or has expired.</p>
        <Link href="/forgot-password" className={linkClass}>
          Request a new one
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">Password changed</h1>
        <p className="text-muted">You&apos;ve been signed out everywhere. Sign in with your new password.</p>
        <Link href="/sign-in" className={linkClass}>
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Choose a new password</h1>
      <TextField
        label="New password"
        name="password"
        type="password"
        required
        minLength={8}
        autoComplete="new-password"
      />
      <TextField
        label="Confirm password"
        name="confirm"
        type="password"
        required
        minLength={8}
        autoComplete="new-password"
      />
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <SubmitButton pending={pending}>Change password</SubmitButton>
    </form>
  );
}

export function EmailVerified() {
  const failed = useSearchParams().has("error");

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{failed ? "Link expired" : "Email verified"}</h1>
      <p className="text-muted">
        {failed
          ? "That link is invalid or has expired. Sign in and we'll send you a new one."
          : "You're all set and signed in."}
      </p>
      <Link href={failed ? "/sign-in" : "/"} className={linkClass}>
        {failed ? "Sign in" : "Start training"}
      </Link>
    </div>
  );
}
