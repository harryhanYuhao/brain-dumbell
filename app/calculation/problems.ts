import {
  add,
  div,
  format,
  isInteger,
  isNegative,
  mul,
  pow,
  rat,
  sub,
  type Rational,
} from "./rational";
import { shuffle, type Rng } from "../lib/random";

export type Op = "+" | "-" | "×" | "÷" | "^";
type BinaryOp = Exclude<Op, "^">;
export type NumberType = "integer" | "decimal" | "fraction";

export type Settings = {
  digits: number;
  terms: number;
  ops: Op[];
  numberType: NumberType;
  allowNegative: boolean;
  durationSec: number;
};

export const DEFAULT_SETTINGS: Settings = {
  digits: 2,
  terms: 2,
  ops: ["+", "-"],
  numberType: "integer",
  allowNegative: false,
  durationSec: 20,
};

export const DIGIT_RANGE = [1, 6] as const;
export const TERM_RANGE = [2, 8] as const;
export const DURATIONS = [15, 20, 30, 60, 120];

export const OPERATIONS: { op: Op; label: string; symbol: string }[] = [
  { op: "+", label: "Addition", symbol: "+" },
  { op: "-", label: "Subtraction", symbol: "−" },
  { op: "×", label: "Multiplication", symbol: "×" },
  { op: "÷", label: "Division", symbol: "÷" },
  { op: "^", label: "Exponent", symbol: "xⁿ" },
];

export const NUMBER_TYPES: { value: NumberType; label: string }[] = [
  { value: "integer", label: "Integers" },
  { value: "decimal", label: "Decimals" },
  { value: "fraction", label: "Fractions" },
];

/** A number in the expression, optionally raised to a small power. */
export type Factor = { value: Rational; exp?: number };

/** factors[i] and factors[i + 1] are joined by ops[i]. */
export type Problem = { factors: Factor[]; ops: BinaryOp[]; answer: Rational };

export { seededRng, type Rng } from "../lib/random";

function randInt(rng: Rng, min: number, max: number) {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick<T>(rng: Rng, items: T[]): T {
  return items[Math.floor(rng() * items.length)];
}

export function digitRange(digits: number): [number, number] {
  return [digits === 1 ? 1 : 10 ** (digits - 1), 10 ** digits - 1];
}

function randomOperand(s: Settings, rng: Rng): Rational {
  const [lo, hi] = digitRange(s.digits);
  for (;;) {
    if (s.numberType === "fraction") {
      // Numerator and denominator each have `digits` digits; skip whole numbers.
      const value = rat(randInt(rng, lo, hi), randInt(rng, Math.max(lo, 2), hi));
      if (!isInteger(value)) return value;
    } else if (s.numberType === "decimal") {
      // One decimal place: 2 digits → 1.0–9.9; skip values like 4.0.
      const n = randInt(rng, lo, hi);
      if (n % 10 !== 0) return rat(n, 10);
    } else {
      return rat(randInt(rng, lo, hi));
    }
  }
}

function factorValue(f: Factor) {
  return f.exp ? pow(f.value, f.exp) : f.value;
}

/** Evaluates with the usual precedence: powers, then × ÷, then + − left to right. */
export function evaluate(factors: Factor[], ops: BinaryOp[]): Rational {
  const terms = [factorValue(factors[0])];
  const addOps: BinaryOp[] = [];
  ops.forEach((op, i) => {
    const v = factorValue(factors[i + 1]);
    const last = terms.length - 1;
    if (op === "×") terms[last] = mul(terms[last], v);
    else if (op === "÷") terms[last] = div(terms[last], v);
    else {
      addOps.push(op);
      terms.push(v);
    }
  });
  return addOps.reduce(
    (acc, op, i) => (op === "+" ? add : sub)(acc, terms[i + 1]),
    terms[0],
  );
}

function gcdBig(a: bigint, b: bigint): bigint {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
}

/** Smallest integer ≥ a / b, for a ≥ 0 and b > 0. */
function ceilDiv(a: bigint, b: bigint): bigint {
  return (a + b - 1n) / b;
}

/** Numbers with only 2 and 5 as prime factors, e.g. 16 or 125. */
function smoothInRange([lo, hi]: readonly [number, number]): number[] {
  const out: number[] = [];
  for (let twos = 1; twos <= hi; twos *= 2) {
    for (let value = twos; value <= hi; value *= 5) {
      // A decimal operand of x.0 is skipped, so its divisors skip those too.
      if (value >= lo && value % 10 !== 0) out.push(value);
    }
  }
  return out;
}

function divisorsInRange(value: bigint, [lo, hi]: readonly [number, number]): number[] {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0) return [];
  const out: number[] = [];
  for (let i = 1; i * i <= n; i++) {
    if (n % i !== 0) continue;
    const pair = n / i;
    if (i >= lo && i <= hi) out.push(i);
    if (pair !== i && pair >= lo && pair <= hi) out.push(pair);
  }
  return out;
}

/**
 * Builds one problem. Divisions are made exact while placing the divisor, so
 * every operand stays inside the chosen digit range: for `a × b ÷ c` the last
 * factor is replaced with a multiple of `c` instead of inflating an earlier
 * one. When a division cannot be exact (e.g. a third `÷` in a row), another
 * operator is used or the problem stops early rather than showing giant numbers.
 */
function generateOnce(s: Settings, rng: Rng): Problem {
  const [lo, hi] = digitRange(s.digits);
  const factors: Factor[] = [{ value: randomOperand(s, rng) }];
  const ops: BinaryOp[] = [];
  let prev: Op | null = null;

  /** Index of the first factor in the current multiplicative term. */
  const termStart = () => {
    let i = factors.length - 1;
    while (i > 0 && (ops[i - 1] === "×" || ops[i - 1] === "÷")) i--;
    return i;
  };
  const termValue = () => evaluate(factors.slice(termStart()), ops.slice(termStart()));
  const addFactor = (op: BinaryOp, value: Rational) => {
    ops.push(op);
    factors.push({ value });
  };

  function tryPower() {
    const base = factors[factors.length - 1];
    // Cubes only for small bases — 37³ is not mental maths.
    const small = base.value.n <= 12n && base.value.d <= 12n;
    base.exp = small ? randInt(rng, 2, 3) : 2;
    return true;
  }

  function tryIntegerDivision() {
    const lastIndex = factors.length - 1;
    const last = factors[lastIndex];
    const term = termValue();
    if (prev !== "÷") {
      // The last factor is a numerator: replace it with a multiple of the
      // divisor so the quotient is exact without leaving the digit range.
      const coef = div(term, last.value);
      // Prefer a quotient above 1; a×a÷a style questions are not interesting.
      let trivial: { divisor: bigint; k: bigint } | null = null;
      for (let attempt = 0; attempt < 30; attempt++) {
        const divisor = BigInt(randInt(rng, lo, hi));
        const step = (coef.d * divisor) / gcdBig(coef.n, coef.d * divisor);
        const kLo = ceilDiv(BigInt(lo), step);
        const kHi = BigInt(hi) / step;
        if (kLo > kHi) continue;
        if (kHi < 2n) {
          if (!trivial) trivial = { divisor, k: kLo };
          continue;
        }
        const minK = kLo > 2n ? kLo : 2n;
        const k = minK + BigInt(Math.floor(rng() * Number(kHi - minK + 1n)));
        last.value = rat(step * k);
        addFactor("÷", rat(divisor));
        return true;
      }
      if (!trivial) return false;
      last.value = rat((coef.d * trivial.divisor * trivial.k) / gcdBig(coef.n, coef.d * trivial.divisor));
      addFactor("÷", rat(trivial.divisor));
      return true;
    }
    // Dividing again: the divisor must divide the running term exactly.
    const divisors = divisorsInRange(term.n, [lo, hi]);
    if (divisors.length === 0) return false;
    const proper = divisors.filter((d) => BigInt(d) < term.n);
    const divisor = pick(rng, proper.length ? proper : divisors);
    addFactor("÷", rat(divisor));
    return true;
  }

  function tryApply(op: Op) {
    if (op === "^") return tryPower();
    if (op === "÷") {
      if (s.numberType === "fraction") {
        addFactor("÷", randomOperand(s, rng));
        return true;
      }
      if (s.numberType === "decimal") {
        // Divisors with only 2 and 5 as prime factors keep the answer decimal.
        const divisors = smoothInRange([lo, hi]);
        if (divisors.length === 0) return false;
        addFactor("÷", rat(pick(rng, divisors), 10));
        return true;
      }
      return tryIntegerDivision();
    }
    addFactor(op, randomOperand(s, rng));
    return true;
  }

  // Every operation consumes one more number (an exponent counts as a number).
  for (let i = 1; i < s.terms; i++) {
    // No stacked powers (3^2^3), no powers as divisors (÷ 58²) and no division
    // straight after a power (the base would no longer scale linearly).
    const choices = s.ops.filter(
      (op) => !(op === "^" && (prev === "^" || prev === "÷")) && !(op === "÷" && prev === "^"),
    );
    if (choices.length === 0) break;
    let applied = false;
    for (const op of shuffle(choices, rng)) {
      if (tryApply(op)) {
        prev = op;
        applied = true;
        break;
      }
    }
    if (!applied) break;
  }

  return { factors, ops, answer: evaluate(factors, ops) };
}

/**
 * Makes a negative answer non-negative. When the first term is a lone number
 * the exact deficit is added to it; otherwise the first factor is scaled by an
 * integer, which keeps every division in that term exact.
 */
function makeNonNegative(factors: Factor[], ops: BinaryOp[]) {
  const answer = evaluate(factors, ops);
  if (!isNegative(answer)) return;
  const deficit = rat(-answer.n, answer.d);
  const firstIsLone = !factors[0].exp && (ops[0] === undefined || ops[0] === "+" || ops[0] === "-");
  if (firstIsLone) {
    factors[0].value = add(factors[0].value, deficit);
    return;
  }
  const saved = factors[0].value;
  const scaled = (m: bigint) => {
    factors[0].value = mul(saved, rat(m));
    return evaluate(factors, ops);
  };
  let lo = 1n;
  let hi = 2n;
  while (isNegative(scaled(hi))) {
    lo = hi;
    hi *= 2n;
  }
  while (hi - lo > 1n) {
    const mid = (lo + hi) / 2n;
    if (isNegative(scaled(mid))) lo = mid;
    else hi = mid;
  }
  scaled(hi);
}

export function generateProblem(s: Settings, rng: Rng = Math.random): Problem {
  let problem = generateOnce(s, rng);
  for (let tries = 0; !s.allowNegative && isNegative(problem.answer) && tries < 20; tries++) {
    problem = generateOnce(s, rng);
  }
  // Still negative (e.g. a long run of subtractions): enlarge the first
  // number so the answer becomes positive.
  if (!s.allowNegative) makeNonNegative(problem.factors, problem.ops);
  problem.answer = evaluate(problem.factors, problem.ops);
  return problem;
}

const SUPERSCRIPT = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const OP_TEXT: Record<BinaryOp, string> = { "+": "+", "-": "−", "×": "×", "÷": "÷" };

export function formatValue(value: Rational, type: NumberType) {
  return format(value, type === "fraction" ? "fraction" : "decimal");
}

/** Plain-text rendering, e.g. "(3/4)² + 1/2". */
export function problemToText(p: Problem, type: NumberType) {
  return p.factors
    .map((f, i) => {
      let text = formatValue(f.value, type);
      const op = i === 0 ? null : p.ops[i - 1];
      if (!isInteger(f.value) && type === "fraction" && (f.exp || op === "÷")) {
        text = `(${text})`;
      }
      if (f.exp) text += [...String(f.exp)].map((d) => SUPERSCRIPT[+d]).join("");
      return op ? `${OP_TEXT[op]} ${text}` : text;
    })
    .join(" ");
}

export function settingsKey(s: Settings) {
  const ops = OPERATIONS.map((o) => o.op).filter((op) => s.ops.includes(op));
  return [s.digits, s.terms, ops.join(""), s.numberType, s.allowNegative ? "neg" : "pos", s.durationSec].join("|");
}

export function sanitizeSettings(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS;
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<Record<keyof Settings, unknown>>;
  const clampInt = (v: unknown, [lo, hi]: readonly [number, number], fallback: number) =>
    typeof v === "number" && Number.isInteger(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
  const validOps = OPERATIONS.map((o) => o.op);
  const ops = Array.isArray(r.ops) ? validOps.filter((op) => (r.ops as unknown[]).includes(op)) : [];
  return {
    digits: clampInt(r.digits, DIGIT_RANGE, d.digits),
    terms: clampInt(r.terms, TERM_RANGE, d.terms),
    ops: ops.length ? ops : d.ops,
    numberType: NUMBER_TYPES.some((t) => t.value === r.numberType) ? (r.numberType as NumberType) : d.numberType,
    allowNegative: typeof r.allowNegative === "boolean" ? r.allowNegative : d.allowNegative,
    durationSec: DURATIONS.includes(r.durationSec as number) ? (r.durationSec as number) : d.durationSec,
  };
}
