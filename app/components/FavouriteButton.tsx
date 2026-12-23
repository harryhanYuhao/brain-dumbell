"use client";

import { toggleFavourite, useFavourites } from "../lib/favourites";

/** A star that pins an exercise to Favourites at the top of the home page. */
export function FavouriteButton({
  href,
  name,
  className = "",
}: {
  href: string;
  name: string;
  className?: string;
}) {
  const on = useFavourites().includes(href);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`Favourite ${name}`}
      title={on ? "Remove from favourites" : "Add to favourites"}
      onClick={() => toggleFavourite(href)}
      className={`grid size-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-accent-soft ${
        on ? "text-accent" : "text-muted hover:text-foreground"
      } ${className}`}
    >
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
        <path
          d="M12 3l2.47 6.6 7.04.31-5.52 4.39 1.89 6.79L12 17.2l-5.88 3.89 1.89-6.79-5.52-4.39 7.04-.31z"
          fill={on ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
