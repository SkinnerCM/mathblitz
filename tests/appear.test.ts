import { describe, expect, it } from "vitest";

import { APPEAR_SECONDS, appearAmount } from "../web/src/ui/appear";

describe("session fade", () => {
  it("stays almost absent through the first half of the fade", () => {
    expect(appearAmount(0)).toBe(0);
    expect(appearAmount(-3)).toBe(0);
    expect(appearAmount(APPEAR_SECONDS * 0.25)).toBeLessThan(0.01);
    expect(appearAmount(APPEAR_SECONDS * 0.5)).toBeLessThan(0.07);
  });

  it("uses a twenty second fade", () => {
    expect(APPEAR_SECONDS).toBe(20);
  });

  it("is fully present only at the end of the fade", () => {
    expect(appearAmount(APPEAR_SECONDS)).toBe(1);
    expect(appearAmount(APPEAR_SECONDS + 20)).toBe(1);
    expect(appearAmount(APPEAR_SECONDS * 0.8)).toBeGreaterThan(0.3);
    expect(appearAmount(APPEAR_SECONDS * 0.8)).toBeLessThan(0.5);
  });
});
