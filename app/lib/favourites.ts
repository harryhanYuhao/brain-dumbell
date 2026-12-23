import { exercises } from "../exercises";
import { createStoredValue } from "./stored-value";

/**
 * The player's favourite exercises, by link, in the order they were added.
 * Synced to the account like every other "brain-dumbell:" key; the most
 * recent list wins (see policyFor).
 */
export const FAVOURITES_KEY = "brain-dumbell:favourites";

const known = new Set(exercises.map((e) => e.href));

/** Keeps each known exercise once, so a removed game or junk can't break the list. */
export function sanitizeFavourites(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((h): h is string => typeof h === "string" && known.has(h)))];
}

const store = createStoredValue<string[]>(FAVOURITES_KEY, [], sanitizeFavourites);

export const useFavourites = store.useValue;

/** Adds the exercise to the end of the favourites, or removes it if it's there. */
export function toggleFavourite(href: string) {
  const list = store.read();
  store.save(list.includes(href) ? list.filter((h) => h !== href) : [...list, href]);
}
