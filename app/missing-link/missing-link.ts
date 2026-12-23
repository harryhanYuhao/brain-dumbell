import { shuffle, type Rng } from "../lib/random";
import { LINKS, type Link } from "./links";

/**
 * Compound remote associates (Mednick, 1962; Bowden & Jung-Beeman, 2003):
 * three cue words that each make a compound or phrase with one hidden word.
 * Searching methodically rarely finds it; it tends to arrive all at once,
 * which is why these puzzles are the standard way to study insight.
 */

/** Lower case, letters only, so "Ice-cream " and "icecream" compare equal. */
export function normalize(word: string) {
  return word.toLowerCase().replace(/[^a-z]/g, "");
}

/** Whether `guess` is the link's answer (or another word that fits all three). */
export function isAnswer(link: Link, guess: string) {
  const g = normalize(guess);
  return g.length > 0 && [link.answer, ...(link.also ?? [])].some((a) => normalize(a) === g);
}

/**
 * Splits a compound around the answer, e.g. "World Cup" and "cup" give
 * ["World ", "Cup", ""], so the reveal can pick out the shared word.
 */
export function splitForm(form: string, answer: string): [string, string, string] {
  const at = form.toLowerCase().indexOf(answer.toLowerCase());
  if (at < 0) return [form, "", ""];
  return [form.slice(0, at), form.slice(at, at + answer.length), form.slice(at + answer.length)];
}

/**
 * Deals puzzles from a shuffled deck that carries over from run to run, so
 * a player works through every puzzle before any comes back.
 */
export function createDeck(links: readonly Link[] = LINKS, rng: Rng = Math.random) {
  let order: Link[] = [];
  return {
    deal(count: number): Link[] {
      const hand: Link[] = [];
      while (hand.length < Math.min(count, links.length)) {
        if (order.length === 0) order = shuffle(links, rng).filter((l) => !hand.includes(l));
        hand.push(order.shift()!);
      }
      return hand;
    },
  };
}
