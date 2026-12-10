import { describe, expect, it } from "vitest";

import { gyroVisibleRings, gyroWaveOffset, haloLayers, ringSpan } from "../web/src/ui/gyro";
import { MOMENTUM_SCALE, gyroTilt, ringRadii, ringStage, setMomentumLevel, sideRingLayout, splitRings, stepSurge, stepThird } from "../web/src/ui/motion";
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

  it("makes easy 30% sooner and hard 10% later than these same gates", () => {
    expect(MOMENTUM_SCALE.easy).toBe(0.7);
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

describe("side rings", () => {
  it("keeps one centered set through exponents and splits from pre-algebra on", () => {
    expect(splitRings(1)).toBe(false);
    expect(splitRings(2)).toBe(false);
    expect(splitRings(3)).toBe(true);
    expect(splitRings(6)).toBe(true);
  });

  it("parks a cluster on each side and leaves the middle lane clear", () => {
    for (const [width, height] of [
      [1280, 800],
      [390, 844],
      [1920, 1080],
    ] as const) {
      const layout = sideRingLayout(width, height);
      const lane = width * 0.17;
      expect(layout.left.x + layout.reach + layout.halo).toBeLessThanOrEqual(width / 2 - lane + 0.01);
      expect(layout.right.x - layout.reach - layout.halo).toBeGreaterThanOrEqual(width / 2 + lane - 0.01);
      expect(layout.left.x - layout.reach).toBeGreaterThanOrEqual(12);
      expect(layout.right.x + layout.reach).toBeLessThanOrEqual(width - 12);
      expect(layout.right.x).toBeCloseTo(width - layout.left.x);
      expect(layout.left.y).toBeCloseTo(height * 0.46);
    }
  });

  it("starts with two wire rings and adds one for each later streak", () => {
    expect(gyroVisibleRings(0, 0, 0)).toBe(2);
    expect(gyroVisibleRings(0.03, 0, 0)).toBe(3);
    expect(gyroVisibleRings(1, 0.5, 0)).toBe(4);
    expect(gyroVisibleRings(1, 1, 1)).toBe(5);
    expect(gyroVisibleRings(0.01, 1, 1)).toBe(4);
  });

  it("rides a sine along the gyro ring once the teeth are in", () => {
    expect(gyroWaveOffset(0, 0, 0, 0)).toBe(0);
    expect(gyroWaveOffset(0, 0.2, 0.04, 1)).toBe(0);
    const crest = gyroWaveOffset(0, 1 / 12, 1, 0);
    const trough = gyroWaveOffset(0, 0.25, 1, 0);
    expect(crest).toBeGreaterThan(trough);
    expect(trough).toBeGreaterThan(0);
    expect(crest - trough).toBeGreaterThan(0.08);
    expect(crest).toBeLessThan(0.14);
    let previous = gyroWaveOffset(1, 0, 1, 0.4);
    let biggestStep = 0;
    for (let step = 1; step <= 72; step += 1) {
      const next = gyroWaveOffset(1, step / 72, 1, 0.4);
      biggestStep = Math.max(biggestStep, Math.abs(next - previous));
      previous = next;
    }
    expect(biggestStep).toBeLessThan(0.04);
  });

  it("flattens a wire ring to its edge when the axis lies in the screen", () => {
    const face = ringSpan({ x: 1, y: 0, z: 0 }, 0);
    expect(face.x).toBeCloseTo(2, 5);
    expect(face.y).toBeCloseTo(2, 5);
    const flatX = ringSpan({ x: 1, y: 0, z: 0 }, Math.PI / 2);
    expect(flatX.y).toBeLessThan(0.05);
    expect(flatX.x).toBeGreaterThan(1.7);
    const flatY = ringSpan({ x: 0, y: 1, z: 0 }, Math.PI / 2);
    expect(flatY.x).toBeLessThan(0.05);
    expect(flatY.y).toBeGreaterThan(1.7);
  });

  it("keeps every gyro ring tilted, so it reads as a wheel and not a disk or a line", () => {
    for (let index = 0; index < 5; index += 1) {
      for (let step = 0; step < 8; step += 1) {
        const tilt = gyroTilt(index, step * 0.7);
        expect(tilt).toBeGreaterThan(0.2);
        expect(tilt).toBeLessThan(1.36);
      }
    }
  });
});

describe("phone gyro halo", () => {
  it("tapers the no-blur fallback from a faint outer edge toward the wire", () => {
    const layers = haloLayers(0.8, 2);
    expect(layers).toHaveLength(6);
    expect(layers[0]?.alpha).toBeLessThan(0.02);
    for (let index = 1; index < layers.length; index += 1) {
      expect(layers[index]?.width).toBeLessThan(layers[index - 1]?.width ?? Infinity);
      expect(layers[index]?.alpha).toBeGreaterThan(layers[index - 1]?.alpha ?? -Infinity);
    }
    expect(layers.at(-1)?.width).toBeGreaterThan(2);
    expect(layers.at(-1)?.alpha).toBeGreaterThan(0.15);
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
