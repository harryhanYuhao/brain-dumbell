import { shuffle, type Rng } from "../lib/random";

/**
 * The Wisconsin Card Sorting Test (Grant & Berg, 1948), as shortened by Nelson
 * (1976). Four key cards lie on the table; each new card goes under one of
 * them, matched by colour, shape or number. Nobody says which: the only
 * feedback is right or wrong, and after a run of right answers the rule
 * changes without warning. Sticking with the old rule after it has changed
 * (a perseverative error) is the classic sign of a mind that won't let go,
 * first described in patients with frontal lobe damage (Milner, 1963).
 */

export const DIMENSIONS = ["colour", "shape", "number"] as const;
export type Dimension = (typeof DIMENSIONS)[number];

export const COLOURS = ["red", "green", "yellow", "blue"] as const;
export const SHAPES = ["triangle", "star", "cross", "circle"] as const;

/** Each part is 0–3: an index into COLOURS and SHAPES, and the count minus one. */
export type Card = { colour: number; shape: number; count: number };

/** One red triangle, two green stars, three yellow crosses, four blue circles. */
export const KEY_CARDS: readonly Card[] = [0, 1, 2, 3].map((i) => ({ colour: i, shape: i, count: i }));

/** "clear" cards match each key card on one thing at most; "full" is every card bar the four keys. */
export const DECKS = ["clear", "full"] as const;
export type Deck = (typeof DECKS)[number];

/** The key card that `card` goes under when sorting by `rule`. */
export function matchFor(card: Card, rule: Dimension) {
  return rule === "colour" ? card.colour : rule === "shape" ? card.shape : card.count;
}

/** Spoken description, e.g. "3 yellow crosses". */
export function describe(card: Card) {
  const n = card.count + 1;
  const shape = SHAPES[card.shape];
  const plural = n === 1 ? shape : shape === "cross" ? "crosses" : `${shape}s`;
  return `${n} ${COLOURS[card.colour]} ${plural}`;
}

/**
 * Every card in a deck. In a "clear" deck colour, shape and number each point
 * to a different key card (Nelson's 24 unambiguous cards), so right or wrong
 * always tells you something. A "full" deck also has cards that match one key
 * card two ways, as in the original test, so a "right" can't always say why.
 */
export function makeDeck(deck: Deck): Card[] {
  const cards: Card[] = [];
  for (let colour = 0; colour < 4; colour++) {
    for (let shape = 0; shape < 4; shape++) {
      for (let count = 0; count < 4; count++) {
        const distinct = colour !== shape && shape !== count && colour !== count;
        const key = colour === shape && shape === count;
        if (deck === "clear" ? distinct : !key) cards.push({ colour, shape, count });
      }
    }
  }
  return cards;
}

const same = (a: Card, b: Card) => a.colour === b.colour && a.shape === b.shape && a.count === b.count;

/** `n` cards: whole shuffled decks back to back, never the same card twice running. */
export function dealCards(n: number, deck: Deck, rng: Rng = Math.random): Card[] {
  const base = makeDeck(deck);
  const out: Card[] = [];
  while (out.length < n) {
    let next = shuffle(base, rng);
    const last = out.at(-1);
    if (last && same(next[0], last)) next = [...next.slice(1), next[0]];
    out.push(...next);
  }
  return out.slice(0, n);
}

export type SortState = {
  rule: Dimension;
  /** The rule before the latest change: an error that fits it is perseverative. */
  previous: Dimension | null;
  /** Right answers in a row under the current rule. */
  streak: number;
  /** Rules completed so far. */
  found: number;
};

/** The first rule is colour, as in the original test. */
export const startSort = (): SortState => ({ rule: "colour", previous: null, streak: 0, found: 0 });

export type Sorted = { state: SortState; correct: boolean; perseverative: boolean; changed: boolean };

/**
 * Sorts `card` under key card `choice`. `target` right answers in a row
 * complete the rule, and the next one is one of the other two at random, so
 * the order can't be learned.
 */
export function sortCard(
  state: SortState,
  card: Card,
  choice: number,
  target: number,
  rng: Rng = Math.random,
): Sorted {
  const correct = matchFor(card, state.rule) === choice;
  if (!correct) {
    const perseverative = state.previous !== null && matchFor(card, state.previous) === choice;
    return { state: { ...state, streak: 0 }, correct, perseverative, changed: false };
  }
  const streak = state.streak + 1;
  if (streak < target) return { state: { ...state, streak }, correct, perseverative: false, changed: false };
  const others = DIMENSIONS.filter((d) => d !== state.rule);
  const rule = others[Math.min(others.length - 1, Math.floor(rng() * others.length))];
  return {
    state: { rule, previous: state.rule, streak: 0, found: state.found + 1 },
    correct,
    perseverative: false,
    changed: true,
  };
}
