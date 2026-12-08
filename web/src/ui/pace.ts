export interface PaceSnapshot {
  energy: number;
  awake: boolean;
  /** 0 is a slow line, 1 is a fast one. This eases toward the latest pace. */
  tempo: number;
  /** The circles and the music have begun their fade. */
  bloom: boolean;
}

let stamps: number[] = [];
let energy = 0;
let awake = false;
let tempo = 0;
let tempoTarget = 0;
let solved = 0;
let bloom = false;
let lastTick = 0;

export function resetPace(): void {
  stamps = [];
  energy = 0;
  awake = false;
  tempo = 0;
  tempoTarget = 0;
  solved = 0;
  bloom = false;
  lastTick = 0;
}

/** Later topics get more time before an answer counts as slow. */
export function quickWindowMs(level: number): number {
  const step = Math.min(14, Math.max(1, Math.round(level)));
  return 3500 + (step - 1) * 550;
}

function clamp(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function snapshot(): PaceSnapshot {
  return { energy, awake, tempo, bloom };
}

/** Buildup takes longer than a slowdown. Neither one jumps. */
function easeTempo(dt: number): void {
  if (dt <= 0) return;
  const rising = tempoTarget > tempo;
  const tau = rising ? 7.5 : 2.4;
  const blend = 1 - Math.exp(-dt / tau);
  tempo = clamp(tempo + (tempoTarget - tempo) * blend);
}

/** Map one gap onto a musical tempo. A one-second answer is fast. A full window is slow. */
function gapTempo(gap: number, level: number): number {
  const span = quickWindowMs(level) * 1.15;
  return clamp(1 - (gap - 700) / span);
}

/** How many of the latest correct answers arrived inside the quick window. */
function quickRun(level: number): number {
  if (stamps.length === 0) return 0;
  const windowMs = quickWindowMs(level);
  let run = 1;
  for (let index = stamps.length - 1; index > 0; index -= 1) {
    const gap = stamps[index] - stamps[index - 1];
    if (gap > windowMs) break;
    run += 1;
  }
  return run;
}

export function noteAnswer(correct: boolean, level: number, now: number): PaceSnapshot {
  const dt = lastTick === 0 ? 0 : Math.min(0.5, (now - lastTick) / 1000);
  if (correct) {
    const prev = stamps.length > 0 ? stamps[stamps.length - 1] : undefined;
    stamps.push(now);
    solved += 1;
    if (solved >= 2) bloom = true;
    if (stamps.length > 6) stamps.shift();
    if (prev !== undefined) {
      const speed = clamp(1 - (now - prev) / (quickWindowMs(level) * 1.5));
      energy = clamp(energy * 0.62 + speed * 0.5 + 0.08);
      tempoTarget = gapTempo(now - prev, level);
    }
    if (!awake && quickRun(level) >= 3) awake = true;
  } else {
    energy = clamp(energy - 0.22);
    tempoTarget = clamp(tempoTarget - 0.35);
    if (stamps.length > 0) stamps.pop();
  }
  easeTempo(dt);
  lastTick = now;
  return snapshot();
}

/** Ease energy down during a pause. Once awake, the session stays awake. */
export function tickPace(now: number): PaceSnapshot {
  const last = stamps.length > 0 ? stamps[stamps.length - 1] : undefined;
  const dt = lastTick === 0 ? 0 : Math.min(0.5, (now - lastTick) / 1000);
  lastTick = now;
  if (last !== undefined && now - last > 1200) {
    tempoTarget = clamp(tempoTarget - dt * 0.24);
  }
  easeTempo(dt);
  if (last !== undefined && now - last > quickWindowMs(1) + 2500) {
    energy = clamp(energy - dt * 0.07);
  }
  return snapshot();
}

export function paceNow(): PaceSnapshot {
  return snapshot();
}
