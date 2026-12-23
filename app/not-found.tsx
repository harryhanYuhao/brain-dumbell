import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

// Next.js sends this along with every page, so it stays free of client code.
export default function NotFound() {
  return (
    <section className="flex max-w-2xl flex-col gap-4 pt-6">
      <p className="text-sm font-medium uppercase tracking-widest text-accent">404</p>
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Page not found</h1>
      <p className="text-lg leading-8 text-muted">
        The link may be mistyped, or lead to an exercise that has been retired.
      </p>
      <Link
        href="/"
        className="mt-2 self-start rounded-full bg-accent px-6 py-2.5 font-semibold text-white transition hover:opacity-90"
      >
        See all exercises
      </Link>
    </section>
  );
}
