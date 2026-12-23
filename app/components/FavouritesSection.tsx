"use client";

import { exercises } from "../exercises";
import { useFavourites } from "../lib/favourites";
import { ExerciseSection } from "./ExerciseCard";

/**
 * The player's favourite exercises, pinned above the categories. Renders
 * nothing until there is at least one (and on the server, which can't see them).
 */
export function FavouritesSection() {
  const favourites = useFavourites();
  const pinned = favourites.flatMap((href) => exercises.filter((e) => e.href === href));
  if (pinned.length === 0) return null;
  return (
    <ExerciseSection
      id="favourites"
      name="Favourites"
      blurb="Your pinned games. Tap a star to add or remove one."
      exercises={pinned}
    />
  );
}
