import { describe, expect, it } from "vitest";

import { gyroVisibleRings, gyroWaveOffset, haloLayers, ringSpan } from "../web/src/ui/gyro";
import { MOMENTUM_SCALE, RING_DRAW_BUDGET, RING_SLOT_CAP, gyroTilt, morphOutline, ringBeyond, ringContribution, ringEvolution, ringPicture, ringRadii, ringStage, setMomentumLevel, sideRingLayout, splitRings, stepSurge, stepThird } from "../web/src/ui/motion";
import { freezePace, noteAnswer, paceNow, resetPace, thawPace } from "../web/src/ui/pace";

describe("ring stages", () => {
  it("keeps the rings faint, then white, then toothed, then slowly glowing", () => {
    expect(ringStage(0)).toMatchObject({ white: 0, teeth: 0, glow: 0, surge: false, third: false, fourth: false, fifth: false });
    expect(ringStage(14)).toMatchObject({ white: 1, teeth: 0, glow: 0 });
    expect(ringStage(24).teeth).toBe(1);
    expect(ringStage(24).glow).toBe(0);
    expect(ringStage(24).glow).toBe(0);
    expect(ringStage(29).glow).toBeGreaterThan(0.4);
    expect(ringStage(29).glow).toBeLessThan(0.6);
    expect(ringStage(34)).toMatchObject({ glow: 1, shapes: 0, surge: false, third: false });
    expect(ringStage(40)).toMatchObject({ shapes: 1, surge: true, third: false });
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
    expect(ringStage(14 * easy, easy)).toMatchObject({ white: 1, teeth: 0, glow: 0 });
    expect(ringStage(24 * easy, easy).teeth).toBe(1);
    expect(ringStage(24 * easy, easy).glow).toBe(0);
    expect(ringStage(24 * easy, easy).glow).toBe(0);
    expect(ringStage(29 * easy, easy).glow).toBeCloseTo(0.5);
    expect(ringStage(34 * easy, easy)).toMatchObject({ glow: 1, shapes: 0, surge: false, third: false });
    expect(ringStage(40 * easy, easy)).toMatchObject({ shapes: 1, surge: true, third: false });
    expect(ringStage(42 * easy, easy).third).toBe(true);
    expect(ringStage(14 * hard, hard)).toMatchObject({ white: 1, teeth: 0, glow: 0 });
    expect(ringStage(24 * hard, hard).glow).toBe(0);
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
      expect(ringStage(14 * easy).white).toBe(1);
      setMomentumLevel("hard");
      expect(ringStage(14).white).toBeLessThan(1);
    } finally {
      setMomentumLevel("medium");
    }
    expect(ringStage(14).white).toBe(1);
  });

  it("returns lower stage progress when momentum retreats", () => {
    const hot = ringStage(40);
    const cooling = ringStage(10);

    expect(cooling.white).toBeLessThan(hot.white);
    expect(cooling.teeth).toBeLessThan(hot.teeth);
    expect(cooling.glow).toBeLessThan(hot.glow);
    expect(cooling.shapes).toBeLessThan(hot.shapes);
  });

  it("keeps fractal growth moving after the fifth ring", () => {
    expect(ringBeyond(126)).toEqual({ depth: 0, rings: 0, into: 0, steps: 0 });
    expect(ringBeyond(126.01).depth).toBeGreaterThan(0);
    expect(ringBeyond(168)).toMatchObject({ depth: 1, rings: 1, into: 0, steps: 1 });
    expect(ringBeyond(210)).toMatchObject({ depth: 2, rings: 2, into: 0, steps: 2 });
    expect(ringBeyond(252)).toMatchObject({ depth: 3, rings: 3, into: 0, steps: 3 });
    expect(ringBeyond(294)).toMatchObject({ depth: 3, rings: 4, into: 0, steps: 4 });
    expect(ringBeyond(336)).toMatchObject({ depth: 3, rings: 5, into: 0, steps: 5 });

    const later = ringBeyond(420);
    expect(later.rings).toBe(7);
    expect(later.depth).toBe(3);
    expect(later.into).toBe(0);
    expect(later.steps).toBeGreaterThan(ringBeyond(252).steps);
    expect(Number.isFinite(later.steps)).toBe(true);

    const far = ringBeyond(500);
    expect(far.rings).toBe(8);
    expect(far.depth).toBe(3);
    expect(far.steps).toBeCloseTo((500 - 126) / 42);
    expect(far.into).toBeCloseTo(far.steps - far.rings);
    expect(ringBeyond(504)).toMatchObject({ depth: 3, rings: 9, into: 0, steps: 9 });

    for (const steady of [294, 336, 420, 504, 1_000_000_000]) {
      expect(ringEvolution(steady)).toEqual(ringBeyond(steady));
    }
    const huge = ringEvolution(1_000_000_000);
    expect(Number.isFinite(huge.rings)).toBe(true);
    expect(Number.isFinite(huge.steps)).toBe(true);
    expect(Number.isFinite(huge.into)).toBe(true);
    expect(huge.depth).toBe(3);
    expect(huge.rings).toBeGreaterThan(ringBeyond(504).rings);

    expect(ringContribution(7, 8).mode).toBe(0);
    expect(ringContribution(8, 9).mode).toBe(1);
    expect(ringContribution(8, 9).t).not.toBe(ringContribution(7, 8).t);
    expect(ringContribution(8, 33).mode).toBe(2);
    expect(ringContribution(32, 33).mode).toBe(1);
    expect(ringContribution(32, 33).t).not.toBe(ringContribution(31, 33).t);
    const late = ringContribution(999_999, 1_000_000);
    const beforeLate = ringContribution(999_998, 1_000_000);
    expect(Number.isFinite(late.t)).toBe(true);
    expect(late.t).toBeGreaterThan(0);
    expect(late.t).toBeLessThan(1);
    expect(late.t).not.toBe(beforeLate.t);
  });
});

describe("ring picture", () => {
  it("keeps eight rings and one draw budget from the fifth ring onward", () => {
    expect(RING_SLOT_CAP).toBe(8);
    expect(Number.isFinite(RING_DRAW_BUDGET)).toBe(true);
    const atFifth = ringPicture(126);
    const snow = ringPicture(160);
    const bubbles = ringPicture(168);
    const coil = ringPicture(210);
    const flower = ringPicture(252);
    const far = ringPicture(2000);
    const huge = ringPicture(1_000_000);

    expect(atFifth).toMatchObject({
      drawn: 5,
      budget: RING_DRAW_BUDGET,
      koch: { on: true, levels: 1 },
      apollo: { on: false, circles: 0 },
      torus: { on: false },
      spiro: { on: false, loops: 0 },
    });
    expect(atFifth.morphs).toHaveLength(0);
    expect(snow.koch.on).toBe(true);
    expect(snow.koch.levels).toBeGreaterThan(1);
    expect(snow.koch.levels).toBeLessThanOrEqual(4);
    expect(snow.apollo.on).toBe(false);
    expect(bubbles).toMatchObject({ drawn: 6, apollo: { on: true, circles: 36, tiers: 1 }, torus: { on: false } });
    expect(coil).toMatchObject({ drawn: 7, torus: { on: true, samples: 480 }, spiro: { on: false } });
    expect(flower).toMatchObject({ drawn: 8, spiro: { on: true, samples: 360, loops: 3 } });
    expect(flower.morphs).toHaveLength(0);
    expect(flower.koch.levels).toBe(4);
    expect(ringPicture(294).spiro.loops).toBe(4);
    expect(ringPicture(294).spiro.samples).toBe(flower.spiro.samples);

    for (const picture of [atFifth, snow, bubbles, coil, flower, far, huge]) {
      expect(picture.drawn).toBeLessThanOrEqual(8);
      expect(picture.morphs.length).toBeLessThanOrEqual(8);
      expect(picture.budget).toBe(RING_DRAW_BUDGET);
      expect(picture.koch.points).toBe(atFifth.koch.points);
    }
    expect(far.drawn).toBe(8);
    expect(huge.drawn).toBe(8);
    expect(huge.koch.levels).toBe(4);
    expect(huge.apollo.circles).toBe(36);
    expect(huge.apollo.tiers).toBe(3);
    expect(huge.torus.samples).toBe(coil.torus.samples);
    expect(huge.spiro.samples).toBe(flower.spiro.samples);
    expect(huge.spiro.loops).toBeGreaterThanOrEqual(3);
    expect(huge.spiro.loops).toBeLessThanOrEqual(10);
    expect(ringPicture(126 * 0.7, 0.7).koch.on).toBe(true);
    expect(ringPicture(126 * 0.7 - 1, 0.7).koch.on).toBe(false);
  });

  it("morphs one inner ring at a time and keeps each family continuous", () => {
    expect(ringPicture(293).morphs).toHaveLength(0);
    expect(ringPicture(294).morphs[0]).toMatchObject({ slot: 0, family: 0, kind: "reuleaux", amount: 0, shape: 3 });
    expect(ringPicture(315).morphs[0].amount).toBeCloseTo(0.5);
    expect(ringPicture(336).morphs[0]).toMatchObject({ slot: 0, family: 0, kind: "reuleaux", amount: 1 });
    expect(ringPicture(336).morphs[1]).toMatchObject({ slot: 1, family: 0, kind: "reuleaux", amount: 0 });

    let previous = 0;
    for (let steady = 294; steady <= 336; steady += 2) {
      const amount = ringPicture(steady).morphs[0].amount;
      expect(amount).toBeGreaterThanOrEqual(previous - 1e-9);
      expect(ringPicture(steady).morphs[0].kind).toBe("reuleaux");
      previous = amount;
    }

    const stillRound = ringPicture(294 + 8 * 42 - 1);
    expect(stillRound.morphs).toHaveLength(8);
    expect(stillRound.morphs.every((morph) => morph.kind === "reuleaux" && morph.family === 0)).toBe(true);

    const square = ringPicture(294 + 8 * 42);
    expect(square.morphs.find((morph) => morph.slot === 0)).toMatchObject({ family: 1, kind: "squircle", amount: 0, shape: 4 });
    expect(square.morphs.find((morph) => morph.slot === 1)?.kind).toBe("reuleaux");

    const star = ringPicture(294 + 16 * 42);
    expect(star.morphs.find((morph) => morph.slot === 0)).toMatchObject({ family: 2, kind: "hypocycloid", shape: 5 });
    const knot = ringPicture(294 + 24 * 42);
    expect(knot.morphs.find((morph) => morph.slot === 0)).toMatchObject({ family: 3, kind: "lissajous" });

    const seen = new Set<string>();
    for (let family = 0; family < 6; family += 1) {
      const morph = ringPicture(294 + family * 8 * 42 + 21).morphs[0];
      expect(morph.family).toBe(family);
      expect(morph.slot).toBe(0);
      expect(morph.amount).toBeCloseTo(0.5);
      const token = `${morph.kind}:${morph.shape}:${morph.seed}`;
      expect(seen.has(token)).toBe(false);
      seen.add(token);
    }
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

  it("turns a morph when spin changes and keeps every radius", () => {
    const still = morphOutline(100, "reuleaux", 3, 4, 0, 0);
    const turned = morphOutline(100, "reuleaux", 3, 4, 0, Math.PI / 2);
    const frozen = morphOutline(100, "reuleaux", 3, 4, 0, 0);
    expect(frozen).toEqual(still);
    expect(turned).toHaveLength(still.length);
    const wrap = (delta: number) => {
      let value = delta;
      while (value > Math.PI) value -= Math.PI * 2;
      while (value < -Math.PI) value += Math.PI * 2;
      return value;
    };
    for (let i = 0; i < still.length; i += 1) {
      const radius = Math.hypot(still[i].x, still[i].y);
      expect(radius).toBeGreaterThanOrEqual(100 - 1e-6);
      expect(Math.hypot(turned[i].x, turned[i].y)).toBeCloseTo(radius, 5);
      const delta = wrap(Math.atan2(turned[i].y, turned[i].x) - Math.atan2(still[i].y, still[i].x));
      expect(delta).toBeCloseTo(Math.PI / 2, 5);
    }
    const nestStill = morphOutline(116, "reuleaux", 3, 4, 0, 0);
    const nestTurned = morphOutline(116, "reuleaux", 3, 4, 0, Math.PI / 2);
    expect(nestTurned[0].x).not.toBeCloseTo(nestStill[0].x, 1);
    for (let i = 0; i < nestStill.length; i += 1) {
      const radius = Math.hypot(nestStill[i].x, nestStill[i].y);
      expect(Math.hypot(nestTurned[i].x, nestTurned[i].y)).toBeCloseTo(radius, 5);
      expect(radius).toBeCloseTo(Math.hypot(still[i].x, still[i].y) * 1.16, 4);
    }
    const opposite = morphOutline(100, "reuleaux", 3, 4, 1, Math.PI / 2);
    const other = wrap(Math.atan2(opposite[0].y, opposite[0].x) - Math.atan2(still[0].y, still[0].x));
    expect(other).toBeCloseTo(-Math.PI / 2, 5);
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
      // Operator, 2026-12-12: rings sit on the vertical center (the phone keypad offset is applied elsewhere).
      expect(layout.left.y).toBeCloseTo(height * 0.5);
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
