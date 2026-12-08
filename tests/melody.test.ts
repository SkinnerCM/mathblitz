import { describe, expect, it } from "vitest";

import { melodyNote, noteGapMs, PENTATONIC, padChord } from "../web/src/ui/melody";
import { noteAnswer, resetPace, tickPace } from "../web/src/ui/pace";

describe("melody", () => {
  it("leaves a much longer rest when the tempo is calm", () => {
    expect(noteGapMs(0)).toBeGreaterThan(2000);
    expect(noteGapMs(1)).toBeLessThan(500);
    expect(noteGapMs(0) / noteGapMs(1)).toBeGreaterThan(3);
  });

  it("stays on the pentatonic and climbs as the tempo rises", () => {
    let low = 0;
    let high = 0;
    let harmonies = 0;
    for (let step = 0; step < 16; step += 1) {
      const calm = melodyNote(step, 0.1);
      const fast = melodyNote(step, 0.9);
      expect(PENTATONIC).toContain(calm.hz);
      expect(PENTATONIC).toContain(fast.hz);
      low += calm.hz;
      high += fast.hz;
      expect(calm.harmonyHz).toBeNull();
      if (fast.harmonyHz) {
        expect(PENTATONIC).toContain(fast.harmonyHz);
        harmonies += 1;
      }
    }
    expect(high).toBeGreaterThan(low);
    expect(harmonies).toBeGreaterThan(2);
  });

  it("swaps the pad between two mid-range chords", () => {
    const first = padChord(0);
    const second = padChord(1);
    expect(first).not.toEqual(second);
    for (const hz of [...first, ...second]) {
      expect(hz).toBeGreaterThan(250);
      expect(hz).toBeLessThan(700);
    }
  });
});

describe("musical tempo", () => {
  it("starts the fade on the second correct answer and does not jump the tempo", () => {
    resetPace();
    expect(noteAnswer(true, 1, 0).bloom).toBe(false);
    const second = noteAnswer(true, 1, 800);
    expect(second.bloom).toBe(true);
    expect(second.tempo).toBeLessThan(0.4);
    let rising = second;
    for (let now = 1000; now <= 5000; now += 250) {
      rising = noteAnswer(true, 1, now);
    }
    expect(rising.tempo).toBeGreaterThan(second.tempo + 0.2);
  });

  it("eases the tempo down during a pause, faster than it rose", () => {
    resetPace();
    noteAnswer(true, 1, 0);
    let moving = noteAnswer(true, 1, 700);
    for (let now = 1000; now <= 7000; now += 250) moving = noteAnswer(true, 1, now);
    const peaked = moving.tempo;
    expect(peaked).toBeGreaterThan(0.45);
    let rested = moving;
    for (let now = 7800; now <= 16000; now += 250) rested = tickPace(now);
    expect(rested.tempo).toBeLessThan(peaked * 0.45);
  });

  it("eases the tempo down after a miss instead of cutting it", () => {
    resetPace();
    noteAnswer(true, 1, 0);
    let moving = noteAnswer(true, 1, 700);
    for (let now = 1000; now <= 6000; now += 250) moving = noteAnswer(true, 1, now);
    const peaked = moving.tempo;
    const missed = noteAnswer(false, 1, 6200);
    expect(missed.tempo).toBeGreaterThan(peaked * 0.85);
    let eased = missed;
    for (let now = 6500; now <= 13000; now += 250) eased = tickPace(now);
    expect(eased.tempo).toBeLessThan(peaked * 0.5);
  });
});
