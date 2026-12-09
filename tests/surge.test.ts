import { describe, expect, it } from "vitest";

import { MOMENTUM_SCALE, ringRadii, ringStage, setMomentumLevel, stepSurge, stepThird } from "../web/src/ui/motion";
import { freezePace, noteAnswer, paceNow, resetPace, thawPace } from "../web/src/ui/pace";

describe("ring stages", () => {
  it("keeps the rings faint, then white, then toothed, then slowly glowing", () => {
    expect(ringStage(0)).toMatchObject({ white: 0, teeth: 0, glow: 0, surge: false, third: false, fourth: false, fifth: false });
    expect(ringStage(7)).toMatchObject({ white: 1, teeth: 0, glow: 0 });
    expect(ringStage(9).teeth).toBe(1);
    expect(ringStage(9).glow).toBe(0);
    expect(ringStage(16).glow).toBe(0);
    expect(ringStage(21).glow).toBeGreaterThan(0.4);
    expect(ringStage(21).glow).toBeLessThan(0.6);
    expect(ringStage(26)).toMatchObject({ glow: 1, shapes: 0, surge: false, third: false });
    expect(ringStage(34)).toMatchObject({ shapes: 1, surge: true, third: false });
    expect(ringStage(42).third).toBe(true);
    expect(ringStage(84)).toMatchObject({ third: true, fourth: true, fifth: false });
    expect(ringStage(126)).toMatchObject({ fourth: true, fifth: true });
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
    expect(ringStage(84 * easy - 0.01, easy).fourth).toBe(false);
    expect(ringStage(84 * easy, easy).fourth).toBe(true);
    expect(ringStage(126 * easy - 0.01, easy).fifth).toBe(false);
    expect(ringStage(126 * easy, easy).fifth).toBe(true);
    expect(ringStage(84 * hard - 0.01, hard).fourth).toBe(false);
    expect(ringStage(84 * hard, hard).fourth).toBe(true);
    expect(ringStage(126 * hard - 0.01, hard).fifth).toBe(false);
    expect(ringStage(126 * hard, hard).fifth).toBe(true);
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

describe("singularity pace freeze", () => {
  it("preserves steady progress and tempo across the card pause", () => {
    resetPace();
    noteAnswer(true, 1, 0);
    noteAnswer(true, 1, 800);
    noteAnswer(true, 1, 1600);
    noteAnswer(true, 1, 2400);
    const before = paceNow();
    expect(before.steady).toBe(2);

    freezePace(2400);
    expect(paceNow()).toEqual(before);
    thawPace(22400);
    expect(paceNow()).toEqual(before);

    const after = noteAnswer(true, 1, 23200);
    expect(after.steady).toBe(3);
    expect(after.tempo).toBeGreaterThanOrEqual(before.tempo);
    resetPace();
  });
});

describe("momentum ring geometry", () => {
  it("keeps all five rings ordered, visible, and inside the short-edge budget", () => {
    const bound = 540;
    const withoutOuterRings = ringRadii(bound * 0.257, bound, 0, 0);
    const withFourth = ringRadii(bound * 0.257, bound, 1, 0);
    const withFifth = ringRadii(bound * 0.257, bound, 1, 1);
    const ordered = [withFifth.r1, withFifth.r2, withFifth.r3, withFifth.r4, withFifth.r5];

    expect(withoutOuterRings.r3).toBeLessThanOrEqual(bound * 0.4);
    expect(withFourth.r4).toBeLessThanOrEqual(bound * 0.4);
    expect(withFifth.r5).toBeLessThanOrEqual(bound * 0.4);
    expect(ordered[1] - ordered[0]).toBeGreaterThan(0);
    expect(ordered[2] - ordered[1]).toBeGreaterThan(0);
    expect(ordered[3] - ordered[2]).toBeGreaterThan(0);
    expect(ordered[4] - ordered[3]).toBeGreaterThan(0);
    expect(withFifth.r2).toBeLessThan(withoutOuterRings.r2);
    expect(withFifth.r3).toBeLessThan(withoutOuterRings.r3);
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
