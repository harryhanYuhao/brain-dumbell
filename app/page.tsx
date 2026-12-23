import { ExerciseSection } from "./components/ExerciseCard";
import { FavouritesSection } from "./components/FavouritesSection";
import { categories, exercises } from "./exercises";

export default function Home() {
  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-4 pt-6">
        <p className="text-sm font-medium uppercase tracking-widest text-accent">
          Brain training
        </p>
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
          A gym for your mind.
        </h1>
        <p className="max-w-xl text-lg leading-8 text-muted">
          Brain Dumbell is a set of short, focused workouts for your brain.
        </p>
        <nav aria-label="Categories" className="flex flex-wrap gap-2 pt-2">
          {categories.map((c) => (
            <a
              key={c.id}
              href={`#${c.id}`}
              className="rounded-full border border-border bg-surface px-4 py-1.5 text-sm transition-colors hover:border-accent"
            >
              {c.name}{" "}
              <span className="text-muted">
                {exercises.filter((e) => e.category === c.id).length}
              </span>
            </a>
          ))}
        </nav>
      </section>

      <FavouritesSection />

      {categories.map((c) => (
        <ExerciseSection
          key={c.id}
          id={c.id}
          name={c.name}
          blurb={c.blurb}
          exercises={exercises.filter((e) => e.category === c.id)}
        />
      ))}
    </div>
  );
}
