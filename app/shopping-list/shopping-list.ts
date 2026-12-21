import { shuffle, type Rng } from "../lib/random";

/**
 * A grocery bank drawn from several aisles (fruit and veg, bakery, dairy, tins
 * and jars, household), so a lure is a plausible item of the same kind as the
 * studied words rather than something obviously out of place.
 */
export const ITEMS: readonly string[] = [
  // Fruit and veg
  "apple",
  "banana",
  "carrot",
  "potato",
  "onion",
  "tomato",
  "lettuce",
  "cucumber",
  "broccoli",
  "spinach",
  "orange",
  "lemon",
  "grape",
  "strawberry",
  "blueberry",
  "courgette",
  "pepper",
  "mushroom",
  "celery",
  "cabbage",
  // Bakery
  "bread",
  "bagel",
  "croissant",
  "baguette",
  "muffin",
  "scone",
  "pitta",
  "crumpet",
  "brioche",
  "doughnut",
  // Dairy
  "milk",
  "cheese",
  "butter",
  "yoghurt",
  "cream",
  "egg",
  "margarine",
  "cheddar",
  "mozzarella",
  "custard",
  // Tins and jars
  "beans",
  "soup",
  "tuna",
  "sweetcorn",
  "jam",
  "honey",
  "marmalade",
  "pickle",
  "olives",
  "lentils",
  "chickpeas",
  "marmite",
  // Household
  "bleach",
  "detergent",
  "shampoo",
  "toothpaste",
  "soap",
  "sponge",
  "foil",
  "candles",
  "matches",
  "batteries",
  "tissues",
  "binbags",
  "vinegar",
  "salt",
];

export const MIN_ITEMS = 4;
export const MAX_ITEMS = 20;

/**
 * A round's studied words, and the grid that holds them among equally many
 * lures. Targets come from the front of a shuffled bank and lures from the
 * next slice, so the two never overlap. Deterministic for a given `rng`.
 */
export function makeRound(
  items: number,
  rng: Rng = Math.random,
): { targets: string[]; options: string[] } {
  const pool = shuffle(ITEMS, rng);
  const targets = pool.slice(0, items);
  const lures = pool.slice(items, items * 2);
  return { targets, options: shuffle([...targets, ...lures], rng) };
}

/**
 * Scores a recall attempt. A word counts as a hit when it was studied whatever
 * else was picked, and anything picked that was never shown is a false pick.
 */
export function scorePicks(
  targets: readonly string[],
  picked: readonly string[],
): { hits: number; misses: number; falsePicks: number } {
  const hits = targets.filter((t) => picked.includes(t)).length;
  const falsePicks = picked.filter((p) => !targets.includes(p)).length;
  return { hits, misses: targets.length - hits, falsePicks };
}
