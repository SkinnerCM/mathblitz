import { describe, expect, it } from "vitest";

import { stepSurge } from "../web/src/ui/motion";

describe("overdrive", () => {
  it("needs about thirty seconds of a high streak to take the first full step", () => {
    let surge = 0;
    for (let i = 0; i < 300; i += 1) surge = stepSurge(surge, true, 0.1);
    expect(surge).toBeGreaterThan(0.95);
    expect(surge).toBeLessThan(1.05);
  });

  it("keeps climbing with no ceiling and eases off faster than it rose", () => {
    let surge = 0;
    for (let i = 0; i < 900; i += 1) surge = stepSurge(surge, true, 0.1);
    expect(surge).toBeGreaterThan(2.9);
    const peaked = surge;
    for (let i = 0; i < 90; i += 1) surge = stepSurge(surge, false, 0.1);
    expect(surge).toBeLessThan(peaked * 0.45);
    expect(surge).toBeGreaterThan(peaked * 0.25);
  });
});
