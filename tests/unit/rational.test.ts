import { describe, expect, it } from "vitest";
import {
  add,
  div,
  eq,
  format,
  isInteger,
  isNegative,
  mul,
  parseRational,
  pow,
  rat,
  sub,
  type Rational,
} from "../../app/calculation/rational";

/** Describes a rational as "n/d" so failures read clearly. */
const text = (value: Rational | null) => (value ? `${value.n}/${value.d}` : "null");

describe("rat", () => {
  it("reduces to lowest terms", () => {
    expect(text(rat(6, 4))).toBe("3/2");
    expect(text(rat(-6, 4))).toBe("-3/2");
    expect(text(rat(6, -4))).toBe("-3/2");
    expect(text(rat(-6, -4))).toBe("3/2");
  });

  it("normalises zero and whole numbers", () => {
    expect(text(rat(0, 5))).toBe("0/1");
    expect(text(rat(0, -5))).toBe("0/1");
    expect(text(rat(7))).toBe("7/1");
  });

  it("rejects a zero denominator", () => {
    expect(() => rat(1, 0)).toThrow(RangeError);
  });
});

describe("arithmetic", () => {
  it("adds, subtracts, multiplies and divides", () => {
    expect(text(add(rat(1, 2), rat(1, 3)))).toBe("5/6");
    expect(text(sub(rat(1, 2), rat(1, 3)))).toBe("1/6");
    expect(text(mul(rat(2, 3), rat(3, 4)))).toBe("1/2");
    expect(text(div(rat(2, 3), rat(4, 5)))).toBe("5/6");
  });

  it("is exact where floats are not", () => {
    expect(eq(add(rat(1, 10), rat(2, 10)), rat(3, 10))).toBe(true);
    expect(eq(mul(rat(1, 3), rat(3)), rat(1))).toBe(true);
  });

  it("raises to a power", () => {
    expect(text(pow(rat(3, 2), 2))).toBe("9/4");
    expect(text(pow(rat(2), 3))).toBe("8/1");
    expect(text(pow(rat(5), 0))).toBe("1/1");
  });

  it("reports sign and integrality", () => {
    expect(isInteger(rat(4, 2))).toBe(true);
    expect(isInteger(rat(3, 2))).toBe(false);
    expect(isNegative(rat(-1, 3))).toBe(true);
    expect(isNegative(rat(1, 3))).toBe(false);
    expect(isNegative(rat(0))).toBe(false);
  });
});

describe("parseRational", () => {
  it.each([
    ["12", 12n, 1n],
    ["-3", -3n, 1n],
    ["−3", -3n, 1n],
    ["3/4", 3n, 4n],
    ["1/-2", -1n, 2n],
    ["-1 1/2", -3n, 2n],
    ["2 1/4", 9n, 4n],
    ["2.75", 11n, 4n],
    ["-0.5", -1n, 2n],
    [".5", 1n, 2n],
    ["5.", 5n, 1n],
    ["  1 1/2  ", 3n, 2n],
  ])("parses %s", (input, expectedN, expectedD) => {
    expect(text(parseRational(input))).toBe(`${expectedN}/${expectedD}`);
  });

  it.each([
    "",
    "   ",
    "abc",
    "1/0",
    "1 1/0",
    "1.2.3",
    "1/",
    "/2",
    "1 2",
    "--3",
    "1,5",
  ])("rejects %j", (input) => {
    expect(parseRational(input)).toBeNull();
  });
});

describe("format", () => {
  it("formats fractions", () => {
    expect(format(rat(3, 2))).toBe("3/2");
    expect(format(rat(-3, 2))).toBe("-3/2");
    expect(format(rat(8, 4))).toBe("2");
  });

  it("formats terminating decimals with no float noise", () => {
    expect(format(rat(3, 2), "decimal")).toBe("1.5");
    expect(format(rat(-3, 2), "decimal")).toBe("-1.5");
    expect(format(rat(1, 8), "decimal")).toBe("0.125");
    expect(format(rat(-1, 8), "decimal")).toBe("-0.125");
    expect(format(rat(1, 2), "decimal")).toBe("0.5");
    expect(format(rat(111, 100), "decimal")).toBe("1.11");
  });

  it("falls back to a fraction when the decimal never terminates", () => {
    expect(format(rat(1, 3), "decimal")).toBe("1/3");
    expect(format(rat(2, 7), "decimal")).toBe("2/7");
  });
});
