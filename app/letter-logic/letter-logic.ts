import type { Rng } from "../lib/random";

/**
 * Baddeley's (1968) three-minute reasoning test. Each item is a sentence about
 * the order of two letters ("B is not preceded by A") and a pair ("BA"), and
 * you say whether the pair fits. Every sentence is easy to understand given
 * time; passives and negatives just take longer to untangle, so the score is
 * how many you can get through. It was built to show the effect of nitrogen
 * narcosis on divers, and it tracks verbal intelligence well.
 */

export type Voice = "active" | "passive";
export type Polarity = "affirmative" | "negative";
export type Verb = "precedes" | "follows";

/**
 * Which sentences a run uses. "plain" keeps to affirmatives, "baddeley" is the
 * original set (active or passive, affirmative or negative), and "twisted"
 * adds "It is not true that …" and letters other than A and B.
 */
export const FORMS = ["plain", "baddeley", "twisted"] as const;
export type Forms = (typeof FORMS)[number];

export type Item = {
  sentence: string;
  /** The two letters as shown, e.g. "BA". */
  pair: string;
  /** Whether the pair fits the sentence. */
  truth: boolean;
  voice: Voice;
  polarity: Polarity;
  /** Wrapped in "It is not true that …". */
  wrapped: boolean;
};

// Letters that can't be mistaken for one another at a glance.
const LETTERS = "BDFGHKLMNPRSTVXZ";

const pick = <T,>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)];

/** The sentence's words, e.g. "A is not followed by B". */
export function phrase(subject: string, object: string, voice: Voice, polarity: Polarity, verb: Verb) {
  const not = polarity === "negative";
  if (voice === "active") {
    const base = verb === "precedes" ? "precede" : "follow";
    return not ? `${subject} does not ${base} ${object}` : `${subject} ${verb} ${object}`;
  }
  const participle = verb === "precedes" ? "preceded" : "followed";
  return `${subject} is ${not ? "not " : ""}${participle} by ${object}`;
}

/**
 * Whether the sentence puts its subject (the first letter named) first.
 * "A precedes B" and "A is followed by B" do; each negation flips it.
 */
export function subjectFirst(voice: Voice, polarity: Polarity, verb: Verb, wrapped = false) {
  let first = (voice === "active") === (verb === "precedes");
  if (polarity === "negative") first = !first;
  if (wrapped) first = !first;
  return first;
}

/** One item, true or false with equal odds. */
export function makeItem(forms: Forms, rng: Rng = Math.random): Item {
  let a = "A";
  let b = "B";
  if (forms === "twisted") {
    a = pick([...LETTERS], rng);
    b = pick([...LETTERS].filter((l) => l !== a), rng);
  }
  const [subject, object] = rng() < 0.5 ? [a, b] : [b, a];
  const voice = pick(["active", "passive"] as const, rng);
  const polarity: Polarity = forms === "plain" ? "affirmative" : pick(["affirmative", "negative"] as const, rng);
  const verb = pick(["precedes", "follows"] as const, rng);
  const wrapped = forms === "twisted" && rng() < 0.5;
  const truth = rng() < 0.5;
  const first = subjectFirst(voice, polarity, verb, wrapped);
  const pair = first === truth ? subject + object : object + subject;
  const words = phrase(subject, object, voice, polarity, verb);
  return {
    sentence: wrapped ? `It is not true that ${words}.` : `${words}.`,
    pair,
    truth,
    voice,
    polarity,
    wrapped,
  };
}

/** A new item that isn't the same as `previous`, so the screen always changes. */
export function nextItem(forms: Forms, previous: Item | null, rng: Rng = Math.random): Item {
  for (let i = 0; i < 20; i++) {
    const item = makeItem(forms, rng);
    if (!previous || item.sentence !== previous.sentence || item.pair !== previous.pair) return item;
  }
  return makeItem(forms, rng);
}

export type Answer = { item: Item; said: boolean; rt: number };

/** Right minus wrong, never below zero: guessing at random scores nothing. */
export function netScore(answers: readonly Answer[]) {
  const right = answers.filter((a) => a.said === a.item.truth).length;
  return Math.max(0, right - (answers.length - right));
}

export type Kind = { voice: Voice; polarity: Polarity; label: string };
export const KINDS: readonly Kind[] = [
  { voice: "active", polarity: "affirmative", label: "Active" },
  { voice: "passive", polarity: "affirmative", label: "Passive" },
  { voice: "active", polarity: "negative", label: "Negative" },
  { voice: "passive", polarity: "negative", label: "Passive negative" },
];
