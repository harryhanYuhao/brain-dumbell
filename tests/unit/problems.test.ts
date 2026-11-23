import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  DIGIT_RANGE,
  DURATIONS,
  NUMBER_TYPES,
  OPERATIONS,
  TERM_RANGE,
  digitRange,
  evaluate,
  formatValue,
  generateProblem,
  problemToText,
  sanitizeSettings,
  seededRng,
  settingsKey,
  type Factor,
  type NumberType,
  type Op,
  type Problem,
  type Settings,
} from "../../app/calculation/problems";
import { isInteger, isNegative, rat } from "../../app/calculation/rational";

function settings(over: Partial<Settings> = {}): Settings {
  return {
    digits: 2,
    terms: 2,
    ops: ["+", "-"],
    numberType: "integer",
    allowNegative: false,
    durationSec: 20,
    ...over,
  };
}

const OP_SETS: Op[][] = [
  ["+"],
  ["-"],
  ["×"],
  ["÷"],
  ["^"],
  ["+", "-"],
  ["×", "÷"],
  ["+", "-", "×", "÷"],
  ["÷", "-"],
  ["×", "÷", "+", "-"],
  ["+", "^"],
  ["-", "^"],
];

const TYPES: NumberType[] = ["integer", "decimal", "fraction"];

/** Number of values shown, counting an exponent as one more number. */
const numberCount = (factors: Factor[]) =>
  factors.length + factors.filter((f) => f.exp).length;

function makeProblem(factors: Factor[], ops: Problem["ops"]): Problem {
  return { factors, ops, answer: evaluate(factors, ops) };
}

describe("evaluate", () => {
  const f = (value: bigint, exp?: number): Factor => ({ value: rat(value), exp });
  const frac = (n: bigint, d: bigint, exp?: number): Factor => ({ value: rat(n, d), exp });

  it("applies powers, then × ÷, then + −", () => {
    expect(evaluate([f(2n), f(3n), f(4n)], ["+", "×"]).n).toBe(14n);
    expect(evaluate([f(6n), f(3n), f(4n)], ["÷", "×"]).n).toBe(8n);
  });

  it("applies + and − left to right", () => {
    expect(evaluate([f(10n), f(2n), f(5n)], ["-", "-"]).n).toBe(3n);
    expect(evaluate([f(10n), f(2n), f(5n)], ["-", "+"]).n).toBe(13n);
  });

  it("evaluates a factor's exponent", () => {
    expect(evaluate([f(2n, 3), f(4n)], ["+"]).n).toBe(12n);
    expect(evaluate([frac(3n, 2n, 2)], []).n).toBe(9n);
    expect(evaluate([frac(3n, 2n, 2)], []).d).toBe(4n);
  });
});

describe("digitRange", () => {
  it("covers one-digit and multi-digit ranges", () => {
    expect(digitRange(1)).toEqual([1, 9]);
    expect(digitRange(2)).toEqual([10, 99]);
    expect(digitRange(3)).toEqual([100, 999]);
  });
});

describe("generateProblem", () => {
  it("uses the requested operators and respects the operation rules", () => {
    for (const ops of OP_SETS) {
      for (const terms of TERM_RANGE) {
        const config = settings({ ops: [...ops], terms, allowNegative: true });
        for (let seed = 1; seed <= 40; seed++) {
          const problem = generateProblem(config, seededRng(seed));
          expect(problem.ops).toHaveLength(problem.factors.length - 1);
          for (const op of problem.ops) expect(config.ops).toContain(op);
          for (let i = 0; i < problem.factors.length; i++) {
            const factor = problem.factors[i];
            if (factor.exp) {
              expect(config.ops).toContain("^");
              expect([2, 3]).toContain(factor.exp);
              // An exponent never lands on a divisor: no `a ÷ b²`.
              expect(problem.ops[i - 1]).not.toBe("÷");
            }
          }
          expect(numberCount(problem.factors)).toBeLessThanOrEqual(terms);
        }
      }
    }
  });

  it("keeps every operand inside the chosen digit range", () => {
    // With negative answers allowed the generator never has to enlarge an
    // operand, so the advertised range must hold exactly.
    for (const ops of OP_SETS) {
      for (const digits of DIGIT_RANGE) {
        const [lo, hi] = digitRange(digits);
        for (const terms of [2, 4, 8]) {
          const config = settings({
            ops: [...ops],
            digits,
            terms,
            allowNegative: true,
          });
          for (let seed = 1; seed <= 30; seed++) {
            const problem = generateProblem(config, seededRng(seed));
            for (const factor of problem.factors) {
              expect(isInteger(factor.value)).toBe(true);
              const value = Number(factor.value.n);
              expect(value).toBeGreaterThanOrEqual(lo);
              expect(value).toBeLessThanOrEqual(hi);
            }
          }
        }
      }
    }
  });

  it("keeps integer answers integers when the generator is constrained", () => {
    for (const ops of OP_SETS) {
      for (const terms of [2, 4, 8]) {
        const config = settings({ ops: [...ops], terms, allowNegative: true });
        for (let seed = 1; seed <= 30; seed++) {
          const problem = generateProblem(config, seededRng(seed));
          expect(isInteger(problem.answer)).toBe(true);
        }
      }
    }
  });

  it("keeps decimal answers terminating", () => {
    for (const ops of OP_SETS) {
      for (const terms of [2, 4, 8]) {
        const config = settings({ ops: [...ops], terms, numberType: "decimal", allowNegative: true });
        for (let seed = 1; seed <= 30; seed++) {
          const problem = generateProblem(config, seededRng(seed));
          expect(formatValue(problem.answer, "decimal")).not.toContain("/");
          for (const factor of problem.factors) {
            // Exactly one decimal place, and never a whole number like 4.0.
            expect((factor.value.n * 10n) % factor.value.d).toBe(0n);
            expect(isInteger(factor.value)).toBe(false);
            expect(factor.value.n * 10n).toBeGreaterThanOrEqual(10n * factor.value.d);
            expect(factor.value.n * 10n).toBeLessThanOrEqual(99n * factor.value.d);
          }
        }
      }
    }
  });

  it("uses fractions for fraction mode", () => {
    for (const terms of [2, 4]) {
      const config = settings({ ops: ["+", "-", "×", "÷"], terms, numberType: "fraction", allowNegative: true });
      for (let seed = 1; seed <= 30; seed++) {
        const problem = generateProblem(config, seededRng(seed));
        for (const factor of problem.factors) {
          expect(isInteger(factor.value)).toBe(false);
        }
      }
    }
  });

  it("never returns a negative answer when negatives are off", () => {
    for (const ops of OP_SETS) {
      for (const type of TYPES) {
        for (const terms of [2, 3, 8]) {
          const config = settings({ ops: [...ops], terms, numberType: type, allowNegative: false });
          for (let seed = 1; seed <= 40; seed++) {
            const problem = generateProblem(config, seededRng(seed));
            expect(isNegative(problem.answer)).toBe(false);
          }
        }
      }
    }
  });

  it("still offers subtraction when it is selected and negatives are off", () => {
    const config = settings({ ops: ["+", "-"], terms: 2, allowNegative: false });
    const seen = new Set<Op>();
    for (let seed = 1; seed <= 60; seed++) {
      generateProblem(config, seededRng(seed)).ops.forEach((op) => seen.add(op));
    }
    expect(seen).toContain("-");
  });

  it("is deterministic for a given seed", () => {
    const config = settings({ ops: ["×", "÷", "+", "-"], terms: 5, allowNegative: false });
    const a = generateProblem(config, seededRng(99));
    const b = generateProblem(config, seededRng(99));
    expect(problemToText(a, "integer")).toBe(problemToText(b, "integer"));
    expect(a.answer.n).toBe(b.answer.n);
    expect(a.answer.d).toBe(b.answer.d);
  });

  it("does not inflate operands to make division exact", () => {
    // Regression: 2÷3 used to be fixed by turning 2 into 6 or worse, e.g.
    // 60 × 40 ÷ 3 produced 8-digit operands on a 2-digit setting.
    const config = settings({ ops: ["÷"], digits: 2, terms: 2, allowNegative: true });
    for (let seed = 1; seed <= 50; seed++) {
      const problem = generateProblem(config, seededRng(seed));
      for (const factor of problem.factors) {
        expect(Number(factor.value.n)).toBeGreaterThanOrEqual(10);
        expect(Number(factor.value.n)).toBeLessThanOrEqual(99);
      }
      expect(isInteger(problem.answer)).toBe(true);
    }
  });
});

describe("problemToText", () => {
  it("renders integers and operators", () => {
    const problem = makeProblem([{ value: rat(12) }, { value: rat(7) }], ["-"]);
    expect(problemToText(problem, "integer")).toBe("12 − 7");
  });

  it("brackets fractions, divisors and exponents", () => {
    const problem = makeProblem(
      [
        { value: rat(3, 4), exp: 2 },
        { value: rat(1, 2) },
        { value: rat(3, 4) },
      ],
      ["+", "÷"],
    );
    expect(problemToText(problem, "fraction")).toBe("(3/4)² + 1/2 ÷ (3/4)");
  });

  it("uses decimal formatting for decimal problems", () => {
    const problem = makeProblem([{ value: rat(3, 2) }, { value: rat(5, 4) }], ["×"]);
    expect(problemToText(problem, "decimal")).toBe("1.5 × 1.25");
  });

  it("uses superscript digits for larger exponents", () => {
    const problem = makeProblem([{ value: rat(2), exp: 3 }], []);
    expect(problemToText(problem, "integer")).toBe("2³");
  });
});

describe("settingsKey", () => {
  it("is stable across operator order", () => {
    const a = settings({ ops: ["+", "-"] });
    const b = settings({ ops: ["-", "+"] });
    expect(settingsKey(a)).toBe(settingsKey(b));
  });

  it("changes with every setting that affects play", () => {
    const base = settings();
    const keys = new Set([
      settingsKey(base),
      settingsKey({ ...base, digits: 3 }),
      settingsKey({ ...base, terms: 3 }),
      settingsKey({ ...base, ops: ["×"] }),
      settingsKey({ ...base, numberType: "decimal" }),
      settingsKey({ ...base, allowNegative: true }),
      settingsKey({ ...base, durationSec: 30 }),
    ]);
    expect(keys.size).toBe(7);
  });
});

describe("sanitizeSettings", () => {
  it("falls back to defaults for junk", () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings("nope")).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings({})).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings({ digits: "2", terms: 2.5 })).toEqual(DEFAULT_SETTINGS);
  });

  it("clamps numbers into range", () => {
    const cleaned = sanitizeSettings({ digits: 0, terms: 99, durationSec: 17 });
    expect(cleaned.digits).toBe(DIGIT_RANGE[0]);
    expect(cleaned.terms).toBe(TERM_RANGE[1]);
    expect(cleaned.durationSec).toBe(DEFAULT_SETTINGS.durationSec);
    expect(DURATIONS).toContain(cleaned.durationSec);
  });

  it("keeps only known operations, in a canonical order", () => {
    const cleaned = sanitizeSettings({ ops: ["÷", "bogus", "^"] });
    expect(cleaned.ops).toEqual(["÷", "^"]);
    expect(OPERATIONS.map((o) => o.op)).toEqual(expect.arrayContaining(cleaned.ops));
  });

  it("falls back when no valid operation is left", () => {
    expect(sanitizeSettings({ ops: [] }).ops).toEqual(DEFAULT_SETTINGS.ops);
    expect(sanitizeSettings({ ops: ["?"] }).ops).toEqual(DEFAULT_SETTINGS.ops);
  });

  it("accepts every supported number type", () => {
    for (const { value } of NUMBER_TYPES) {
      expect(sanitizeSettings({ numberType: value }).numberType).toBe(value);
    }
    expect(sanitizeSettings({ numberType: "complex" }).numberType).toBe(DEFAULT_SETTINGS.numberType);
  });

  it("only accepts booleans for negative answers", () => {
    expect(sanitizeSettings({ allowNegative: true }).allowNegative).toBe(true);
    expect(sanitizeSettings({ allowNegative: "yes" }).allowNegative).toBe(false);
  });
});
