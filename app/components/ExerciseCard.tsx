import Link from "next/link";
import type { Exercise } from "../exercises";
import { FavouriteButton } from "./FavouriteButton";

/** A home page section: heading, one line about it, and a grid of exercise cards. */
export function ExerciseSection({
  id,
  name,
  blurb,
  exercises,
}: {
  id: string;
  name: string;
  blurb: string;
  exercises: Exercise[];
}) {
  return (
    <section id={id} className="flex scroll-mt-6 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold">{name}</h2>
        <p className="text-sm text-muted">{blurb}</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {exercises.map((exercise) => (
          <ExerciseCard key={exercise.href} exercise={exercise} />
        ))}
      </ul>
    </section>
  );
}

export function ExerciseCard({ exercise }: { exercise: Exercise }) {
  return (
    <li className="relative">
      <Link
        href={exercise.href}
        className="group flex h-full flex-col gap-3 rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-accent"
      >
        {/* Right padding keeps the text and arrow clear of the star. */}
        <div className="flex items-center gap-3 pr-8">
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-xl font-bold text-accent"
          >
            {exercise.icon}
          </span>
          <div className="flex min-w-0 flex-col">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="font-semibold">{exercise.name}</h3>
              {exercise.isNew && <NewBadge />}
            </div>
            <p className="text-xs text-muted">{exercise.tagline}</p>
          </div>
          <span
            aria-hidden
            className="ml-auto text-accent opacity-0 transition group-hover:translate-x-1 group-hover:opacity-100"
          >
            →
          </span>
        </div>
        <p className="text-sm leading-6 text-muted">{exercise.description}</p>
      </Link>
      {/* Beside the link rather than in it, since a button can't sit inside a link. */}
      <FavouriteButton href={exercise.href} name={exercise.name} className="absolute top-6 right-4" />
    </li>
  );
}

/** Flags a recently added exercise on its card. */
export function NewBadge() {
  return (
    <span className="rounded-full bg-accent px-2 py-px text-[0.625rem] font-semibold uppercase tracking-wider text-white">
      New
    </span>
  );
}
