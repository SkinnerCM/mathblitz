import { describe, expect, it } from "vitest";

import { MOMENTUM_SCALE, ringStage, setMomentumLevel, stepSurge, stepThird } from "../web/src/ui/motion";

describe("ring stages", () => {
  it("keeps the rings faint, then white, then toothed, then slowly glowing", () => {
    expect(ringStage(0)).toMatchObject({ white: 0, teeth: 0, glow: 0, surge: false, third: false });
    expect(ringStage(7)).toMatchObject({ white: 1, teeth: 0, glow: 0 });
    expect(ringStage(9).teeth).toBe(1);
    expect(ringStage(9).glow).toBe(0);
    expect(ringStage(16).glow).toBe(0);
    expect(ringStage(21).glow).toBeGreaterThan(0.4);
    expect(ringStage(21).glow).toBeLessThan(0.6);
    expect(ringStage(26)).toMatchObject({ glow: 1, shapes: 0, surge: false, third: false });
    expect(ringStage(34)).toMatchObject({ shapes: 1, surge: true, third: false });
    expect(ringStage(42).third).toBe(true);
  });

  it("makes easy 20% sooner and hard 10% later than these same gates", () => {
    expect(MOMENTUM_SCALE.easy).toBe(0.8);
    expect(MOMENTUM_SCALE.medium).toBe(1);
    expect(MOMENTUM_SCALE.hard).toBe(1.1);
    const easy = MOMENTUM_SCALE.easy;
    const hard = MOMENTUM_SCALE.hard;
    expect(ringStage(7 * easy, easy)).toMatchObject({ white: 1, teeth: 0, glow: 0 });
    expect(ringStage(9 * easy, easy).teeth).toBe(1);
    expect(ringStage(9 * easy, easy).glow).toBe(0);
    expect(ringStage(16 * easy, easy).glow).toBe(0);
    expect(ringStage(21 * easy, easy).glow).toBeCloseTo(0.5);
    expect(ringStage(26 * easy, easy)).toMatchObject({ glow: 1, shapes: 0, surge: false, third: false });
    expect(ringStage(34 * easy, easy)).toMatchObject({ shapes: 1, surge: true, third: false });
    expect(ringStage(42 * easy, easy).third).toBe(true);
    expect(ringStage(7 * hard, hard)).toMatchObject({ white: 1, teeth: 0, glow: 0 });
    expect(ringStage(16 * hard, hard).glow).toBe(0);
    expect(ringStage(42, hard).third).toBe(false);
    expect(ringStage(42 * hard, hard).third).toBe(true);
    try {
      setMomentumLevel("easy");
      expect(ringStage(7 * easy).white).toBe(1);
      setMomentumLevel("hard");
      expect(ringStage(7).white).toBeLessThan(1);
    } finally {
      setMomentumLevel("medium");
    }
    expect(ringStage(7).white).toBe(1);
  });
});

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
