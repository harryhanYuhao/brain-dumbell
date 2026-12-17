"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOutAndForget } from "../lib/account";
import { authClient } from "../lib/auth-client";

const linkClass =
  "rounded-md px-3 py-1.5 text-sm text-muted transition-colors hover:bg-accent-soft hover:text-foreground";

export function AccountButton() {
  const { data: session, isPending } = authClient.useSession();
  const router = useRouter();

  // Hold the space while the session loads, so the header doesn't jump.
  if (isPending) return <span className="w-16" aria-hidden />;

  if (!session) {
    return (
      <Link href="/sign-in" className={linkClass}>
        Sign in
      </Link>
    );
  }

  return (
    <>
      <Link href="/account" className={`max-w-40 truncate ${linkClass}`}>
        <span className="sm:hidden">Account</span>
        <span className="hidden sm:inline">{session.user.name || session.user.email}</span>
      </Link>
      <button
        type="button"
        className={linkClass}
        onClick={async () => {
          if (await signOutAndForget(session.user.id)) router.push("/");
        }}
      >
        Sign out
      </button>
    </>
  );
}
