"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { authClient } from "../lib/auth-client";
import { Card } from "../components/ui";
import { linkClass } from "../components/form-parts";

const NAV = [
  { href: "/account", label: "Games", icon: "🏆" },
  { href: "/account/settings", label: "Settings", icon: "⚙" },
];

/** Shows `children` only to a signed-in user; anyone else gets a sign-in prompt. */
export function RequireSession({ children }: { children: ReactNode }) {
  const { data: session, isPending } = authClient.useSession();
  if (isPending) return <p className="py-10 text-muted">Loading…</p>;
  if (session) return children;
  return (
    <div className="mx-auto w-full max-w-sm py-10">
      <Card>
        <div className="flex flex-col gap-4">
          <h1 className="text-2xl font-semibold">Your account</h1>
          <p className="text-muted">
            Sign in to see your best scores and keep them in step across your devices.
          </p>
          <Link href="/sign-in" className={linkClass}>
            Sign in
          </Link>
        </div>
      </Card>
    </div>
  );
}

/**
 * Account chrome: who is signed in, and a nav that is a sidebar on wide
 * screens and a row of tabs on phones. The page always renders (Next
 * validates it ahead of time); each page gates itself with RequireSession.
 */
export function AccountShell({ children }: { children: ReactNode }) {
  const { data: session } = authClient.useSession();
  const pathname = usePathname();

  if (!session) return children;

  const { user } = session;
  const name = user.name || user.email;

  return (
    <div className="flex flex-col gap-6 py-6 sm:flex-row sm:gap-10">
      <aside className="flex flex-col gap-4 sm:sticky sm:top-6 sm:w-48 sm:shrink-0 sm:self-start">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-full bg-accent font-semibold text-white"
          >
            {name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold">{name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
        </div>
        <nav aria-label="Account" className="flex gap-1 border-b border-border pb-2 sm:flex-col sm:border-0 sm:pb-0">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                  active
                    ? "bg-accent-soft font-medium text-foreground"
                    : "text-muted hover:bg-accent-soft hover:text-foreground"
                }`}
              >
                <span aria-hidden className="w-4 text-center">
                  {item.icon}
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
