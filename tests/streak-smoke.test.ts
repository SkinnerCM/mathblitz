import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { filamentMask, smokeCurl } from "../web/src/ui/streak-smoke";

const style = readFileSync(fileURLToPath(new URL("../web/src/style.css", import.meta.url)), "utf8");

describe("streak smoke field", () => {
  it("curls instead of spreading from a single rotating ring", () => {
    const time = 3.4;
    const scale = 56;
    const turbulence = 0.7;
    const samples = [0, 40, 90, 150, 210, 280, 330].map((deg) => {
      const rad = (deg * Math.PI) / 180;
      const x = 180 + Math.cos(rad) * 48;
      const y = 120 + Math.sin(rad) * 36;
      return smokeCurl(x, y, time, scale, turbulence);
    });
    const speeds = samples.map((wind) => Math.hypot(wind.vx, wind.vy));
    const mean = speeds.reduce((sum, speed) => sum + speed, 0) / speeds.length;
    const spread = Math.max(...speeds) - Math.min(...speeds);
    expect(mean).toBeGreaterThan(8);
    expect(spread).toBeGreaterThan(mean * 0.25);

    let radial = 0;
    for (const deg of [0, 40, 90, 150, 210, 280, 330]) {
      const rad = (deg * Math.PI) / 180;
      const wind = smokeCurl(180 + Math.cos(rad) * 48, 120 + Math.sin(rad) * 36, time, scale, turbulence);
      const speed = Math.hypot(wind.vx, wind.vy) || 1;
      radial += Math.abs((wind.vx * Math.cos(rad) + wind.vy * Math.sin(rad)) / speed);
    }
    // A rotating ring moves across the radius. This wind also flows along it.
    expect(radial / 7).toBeGreaterThan(0.18);
  });

  it("breaks the cloud into threads instead of a solid disc", () => {
    const time = 1.2;
    const values = [];
    const distances = [];
    for (let y = 10; y <= 160; y += 10) {
      for (let x = 10; x <= 220; x += 10) {
        values.push(filamentMask(x, y, time, 60));
        distances.push(Math.hypot(x - 115, y - 85));
      }
    }
    const average = values.reduce((sum, value) => sum + value, 0) / values.length;
    const deviation = Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / values.length);
    expect(deviation).toBeGreaterThan(0.18);
    expect(values.filter((value) => value < 0.12).length).toBeGreaterThan(values.length * 0.15);
    const meanDist = distances.reduce((sum, value) => sum + value, 0) / distances.length;
    let agree = 0;
    let maskSpread = 0;
    let distSpread = 0;
    for (let index = 0; index < values.length; index += 1) {
      const maskDelta = values[index] - average;
      const distDelta = distances[index] - meanDist;
      agree += maskDelta * distDelta;
      maskSpread += maskDelta * maskDelta;
      distSpread += distDelta * distDelta;
    }
    const correlation = agree / Math.sqrt(maskSpread * distSpread);
    expect(Math.abs(correlation)).toBeLessThan(0.35);
  });
});

describe("streak smoke styling", () => {
  it("does not paint a digit halo or a rotating ellipse behind the count", () => {
    expect(style).toMatch(/\.streak-count \{[^}]*color:\s*#000/);
    expect(style).toMatch(/\.streak-count \{[^}]*text-shadow:[^}]*var\(--streak-rgb/);
    expect(style).not.toMatch(/\.streak-count \{[^}]*color:\s*rgb\(var\(--streak-rgb/);
    expect(style).not.toMatch(/animation:\s*streak-swirl/);
    expect(style).toMatch(/\.streak-lens-field \{/);
    expect(style).toMatch(/\.streak-sky \{\s*display:\s*none;/);
    expect(style).toMatch(/\.streak-smoke \{[^}]*mask-image:\s*none/);
    expect(style).toMatch(/#scroll\[data-mode="menu"\]\) \.streak\.is-on \.streak-smoke[\s\S]{0,80}opacity:\s*0/);
  });
});
