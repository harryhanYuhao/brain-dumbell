"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExercisesMenu } from "./ExercisesMenu";
import { exercises } from "../exercises";

/**
 * Site chrome for every route. Inside an exercise it steps back — slimmer
 * padding and a smaller mark — so the activity is what the page leads with.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const inExercise = exercises.some((e) => e.href === pathname);

  return (
    <header className="border-b border-border">
      <nav
        className={`mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-4 sm:px-6 ${
          inExercise ? "py-2" : "py-4"
        }`}
      >
        <Link
          href="/"
          className={`flex items-center gap-2 whitespace-nowrap font-semibold ${
            inExercise ? "text-sm" : ""
          }`}
        >
          <span
            aria-hidden
            className={`grid place-items-center rounded-lg bg-accent text-white ${
              inExercise ? "size-7 text-xs" : "size-8 text-sm"
            }`}
          >
            🧠
          </span>
          Brain Dumbell
        </Link>
        <div className="flex items-center gap-1">
          <ExercisesMenu exercises={exercises} />
          <Link
            href="/about"
            aria-current={pathname === "/about" ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm transition-colors hover:bg-accent-soft hover:text-foreground ${
              pathname === "/about" ? "text-foreground" : "text-muted"
            }`}
          >
            About
          </Link>
        </div>
      </nav>
    </header>
  );
}
