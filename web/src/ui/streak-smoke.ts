/**
 * Soft smoke leaving the streak count.
 * Puffs are born at the number and drift outward. Their alpha eases to nothing
 * well inside the canvas, so the cloud has no hard edge. The field is never
 * cleared when the count changes.
 */

export interface SmokeLook {
  /** False clears the field and stops the loop. */
  on: boolean;
  /** 0..1. How thick the filaments are. */
  density: number;
  /** -1 pulls inward, +1 blows outward. */
  flow: number;
  /** 0..1. Smaller eddies and a faster rise. */
  turbulence: number;
  r: number;
  g: number;
  b: number;
}

export interface SmokeWind {
  vx: number;
  vy: number;
}

const PERM = new Uint8Array(512);

function buildPerm(): void {
  const source = new Uint8Array(256);
  for (let index = 0; index < 256; index += 1) source[index] = index;
  let state = 0x6d2b79f5;
  for (let index = 255; index > 0; index -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const swap = state % (index + 1);
    const held = source[index];
    source[index] = source[swap];
    source[swap] = held;
  }
  for (let index = 0; index < 512; index += 1) PERM[index] = source[index & 255];
}

buildPerm();

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function grad(hash: number, x: number, y: number): number {
  switch (hash & 3) {
    case 0:
      return x + y;
    case 1:
      return -x + y;
    case 2:
      return x - y;
    default:
      return -x - y;
  }
}

/** Perlin noise in about -1..1. */
function noise(x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const xf = x - x0;
  const yf = y - y0;
  const u = fade(xf);
  const v = fade(yf);
  const aa = PERM[(PERM[x0 & 255] + (y0 & 255)) & 511];
  const ba = PERM[(PERM[(x0 + 1) & 255] + (y0 & 255)) & 511];
  const ab = PERM[(PERM[x0 & 255] + ((y0 + 1) & 255)) & 511];
  const bb = PERM[(PERM[(x0 + 1) & 255] + ((y0 + 1) & 255)) & 511];
  const left = lerp(grad(aa, xf, yf), grad(ba, xf - 1, yf), u);
  const right = lerp(grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1), u);
  return lerp(left, right, v);
}

function potential(x: number, y: number, time: number): number {
  let amplitude = 1;
  let frequency = 1;
  let sum = 0;
  let weight = 0;
  for (let octave = 0; octave < 4; octave += 1) {
    const drift = time * (0.13 + octave * 0.05);
    sum += amplitude * noise(x * frequency + drift, y * frequency - drift * 0.7 + octave * 2.3);
    weight += amplitude;
    amplitude *= 0.5;
    frequency *= 2.07;
  }
  return sum / weight;
}

/**
 * Divergence-free wind, in pixels per second, before buoyancy and the streak's
 * in-or-out breath. Finite differences of a scalar, so the flow only curls.
 */
export function smokeCurl(x: number, y: number, time: number, scale: number, turbulence: number): SmokeWind {
  const unit = Math.max(18, scale);
  const nx = x / unit;
  const ny = y / unit;
  const warp = 0.45 + turbulence * 1.35;
  const wx = potential(nx + time * 0.05, ny - time * 0.03, time * 0.02);
  const wy = potential(nx - time * 0.04, ny + time * 0.06, time * 0.02 + 4.2);
  const px = nx + wx * warp;
  const py = ny + wy * warp;
  const eps = 0.065;
  const clock = time * 0.17;
  const dpy = (potential(px, py + eps, clock) - potential(px, py - eps, clock)) / (2 * eps);
  const dpx = (potential(px + eps, py, clock) - potential(px - eps, py, clock)) / (2 * eps);
  const speed = 34 + turbulence * 86;
  return { vx: dpy * speed, vy: -dpx * speed };
}

/** 0..1. Thin ridges of noise, so the cloud is threads and holes, not a disc. */
export function filamentMask(x: number, y: number, time: number, scale: number): number {
  const unit = Math.max(18, scale);
  const warp = noise(x / (unit * 0.9) + time * 0.11, y / (unit * 0.9) - time * 0.08);
  const fine = noise(x / (unit * 0.31) - time * 0.17 + warp * 1.2, y / (unit * 0.36) + warp * 1.5);
  const thread = Math.pow(Math.max(0, 1 - Math.abs(fine) * 1.65), 2);
  const sheet = Math.max(0, noise(x / (unit * 1.35) + time * 0.05, y / (unit * 1.15) - warp * 0.4));
  return Math.max(0, Math.min(1, thread * 0.82 + sheet * 0.28));
}

interface Puff {
  x: number;
  y: number;
  age: number;
  life: number;
  size: number;
  shade: number;
  angle: number;
}

interface SmokeHandle {
  sync(look: SmokeLook): void;
}

function smoothstep(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

/** Fades in, holds, then fades out. No pop at birth or death. */
function lifeFade(u: number): number {
  return smoothstep(Math.min(1, u / 0.2)) * smoothstep(Math.min(1, (1 - u) / 0.45));
}

export function bindStreakSmoke(canvas: HTMLCanvasElement): SmokeHandle {
  const context = canvas.getContext("2d", { alpha: true });
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarse = window.matchMedia("(pointer: coarse)");
  const puffCount = coarse.matches ? 140 : 260;
  const puffs: Puff[] = Array.from({ length: puffCount }, () => ({
    x: 0,
    y: 0,
    age: 0,
    life: 1,
    size: 48,
    shade: 0.5,
    angle: 0,
  }));
  let look: SmokeLook = { on: false, density: 0, flow: 0, turbulence: 0, r: 0, g: 0, b: 0 };
  let tintR = 0;
  let tintG = 0;
  let tintB = 0;
  let frame = 0;
  let last = 0;
  let time = 0;
  let seeded = false;
  let bufferW = 0;
  let bufferH = 0;
  const scroll = document.getElementById("scroll");
  const countEl = document.getElementById("streak-count");

  /** Park the canvas on the digits. Returns the digit center in canvas pixels. */
  const origin = (): { x: number; y: number } | null => {
    if (!countEl || countEl.offsetWidth < 2 || canvas.clientWidth < 8) return null;
    // The suck transform moves this canvas. Repainting the origin would snap the cloud back to the corner.
    if (canvas.style.transform) return { x: canvas.clientWidth * 0.5, y: canvas.clientHeight * 0.5 };
    const cx = countEl.offsetLeft + countEl.offsetWidth * 0.5;
    const cy = countEl.offsetTop + countEl.offsetHeight * 0.42;
    const left = cx - canvas.clientWidth * 0.5;
    const top = cy - canvas.clientHeight * 0.5;
    canvas.style.left = `${left}px`;
    canvas.style.top = `${top}px`;
    canvas.style.transformOrigin = `${-left}px ${-top}px`;
    return { x: canvas.clientWidth * 0.5, y: canvas.clientHeight * 0.5 };
  };

  const reachOf = (): number => {
    if (!countEl) return 90;
    const raw = Number(getComputedStyle(canvas).getPropertyValue("--streak-fx-scale"));
    const scale = Number.isFinite(raw) && raw > 0 ? raw : 1;
    return Math.hypot(countEl.offsetWidth, countEl.offsetHeight) * 0.38 * scale + 26;
  };

  const birth = (puff: Puff, source: { x: number; y: number }, along: number): void => {
    const angle = Math.random() * Math.PI * 2;
    const near = 2 + Math.random() * 10;
    puff.angle = angle;
    puff.x = source.x + Math.cos(angle) * near;
    puff.y = source.y + Math.sin(angle) * near * 0.72;
    puff.life = 2.8 + Math.random() * 2.2;
    puff.size = 18 + Math.random() * 16;
    puff.shade = 0.55 + Math.random() * 0.45;
    puff.age = along > 0 ? Math.random() * puff.life * 0.55 : 0;
    if (along > 0) {
      const travel = puff.age * (5 + Math.random() * 6);
      puff.x += Math.cos(angle) * travel;
      puff.y += Math.sin(angle) * travel * 0.7;
    }
  };

  const stop = (): void => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    seeded = false;
    bufferW = 0;
    bufferH = 0;
    if (!context) return;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
  };

  const tick = (now: number): void => {
    frame = 0;
    if (!look.on || reduced.matches || !context) return;
    if (scroll?.dataset.mode === "menu") {
      frame = requestAnimationFrame(tick);
      return;
    }
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const source = origin();
    if (width < 8 || height < 8 || !source) {
      frame = requestAnimationFrame(tick);
      return;
    }
    const dpr = Math.min(1.25, window.devicePixelRatio || 1);
    const pixelW = Math.max(2, Math.round(width * dpr));
    const pixelH = Math.max(2, Math.round(height * dpr));
    if (bufferW !== pixelW || bufferH !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
      bufferW = pixelW;
      bufferH = pixelH;
      // A real size change (first layout, or a window zoom) starts clean once.
      // Growing the streak number does not change this size, so it cannot flash.
      if (!seeded) {
        tintR = look.r;
        tintG = look.g;
        tintB = look.b;
        for (const puff of puffs) birth(puff, source, 1);
        seeded = true;
      }
    }
    const previous = last || now;
    last = now;
    const dt = Math.max(0.001, Math.min(0.034, (now - previous) / 1000));
    time += dt;
    const blend = Math.min(1, dt * 1.4);
    tintR += (look.r - tintR) * blend;
    tintG += (look.g - tintG) * blend;
    tintB += (look.b - tintB) * blend;

    const reach = reachOf();
    const scale = 70 - look.turbulence * 10;
    context.setTransform(pixelW / width, 0, 0, pixelH / height, 0, 0);
    context.globalCompositeOperation = "destination-out";
    context.fillStyle = "rgba(0,0,0,0.04)";
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = "source-over";

    const red = tintR | 0;
    const green = tintG | 0;
    const blue = tintB | 0;

    for (const puff of puffs) {
      puff.age += dt;
      if (puff.age >= puff.life) birth(puff, source, 0);
      const wind = smokeCurl(puff.x, puff.y, time, scale, look.turbulence * 0.45);
      const dx = puff.x - source.x;
      const dy = puff.y - source.y;
      const dist = Math.hypot(dx, dy) + 14;
      const outward = 7 + look.density * 4;
      puff.x += ((dx / dist) * outward + wind.vx * 0.16) * dt;
      puff.y += ((dy / dist) * outward * 0.82 + wind.vy * 0.16) * dt;

      const away = Math.hypot(puff.x - source.x, puff.y - source.y) / reach;
      if (away >= 1) continue;
      const dissolve = Math.pow(1 - smoothstep(away), 1.05);
      const haze = 0.86 + 0.14 * noise(puff.x / 80 + time * 0.04, puff.y / 80);
      const alpha = (0.055 + puff.shade * 0.04) * lifeFade(puff.age / puff.life) * (0.75 + look.density * 0.45) * dissolve * haze;
      if (alpha < 0.004) continue;
      const ox = puff.x - source.x;
      const oy = puff.y - source.y;
      const aim = Math.atan2(oy, ox);
      const radius = puff.size * (0.78 + 0.16 * haze);
      context.save();
      context.translate(puff.x, puff.y);
      context.rotate(aim);
      context.scale(1.28, 0.74);
      const gradient = context.createRadialGradient(0, 0, 0, 0, 0, radius);
      gradient.addColorStop(0, `rgba(${red},${green},${blue},${alpha.toFixed(3)})`);
      gradient.addColorStop(0.28, `rgba(${red},${green},${blue},${(alpha * 0.62).toFixed(3)})`);
      gradient.addColorStop(0.62, `rgba(${red},${green},${blue},${(alpha * 0.22).toFixed(3)})`);
      gradient.addColorStop(0.86, `rgba(${red},${green},${blue},${(alpha * 0.05).toFixed(3)})`);
      gradient.addColorStop(1, `rgba(${red},${green},${blue},0)`);
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(0, 0, radius, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }

    frame = requestAnimationFrame(tick);
  };

  const sync = (next: SmokeLook): void => {
    look = next;
    if (!next.on || reduced.matches) {
      stop();
      return;
    }
    if (!frame) frame = requestAnimationFrame(tick);
  };

  reduced.addEventListener("change", () => {
    if (reduced.matches) stop();
    else if (look.on && !frame) frame = requestAnimationFrame(tick);
  });

  return { sync };
}
