import { describe, expect, it } from "vitest";

import {
  SINGULARITY_SPIT_MS,
  SINGULARITY_SUCK_MS,
  TEASE_AT,
  createTease,
  noteCorrect,
  resetTease,
  suckFrame,
  teaseKeepsPlaying,
} from "../web/src/ui/singularity";

function advance(state: ReturnType<typeof createTease>, answers: number) {
  let current = state;
  let fire = false;
  for (let index = 0; index < answers; index += 1) {
    const result = noteCorrect(current);
    current = result.state;
    fire = result.fire;
  }
  return { state: current, fire };
}

describe("singularity tease session state", () => {
  it("uses a four-second fall and a two-second return", () => {
    expect(SINGULARITY_SUCK_MS).toBe(4000);
    expect(SINGULARITY_SPIT_MS).toBe(2000);
  });

  it("keeps the black-hole fall gentle, then accelerates into a late collapse", () => {
    const samples = [0, 0.25, 0.5, 0.7, 0.875, 1].map(suckFrame);
    const scales = samples.map((frame) => frame.scale);
    const opacities = samples.map((frame) => frame.opacity);

    expect(samples[0]).toMatchObject({ scale: 1, rotateDeg: 0, opacity: 1 });
    expect(opacities[3]).toBe(1);
    expect(scales[4]).toBeLessThanOrEqual(0.1);
    expect(scales[5]).toBeLessThanOrEqual(0.01);
    for (let index = 1; index < samples.length; index += 1) {
      expect(scales[index]).toBeLessThanOrEqual(scales[index - 1]);
      expect(opacities[index]).toBeLessThanOrEqual(opacities[index - 1]);
      expect(samples[index].rotateDeg).toBe(0);
      expect(samples[index].pinch).toBeGreaterThanOrEqual(samples[index - 1].pinch);
    }
    expect(samples[5].blurPx).toBeGreaterThan(samples[4].blurPx);
    expect(samples[5].pinch).toBeGreaterThanOrEqual(samples[4].pinch);
  });

  it("does not brake and restart at an internal phase boundary", () => {
    const samples = Array.from({ length: 87 }, (_, index) => suckFrame(index / 100));
    const scaleSpeed = samples.slice(1).map((frame, index) => samples[index].scale - frame.scale);
    for (const frame of samples) expect(frame.rotateDeg).toBe(0);
    for (let index = 1; index < scaleSpeed.length; index += 1) {
      expect(scaleSpeed[index] + 1e-6).toBeGreaterThanOrEqual(scaleSpeed[index - 1] * 0.8);
    }
  });

  it("fires on the 35th correct answer and not before", () => {
    expect(TEASE_AT).toBe(35);
    expect(advance(createTease(), 34)).toEqual({
      state: { correct: 34, teased: false },
      fire: false,
    });
    expect(advance(createTease(), 35)).toEqual({
      state: { correct: 35, teased: true },
      fire: true,
    });
  });

  it("fires only once even when play continues after the reversal", () => {
    const atThreshold = advance(createTease(), 35).state;
    const next = noteCorrect(atThreshold);
    expect(next).toEqual({ state: { correct: 36, teased: true }, fire: false });

    const later = advance(next.state, 34);
    expect(later).toEqual({ state: { correct: 70, teased: true }, fire: false });
  });

  it("clears the count on the menu and keeps a suck that already fired", () => {
    expect(resetTease()).toEqual({ correct: 0, teased: false });
    expect(noteCorrect(resetTease())).toEqual({
      state: { correct: 1, teased: false },
      fire: false,
    });

    const seen = advance(createTease(), 35).state;
    const menu = resetTease(seen);
    expect(menu).toEqual({ correct: 0, teased: true });
    expect(advance(menu, 35)).toEqual({
      state: { correct: 35, teased: true },
      fire: false,
    });
    expect(advance(createTease(true), 35).fire).toBe(false);
  });

  it("still fires on a later topic when the suck has not happened", () => {
    const partial = advance(createTease(), 20).state;
    const menu = resetTease(partial);
    expect(menu).toEqual({ correct: 0, teased: false });
    expect(advance(menu, 35).fire).toBe(true);
  });

  it("maps the card choices to staying or returning to the menu", () => {
    expect(teaseKeepsPlaying("stay")).toBe(true);
    expect(teaseKeepsPlaying("done")).toBe(false);
  });
});
