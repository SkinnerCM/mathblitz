/**
 * Ambient evolution beds.
 *
 * The game leads with six Ionian loops: three in C major, then three in G
 * major. Each loop keeps repeating until the player's highest unlocked tier
 * crosses the next threshold, then a one-shot bridge leads into the next
 * loop on a downbeat. Once the last loop is unlocked, the bed still arrives
 * there, then returns to gleam on the next downbeat and stays. Gleam is home
 * again, including when a later sitting starts with every loop already open.
 * The earlier D-dorian piece stays exported for a later choice or a later
 * evolution and is not what the bed plays first.
 *
 * Timing matches tools/render_evolutions.py: 80 BPM, 8-bar loops (24 s),
 * 2-bar bridges (6 s), mono 22050 Hz.
 */

export const EVOLUTION_BPM = 80;
export const EVOLUTION_BARS = 8;
export const EVOLUTION_BEATS_PER_BAR = 4;
export const EVOLUTION_SAMPLE_RATE = 22050;
/** Seconds in one seamless loop. */
export const EVOLUTION_LOOP_SECONDS = (EVOLUTION_BARS * EVOLUTION_BEATS_PER_BAR * 60) / EVOLUTION_BPM;
/** Seconds in the one-shot bridge that leads into the next loop. */
export const EVOLUTION_BRIDGE_SECONDS = (2 * EVOLUTION_BEATS_PER_BAR * 60) / EVOLUTION_BPM;

export interface EvolutionTrack {
  id: string;
  /** Path under the Vite base, with no leading slash. */
  file: string;
  /** Highest unlocked tier level that opens this loop. */
  minLevel: number;
}

export const EVOLUTIONS: readonly EvolutionTrack[] = [
  { id: "gleam", file: "audio/evolutions/major/gleam.wav", minLevel: 1 },
  { id: "lift", file: "audio/evolutions/major/lift.wav", minLevel: 3 },
  { id: "spire", file: "audio/evolutions/major/spire.wav", minLevel: 6 },
  { id: "glow", file: "audio/evolutions/major/glow.wav", minLevel: 8 },
  { id: "crest", file: "audio/evolutions/major/crest.wav", minLevel: 10 },
  { id: "aurora", file: "audio/evolutions/major/aurora.wav", minLevel: 12 },
];

/**
 * The first D-dorian piece. Kept so a later picker or a later evolution can
 * wire it without rendering again. The player does not select these.
 */
export const DORIAN_EVOLUTIONS: readonly EvolutionTrack[] = [
  { id: "drift", file: "audio/evolutions/dorian/drift.wav", minLevel: 1 },
  { id: "wake", file: "audio/evolutions/dorian/wake.wav", minLevel: 3 },
  { id: "current", file: "audio/evolutions/dorian/current.wav", minLevel: 6 },
  { id: "depth", file: "audio/evolutions/dorian/depth.wav", minLevel: 9 },
  { id: "horizon", file: "audio/evolutions/dorian/horizon.wav", minLevel: 12 },
];

/** Pickup that leads into the active evolution `index`. Gleam (0) has none. */
export function bridgeFile(index: number): string | null {
  if (!Number.isInteger(index) || index <= 0 || index >= EVOLUTIONS.length) return null;
  return `audio/evolutions/major/bridge-${index}.wav`;
}

/** Pickup that leads into a parked Dorian evolution. Drift (0) has none. */
export function dorianBridgeFile(index: number): string | null {
  if (!Number.isInteger(index) || index <= 0 || index >= DORIAN_EVOLUTIONS.length) return null;
  return `audio/evolutions/dorian/bridge-${index}.wav`;
}

function assetBase(base: string | undefined): string {
  if (typeof base === "string" && base.length > 0) return base;
  const fromEnv = import.meta.env?.BASE_URL;
  return typeof fromEnv === "string" && fromEnv.length > 0 ? fromEnv : "./";
}

/** Resolve a catalog path against Vite's base. Dev is `./`, Pages is `/mathblitz/`. */
export function evolutionAssetUrl(file: string, base?: string): string {
  const raw = assetBase(base);
  const root = raw.endsWith("/") ? raw : `${raw}/`;
  return `${root}${file.replace(/^\/+/, "")}`;
}

/**
 * Map a tier level onto an evolution.
 * Non-finite levels fall back to gleam. Other values round, then clamp to 1..14.
 * A higher level never selects an earlier evolution.
 */
export function evolutionIndexForLevel(level: number): number {
  const step = Number.isFinite(level) ? Math.round(level) : 1;
  const clamped = Math.min(14, Math.max(1, step));
  let index = 0;
  for (let i = 0; i < EVOLUTIONS.length; i += 1) {
    if (clamped >= EVOLUTIONS[i].minLevel) index = i;
  }
  return index;
}

/** Next loop to fetch ahead of the one that is playing, if any. */
export function prefetchEvolutionIndex(index: number): number | null {
  if (!Number.isInteger(index) || index < 0 || index >= EVOLUTIONS.length - 1) return null;
  return index + 1;
}

export interface EvolutionPlan {
  /** Loop that should be playing once any bridge has finished. */
  index: number;
  /**
   * Bridge to start at the next loop boundary.
   * A jump uses only the bridge into the target, not the bridges in between.
   * A drop (reset) has none.
   */
  bridgeIndex: number | null;
  /** The change waits for the current loop to reach its downbeat. */
  waitForLoopEnd: boolean;
}

/**
 * `playingIndex` is the loop in the bed now, or null before the bed has started.
 * The first start does not wait and does not play a bridge.
 * Before aurora is unlocked, the bed stays on the highest open loop.
 * After that, a loop that is already past gleam still climbs to aurora, then
 * the next downbeat returns to gleam with no bridge. Gleam then stays put,
 * so a fully unlocked sitting begins there and does not settle on aurora.
 */
export function scheduleEvolution(playingIndex: number | null, level: number): EvolutionPlan {
  const unlocked = evolutionIndexForLevel(level);
  const playing = normalizePlaying(playingIndex);
  const last = EVOLUTIONS.length - 1;
  const touring = unlocked === last;
  if (playing === null || (touring && playing === 0)) {
    return { index: touring ? 0 : unlocked, bridgeIndex: null, waitForLoopEnd: false };
  }
  if (touring) {
    const returning = playing === last;
    return {
      index: returning ? 0 : last,
      bridgeIndex: returning ? null : last,
      waitForLoopEnd: true,
    };
  }
  if (playing === unlocked) {
    return { index: unlocked, bridgeIndex: null, waitForLoopEnd: false };
  }
  const bridgeIndex = unlocked > playing ? unlocked : null;
  return { index: unlocked, bridgeIndex, waitForLoopEnd: true };
}

function normalizePlaying(playingIndex: number | null): number | null {
  if (playingIndex === null) return null;
  if (!Number.isInteger(playingIndex) || playingIndex < 0 || playingIndex >= EVOLUTIONS.length) return null;
  return playingIndex;
}

/**
 * Audio-clock time of the next loop downbeat at or after `now`.
 * `cycleStart` is when the current cycle began. `loopSeconds` is the buffer length.
 */
export function nextLoopBoundary(cycleStart: number, now: number, loopSeconds: number): number {
  if (!(loopSeconds > 0) || !Number.isFinite(cycleStart) || !Number.isFinite(now)) return now;
  if (now <= cycleStart) return cycleStart + loopSeconds;
  const steps = Math.ceil((now - cycleStart) / loopSeconds - 1e-9);
  return cycleStart + Math.max(1, steps) * loopSeconds;
}

export function evolutionLoopSeconds(): number {
  return EVOLUTION_LOOP_SECONDS;
}
