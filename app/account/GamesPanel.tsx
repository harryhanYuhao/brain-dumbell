"use client";

import Link from "next/link";
import { useMemo } from "react";
import { LevelBadge, Stat } from "../components/ui";
import { categories } from "../exercises";
import { DIFFICULTY_NAMES } from "../lib/levels";
import { useAllEntries } from "../lib/stored-value";
import { summariseGames, timeAgo, type GameSummary } from "./best-scores";

export function GamesPanel() {
  const entries = useAllEntries();
  const games = useMemo(() => summariseGames(entries), [entries]);
  const tracked = games.filter((g) => g.metric);
  const played = tracked.filter((g) => g.records.length > 0);
  const records = played.reduce((n, g) => n + g.records.length, 0);
  const latestBest = Math.max(0, ...played.map((g) => g.latest?.updatedAt ?? 0));

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Your games</h1>
        <p className="text-sm text-muted">
          Personal bests from every device you&apos;re signed in on. Each difficulty level and
          custom setup keeps its own best.
        </p>
      </header>

      <dl className="grid gap-3 sm:grid-cols-3">
        <Stat label="Games played" value={`${played.length} / ${tracked.length}`} />
        <Stat label="Personal bests" value={records} />
        <Stat label="Latest best" value={played.length ? timeAgo(latestBest) : "—"} />
      </dl>

      {categories.map((category) => (
        <section key={category.id} aria-labelledby={`cat-${category.id}`}>
          <h2
            id={`cat-${category.id}`}
            className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted"
          >
            {category.name}
          </h2>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {games
              .filter((g) => g.exercise.category === category.id)
              .map((game) => (
                <GameRow key={game.exercise.href} game={game} />
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Fixed width so the buttons line up down the list, whatever the row holds. */
function PlayLink({ href, name, className = "" }: { href: string; name: string; className?: string }) {
  return (
    <Link
      href={href}
      aria-label={`Play ${name}`}
      className={`w-16 shrink-0 rounded-full bg-accent py-1.5 text-center text-sm font-semibold text-white transition hover:opacity-90 active:scale-95 ${className}`}
    >
      Play
    </Link>
  );
}

function GameRow({ game }: { game: GameSummary }) {
  const { exercise, metric, records, lowerIsBetter, latest } = game;
  const play = <PlayLink href={exercise.href} name={exercise.name} />;

  // Played rows leave room on the right for the Play button, which sits outside
  // the <summary> so it isn't nested inside the expand/collapse control.
  const summary = (
    <div className={`flex items-center gap-3 py-3 pl-4 ${latest ? "pr-23" : "pr-4"}`}>
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft font-bold text-accent"
      >
        {exercise.icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{exercise.name}</p>
        <p className="truncate text-xs text-muted">
          {latest
            ? `Best set ${timeAgo(latest.updatedAt)}${latest.level ? ` · ${DIFFICULTY_NAMES[latest.level]}` : ""}`
            : metric
              ? "Not played yet"
              : "No best score kept"}
        </p>
      </div>
      {latest ? (
        <>
          <div className="text-right">
            <p className="font-semibold tabular-nums">{latest.display}</p>
            <p className="text-xs text-muted">{metric}</p>
          </div>
          <span aria-hidden className="text-muted transition group-open:rotate-90">
            ›
          </span>
        </>
      ) : (
        play
      )}
    </div>
  );

  if (!latest) return <li>{summary}</li>;

  return (
    <li className="relative">
      {/* top-4 + h-8 centres the button on the 64px summary row. */}
      <PlayLink href={exercise.href} name={exercise.name} className="absolute top-4 right-4 z-10" />
      <details className="group">
        <summary className="cursor-pointer list-none transition-colors hover:bg-accent-soft/50 [&::-webkit-details-marker]:hidden">
          {summary}
        </summary>
        <div className="flex flex-col gap-3 px-4 pb-4 sm:pl-16">
          <p className="text-xs text-muted">
            {records.length === 1 ? "1 setup" : `${records.length} setups`}.
            {lowerIsBetter && " Lower is better."}
          </p>
          <ul className="flex flex-col gap-2">
            {records.map((record) => (
              <li
                key={record.setup.join("|")}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-background px-3 py-2 text-sm"
              >
                <span className="flex flex-wrap items-center gap-1">
                  {record.level && <LevelBadge level={record.level} />}
                  {(!record.level || record.level === "custom") &&
                    record.setup.map((part, i) => (
                      <span
                        key={i}
                        className="rounded border border-border px-1.5 py-0.5 font-mono text-xs text-muted"
                      >
                        {part}
                      </span>
                    ))}
                </span>
                <span className="ml-auto font-semibold tabular-nums">{record.display}</span>
                <span className="w-24 text-right text-xs text-muted">{timeAgo(record.updatedAt)}</span>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </li>
  );
}
