import { describe, expect, it } from "vitest";

import { centsToInput, generateSlug, normalizeSlug, parseBRLToCents, SLUG_PATTERN } from "@/lib/money";

describe("money and slug helpers", () => {
  it("parses BRL inputs to positive integer cents", () => {
    expect(parseBRLToCents("97,00")).toBe(9700);
    expect(parseBRLToCents("R$ 1.299,90")).toBe(129_990);
    expect(parseBRLToCents("49.5")).toBe(4950);
    expect(parseBRLToCents("0")).toBeNull();
    expect(parseBRLToCents("-10")).toBeNull();
    expect(parseBRLToCents("")).toBeNull();
    expect(parseBRLToCents("abc")).toBeNull();
  });

  it("formats cents back to BRL input string", () => {
    expect(centsToInput(9700)).toBe("97,00");
    expect(centsToInput(5)).toBe("0,05");
  });

  it("normalizes and generates valid slugs", () => {
    expect(normalizeSlug("Curso de Design 3D!")).toBe("curso-de-design-3d");
    const generated = generateSlug("Mentoria VIP");
    expect(SLUG_PATTERN.test(generated)).toBe(true);
    expect(SLUG_PATTERN.test(generateSlug())).toBe(true);
  });
});
