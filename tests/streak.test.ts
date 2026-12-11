import { describe, expect, it } from "vitest";

import { channelLuminance, currentStreak, lightWashCovers, resetStreak, seekStreak, streakHeat } from "../web/src/ui/streak";

describe("streak heat", () => {
  function colorChannels(color: string): number[] {
    const hex = color.match(/^#([0-9a-f]{6})$/i);
    if (hex) {
      return [0, 2, 4].map((offset) => Number.parseInt(hex[1].slice(offset, offset + 2), 16));
    }
    const rgb = color.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
    throw new Error(`Unsupported color format: ${color}`);
  }

  function glowValue(glow: number | string): number {
    const value = Number.parseFloat(String(glow));
    expect(Number.isFinite(value)).toBe(true);
    return value;
  }

  it("interpolates continuously between the configured heat anchors", () => {
    const samples = [0, 15, 22, 30, 37, 45, 52, 60, 70, 80, 90, 100, 110, 120];
    const heats = samples.map((streak) => streakHeat(streak));

    for (let index = 1; index < heats.length; index += 1) {
      expect(heats[index].color).not.toBe(heats[index - 1].color);
      expect(glowValue(heats[index].glow)).toBeGreaterThanOrEqual(glowValue(heats[index - 1].glow));
    }

    expect(glowValue(streakHeat(0).glow)).toBe(0);
    const darkRed = colorChannels(streakHeat(15).color);
    const brightRed = colorChannels(streakHeat(30).color);
    const orange = colorChannels(streakHeat(45).color);
    const yellow = colorChannels(streakHeat(60).color);
    const yellowWhite = colorChannels(streakHeat(80).color);
    const white = colorChannels(streakHeat(100).color);
    const blueWhite = colorChannels(streakHeat(120).color);
    expect(darkRed[0]).toBeGreaterThan(darkRed[1]);
    expect(brightRed[0]).toBeGreaterThan(brightRed[1]);
    expect(orange[0]).toBeGreaterThan(orange[1]);
    expect(yellow[1]).toBeGreaterThan(yellow[2]);
    expect(yellowWhite.every((channel) => channel >= 190)).toBe(true);
    expect(streakHeat(100).color).toBe("#ffffff");
    expect(white).toEqual([255, 255, 255]);
    expect(blueWhite[2]).toBeGreaterThan(blueWhite[0]);

    const low = colorChannels(streakHeat(30).color);
    const midpoint = colorChannels(streakHeat(37).color);
    const high = colorChannels(streakHeat(45).color);
    expect(midpoint.some((channel, index) => channel > Math.min(low[index], high[index]) && channel < Math.max(low[index], high[index]))).toBe(true);
    expect(streakHeat(121).color).toBe(streakHeat(120).color);
    expect(streakHeat(140).color).toBe(streakHeat(120).color);
  });

  it("only enables lightning at the white-hot threshold", () => {
    expect(streakHeat(99).lightning).toBe(false);
    expect(streakHeat(100).lightning).toBe(true);
    expect(streakHeat(101).lightning).toBe(true);
    expect(streakHeat(120).lightning).toBe(true);
  });

  it("turns answer ink only when a near-white wash covers the field", () => {
    const answer = { left: 40, top: 560, right: 350, bottom: 600 };
    const corner = { left: 14, top: 46, right: 150, bottom: 120 };
    const white = channelLuminance("255 255 255");
    const blueWhite = channelLuminance("204 228 255");
    const orange = channelLuminance("255 140 28");
    expect(white).toBeGreaterThan(0.85);
    expect(blueWhite).toBeGreaterThan(0.85);
    expect(orange).toBeLessThan(0.85);
    expect(lightWashCovers(white, [corner], answer, 40)).toBe(false);
    expect(lightWashCovers(orange, [{ left: 20, top: 540, right: 200, bottom: 620 }], answer, 0)).toBe(false);
    expect(lightWashCovers(white, [{ left: 20, top: 540, right: 200, bottom: 620 }], answer, 0)).toBe(true);
    expect(lightWashCovers(blueWhite, [corner], answer, 500)).toBe(true);
    expect(lightWashCovers(white, [], answer, 80)).toBe(false);
  });

  it("clamps the developer streak jump without touching saved progression", () => {
    resetStreak();
    expect(seekStreak(302.9)).toBe(302);
    expect(currentStreak()).toBe(302);
    expect(seekStreak(-4)).toBe(0);
    expect(seekStreak(Number.POSITIVE_INFINITY)).toBe(0);
    expect(seekStreak(2_000_000)).toBe(1_000_000);
    resetStreak();
  });
});
