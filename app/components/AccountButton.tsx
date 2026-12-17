"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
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
      <span className="hidden max-w-40 truncate px-2 text-sm text-muted sm:inline">
        {session.user.name || session.user.email}
      </span>
      <button
        type="button"
        className={linkClass}
        onClick={async () => {
          await authClient.signOut();
          router.push("/");
        }}
      >
        Sign out
      </button>
    </>
  );
}
