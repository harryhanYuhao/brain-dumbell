"use client"; // Error boundaries have to be.

import Link from "next/link";
import { PrimaryButton } from "./components/ui";

/** Takes the place of a page that crashes; the header and footer stay. */
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <section className="flex max-w-2xl flex-col gap-4 pt-6">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Something went wrong</h1>
      <p className="text-lg leading-8 text-muted">
        This page ran into a problem. Your saved scores and settings aren&apos;t affected.
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
        <PrimaryButton onClick={retry}>Try again</PrimaryButton>
        <Link href="/" className="font-medium text-accent hover:underline">
          See all exercises
        </Link>
      </div>
    </section>
  );
}
