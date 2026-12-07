export interface Rng {
  /** Uniform float in [0, 1). */
  next(): number;
  /** Inclusive integer range. */
  int(lo: number, hi: number): number;
  pick<T>(items: readonly T[]): T;
}

/** Deterministic generator. The same seed always yields the same sequence. */
export function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int(lo: number, hi: number): number {
      if (!Number.isInteger(lo) || !Number.isInteger(hi) || hi < lo) {
        throw new Error(`bad int range ${lo}..${hi}`);
      }
      const span = hi - lo + 1;
      return lo + Math.floor(next() * span);
    },
    pick<T>(items: readonly T[]): T {
      if (items.length === 0) throw new Error("pick from empty list");
      return items[Math.floor(next() * items.length)] as T;
    },
  };
}
