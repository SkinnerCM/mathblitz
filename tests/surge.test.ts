import { describe, expect, it } from "vitest";

import { stepSurge, stepThird } from "../web/src/ui/motion";

describe("overdrive", () => {
  it("needs about twenty-two seconds of a high streak to take the first full step", () => {
    let surge = 0;
    for (let i = 0; i < 216; i += 1) surge = stepSurge(surge, true, 0.1);
    expect(surge).toBeGreaterThan(0.95);
    expect(surge).toBeLessThan(1.05);
  });

  it("keeps climbing with no ceiling and eases off faster than it rose", () => {
    let surge = 0;
    for (let i = 0; i < 648; i += 1) surge = stepSurge(surge, true, 0.1);
    expect(surge).toBeGreaterThan(2.9);
    const peaked = surge;
    for (let i = 0; i < 90; i += 1) surge = stepSurge(surge, false, 0.1);
    expect(surge).toBeLessThan(peaked * 0.45);
    expect(surge).toBeGreaterThan(peaked * 0.25);
  });

  it("keeps the third wheel out until the first two have already been glowing", () => {
    let third = 0;
    let hold = 0;
    for (let i = 0; i < 40; i += 1) ({ third, hold } = stepThird(third, hold, true, 0.1));
    expect(hold).toBeGreaterThan(3.9);
    expect(hold).toBeLessThan(4.1);
    expect(third).toBeLessThan(0.02);
    for (let i = 0; i < 100; i += 1) ({ third, hold } = stepThird(third, hold, true, 0.1));
    expect(third).toBeGreaterThan(0.55);
    expect(third).toBeLessThan(0.75);
    for (let i = 0; i < 160; i += 1) ({ third, hold } = stepThird(third, hold, false, 0.1));
    expect(third).toBeLessThan(0.25);
  });
});
