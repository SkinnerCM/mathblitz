/**
 * Visual life of a long streak. Weights overlap on purpose.
 * This is not the 35-answer suction in singularity.ts.
 * A generation is 160 answers after 300, seeded so the same index always looks the same.
 */

export const COSMOS_SPAN = 160;
export const COSMOS_REBIRTH_AT = 300;

export interface CosmosFrame {
  plasma: number;
  corona: number;
  expand: number;
  collapse: number;
  hole: number;
  disk: number;
  jets: number;
  /** Spatial warp from 250 to 300. Not the menu suction. */
  warp: number;
  rebirth: number;
  lens: number;
  /** Remaining smoke, 1 full and 0 gone. */
  smoke: number;
  /** -1 pulls inward, +1 blows outward. */
  flow: number;
  spin: number;
  generation: number;
  hue: number;
  /** Fold count. 4 on the authored arc, otherwise a seeded 3..7. */
  symmetry: number;
  /**
   * Particle layout named by the fold.
   * symmetry 3 is fan, 4 ring, 5 spokes, 6 drift, 7 braid.
   */
  particlePattern: CosmosPattern;
  /** The fold as a turn: always symmetry / 8, so 0.375..0.875. */
  phase: number;
  seed: number;
  exotic: number;
  /** -1 or 1. Even folds orbit one way, odd folds the other. */
  orbit: number;
  /** How widely particles leave the core. Grows with exotic. */
  spread: number;
  /** Seeded geometry for this generation. Empty before the first rebirth. */
  structures: readonly CosmosStructure[];
}

export const COSMOS_STRUCTURES = ["disk", "cross", "binary", "shells", "spiral"] as const;
export type CosmosStructure = (typeof COSMOS_STRUCTURES)[number];

/** One pattern per symmetry fold from 3 through 7. */
export const COSMOS_PATTERNS = ["fan", "ring", "spokes", "drift", "braid"] as const;
export type CosmosPattern = (typeof COSMOS_PATTERNS)[number];

export function cosmosSymmetry(generation: number): number {
  if (!Number.isFinite(generation) || generation <= 0) return 4;
  return 3 + Math.floor(cosmosUnit(generation, 2) * 5);
}

export function cosmosPattern(symmetry: number): CosmosPattern {
  const index = Math.max(0, Math.min(COSMOS_PATTERNS.length - 1, Math.floor(symmetry) - 3));
  return COSMOS_PATTERNS[index];
}

export function cosmosPhase(symmetry: number): number {
  const fold = Number.isFinite(symmetry) ? symmetry : 4;
  return Math.max(0, Math.min(0.999, fold / 8));
}

export function cosmosOrbit(symmetry: number): -1 | 1 {
  return Math.floor(symmetry) % 2 === 0 ? 1 : -1;
}

interface Band {
  id: keyof Pick<CosmosFrame, "plasma" | "corona" | "expand" | "collapse" | "hole" | "disk" | "jets" | "warp">;
  from: number;
  to: number;
}

const BANDS: readonly Band[] = [
  { id: "plasma", from: 100, to: 150 },
  { id: "corona", from: 112, to: 158 },
  { id: "expand", from: 150, to: 175 },
  { id: "collapse", from: 175, to: 202 },
  { id: "hole", from: 196, to: 236 },
  { id: "disk", from: 198, to: 234 },
  { id: "jets", from: 214, to: 252 },
  { id: "warp", from: 250, to: 300 },
];

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smooth(n: number, from: number, to: number): number {
  if (to <= from) return n >= to ? 1 : 0;
  const u = clamp01((n - from) / (to - from));
  return u * u * (3 - 2 * u);
}

function fade(n: number, from: number, to: number): number {
  return 1 - smooth(n, from, to);
}

function pulse(n: number, center: number, width: number): number {
  const distance = Math.abs(n - center) / width;
  if (distance >= 1) return 0;
  const u = 1 - distance;
  return u * u * (3 - 2 * u);
}

/** Stable 0..1 mix. Same seed and salt always return the same value. */
export function cosmosUnit(seed: number, salt: number): number {
  let x = (Math.imul(seed + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca77)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/** Rising baseline. Generation g sits strictly below generation g+1 for every seed. */
export function cosmosBaseExotic(generation: number): number {
  if (!Number.isFinite(generation) || generation <= 0) return 0;
  const g = Math.min(generation, 1_000_000);
  return g / (g + 3);
}

export function cosmosGeneration(value: number): number {
  const n = Number.isFinite(value) ? value : 0;
  if (n < COSMOS_REBIRTH_AT) return 0;
  return Math.floor((n - COSMOS_REBIRTH_AT) / COSMOS_SPAN) + 1;
}

export function cosmosAt(value: number, generationOverride?: number): CosmosFrame {
  const n = Number.isFinite(value) ? Math.max(0, value) : 0;
  const band = Object.fromEntries(BANDS.map((phase) => [phase.id, smooth(n, phase.from, phase.to)])) as Pick<
    CosmosFrame,
    Band["id"]
  >;
  const natural = cosmosGeneration(n);
  const generation =
    generationOverride !== undefined && Number.isFinite(generationOverride)
      ? Math.max(0, Math.min(1_000_000, Math.floor(generationOverride)))
      : natural;
  const genPhase = natural === 0 ? 0 : ((n - COSMOS_REBIRTH_AT) % COSMOS_SPAN) / COSMOS_SPAN;
  const genEdge = natural === 0 ? 0 : pulse(genPhase, 0, 0.08);
  const smokeBuilt = n < 15 ? 0 : Math.min(1, (n - 15) / 85);
  const outward = smooth(n, 100, 155);
  const inward = smooth(n, 172, 198);
  const flow = Math.max(-1, Math.min(1, outward * (1 - inward) - inward));
  const baseExotic = cosmosBaseExotic(generation);
  const nextExotic = cosmosBaseExotic(generation + 1);
  const exotic =
    generation === 0 ? 0 : clamp01(baseExotic + (cosmosUnit(generation, 3) - 0.5) * (nextExotic - baseExotic));
  const genFlowRaw = generation === 0 ? flow : genPhase < 0.62 ? 0.35 + exotic * 0.65 : -0.25 - exotic * 0.75;
  const genFlow = Math.max(-1, Math.min(1, genFlowRaw));
  const structureCount = generation === 0 ? 0 : 1 + Math.min(3, Math.floor(exotic * 4));
  const structureStart = Math.floor(cosmosUnit(generation, 6) * COSMOS_STRUCTURES.length);
  const structures: CosmosStructure[] =
    generation === 0
      ? []
      : Array.from({ length: structureCount }, (_, index) => COSMOS_STRUCTURES[(structureStart + index) % COSMOS_STRUCTURES.length]);
  const symmetry = cosmosSymmetry(generation);
  const particlePattern = cosmosPattern(symmetry);
  const phase = cosmosPhase(symmetry);
  const orbit = cosmosOrbit(symmetry);

  const jets =
    band.jets * fade(n, 258, 292) * fade(n, 300, 316) +
    (generation === 0 ? 0 : cosmosUnit(generation, 5) * (genPhase < 0.55 ? 1 : fade(genPhase, 0.55, 0.85)));
  const disk =
    band.disk * (1 - smooth(n, 250, 300) * 0.7) +
    (generation === 0
      ? 0
      : (0.25 + cosmosUnit(generation, 4) * 0.75) * (1 - (genPhase > 0.75 ? smooth(genPhase, 0.75, 1) : 0) * 0.65));

  return {
    plasma: clamp01(generation === 0 ? band.plasma : Math.max(band.plasma, 0.8)),
    corona: clamp01(band.corona * fade(n, 185, 235) + (generation === 0 ? 0 : exotic * 0.45)),
    expand: clamp01(band.expand * fade(n, 175, 202) + (generation === 0 ? 0 : genPhase < 0.7 ? exotic * 0.7 : 0)),
    collapse: clamp01(Math.max(band.collapse, generation === 0 ? 0 : genPhase > 0.72 ? smooth(genPhase, 0.72, 0.96) : 0)),
    hole: clamp01(generation === 0 ? band.hole : 0.35 + exotic * 0.4),
    disk: clamp01(disk),
    jets: clamp01(jets),
    warp: clamp01(Math.max(band.warp * fade(n, 300, 318), generation === 0 ? 0 : smooth(genPhase, 0.78, 1))),
    rebirth: clamp01(Math.max(pulse(n, COSMOS_REBIRTH_AT, 16), genEdge)),
    lens: Math.min(1, band.collapse * 0.28 + band.hole * 0.55 + band.warp * 0.4 + (generation === 0 ? 0 : exotic * 0.35)),
    smoke: clamp01(smokeBuilt * fade(n, 108, 150)),
    flow: genFlow,
    spin: Math.min(6, 0.55 + band.collapse * 1.3 + band.hole * 0.9 + band.warp * 0.8 + Math.min(generation, 40) * 0.04),
    generation,
    hue: generation === 0 ? 0 : Math.round(cosmosUnit(generation, 1) * 360),
    symmetry,
    particlePattern,
    phase,
    seed: generation,
    exotic,
    orbit,
    spread: generation === 0 ? 1 : 0.55 + cosmosUnit(generation, 8) * (0.35 + exotic),
    structures,
  };
}
