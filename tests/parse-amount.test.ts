import { describe, expect, it } from "vitest";
import { parseAmount } from "@/lib/parse-amount";

describe("parseAmount", () => {
  it.each([
    ["95", 95],
    ["95.5", 95.5],
    ["95,50", 95.5],
    ["€ 95", 95],
    ["95 €", 95],
    ["1.234,50", 1234.5],
    ["1,234.50", 1234.5],
    ["1.234", 1234],
    ["0,01", 0.01],
  ])("reads %s", (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });

  it.each(["", "abc", "-5", "1.2.3", "€"])("rejects %s", (input) => {
    expect(parseAmount(input)).toBeNull();
  });
});
