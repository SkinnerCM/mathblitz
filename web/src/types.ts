export type TierId =
  | "arithmetic"
  | "number-foundations"
  | "number-sets"
  | "roots"
  | "pre-algebra"
  | "algebra-1"
  | "algebra-2"
  | "geometry"
  | "trigonometry"
  | "precalculus"
  | "calculus"
  | "linear-algebra"
  | "multivariable"
  | "vector-calculus"
  | "differential-equations"
  | "probability"
  | "intermediate-linear-algebra"
  | "convex-optimization"
  | "statistics"
  | "stochastic-processes"
  | "tensors"
  | "tensor-calculus"
  | "matrix-calculus"
  | "point-set-topology"
  | "general-topology"
  | "differential-topology"
  | "abstract-algebra-groups"
  | "algebraic-geometry"
  | "quantum-mechanics"
  | "algebraic-topology"
  | "real-analysis"
  | "partial-differential-equations"
  | "combinatorics"
  | "discrete-math"
  | "differential-geometry"
  | "complex-analysis";

export interface Pt {
  x: number;
  y: number;
}

export interface LabeledPt extends Pt {
  label?: string;
}

/** An x on a curve whose y is read off the samples at draw time and is not stored. */
export interface CurvePin {
  x: number;
  label?: string;
}

export interface Arrow {
  x: number;
  y: number;
  z?: number;
  label: string;
}

export type VisualSpec =
  | { kind: "card"; lines: string[]; caption?: string }
  | {
      kind: "plot";
      points: Pt[];
      marks?: LabeledPt[];
      pins?: CurvePin[];
      caption?: string;
      /** Shade the integrand from y = 0 between these given bounds. */
      area?: { from: number; to: number };
    }
  | { kind: "tangent"; curve: Pt[]; tangent: Pt[]; at: { x: number; y?: number }; caption?: string }
  | {
      kind: "shape";
      shape: "rectangle" | "triangle" | "circle" | "right-triangle";
      labels: Record<string, string>;
      /** Known side lengths used to draw proportions. The unknown side is omitted. */
      measures?: { a?: number; b?: number; c?: number };
      caption?: string;
    }
  | { kind: "unit-circle"; degrees?: number; rayLabel?: string; caption?: string }
  | { kind: "plane"; points: LabeledPt[]; segment?: [Pt, Pt]; caption?: string }
  | { kind: "matrix"; matrix: number[][]; vector?: number[]; caption?: string }
  | { kind: "vectors"; vectors: Arrow[]; join?: "+" | "·" | "×"; caption?: string }
  | { kind: "balance"; left: string; right: string; caption?: string }
  | { kind: "powers"; base: number; left: number; right: number; mode: "product" | "tower"; caption?: string }
  | { kind: "levels"; curves: Pt[][]; caption?: string }
  | { kind: "field"; arrows: { x: number; y: number; dx: number; dy: number }[]; curve?: Pt[]; caption?: string }
  | { kind: "slope-field"; marks: { x: number; y: number; slope: number }[]; curve?: Pt[]; caption?: string }
  | { kind: "bars"; bars: { x: number; h: number }[]; shade?: number; caption?: string }
  | { kind: "surface"; rows: number[][]; caption?: string };

export interface ChoiceOption {
  token: string;
  /** Words the player can type, besides the token. */
  label: string;
  aliases?: string[];
  /** Short answer shown in parentheses, such as C or M. Case distinguishes m from M. */
  letter?: string;
}

/** A listed word. A unique first letter is also accepted. Anything outside the list is invalid. */
export interface ChoiceSpec {
  correct: string;
  options: ChoiceOption[];
}

export interface Problem {
  tierId: TierId;
  prompt: string;
  answer: number | number[];
  /** Absolute error allowed. 0 requires an exact match. When every answer is an integer, a non-integer input is invalid. */
  tolerance: number;
  formatHint: string;
  /** Extra spellings, compared after normalize() (sqrt, root, pi, fractions, ignored spaces). */
  accept?: string[];
  visual?: VisualSpec;
  /** Operands or source numbers, in the order a test can recompute from. */
  given?: readonly number[];
  /** Display math for tiers above arithmetic. Newlines are separate formulas. */
  tex?: string;
  /** When set, the player enters a matrix of this exact shape. A column vector is n by 1. */
  matrix?: number[][];
  /** When set, the answer is one of these listed options instead of a number. */
  choice?: ChoiceSpec;
  /**
   * Opt-in equivalence. Unset answers stay exact.
   * `nonzero-scale` accepts any nonzero multiple of one vector.
   * `same-span` accepts any basis of the same span, in any order.
   */
  upTo?: "nonzero-scale" | "same-span";
  /** Length of each vector when `upTo` is `same-span` and the answer is a flat list. */
  spanOf?: number;
}
