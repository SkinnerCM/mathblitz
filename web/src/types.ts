export type TierId =
  | "arithmetic"
  | "roots"
  | "pre-algebra"
  | "algebra-1"
  | "algebra-2"
  | "geometry"
  | "trigonometry"
  | "precalculus"
  | "calculus"
  | "linear-algebra";

export interface Pt {
  x: number;
  y: number;
}

export interface LabeledPt extends Pt {
  label?: string;
}

export interface Arrow {
  x: number;
  y: number;
  label: string;
}

export type VisualSpec =
  | { kind: "card"; lines: string[]; caption?: string }
  | { kind: "plot"; points: Pt[]; marks?: LabeledPt[]; caption?: string }
  | { kind: "tangent"; curve: Pt[]; tangent: Pt[]; at: Pt; caption?: string }
  | {
      kind: "shape";
      shape: "rectangle" | "triangle" | "circle" | "right-triangle";
      labels: Record<string, string>;
      caption?: string;
    }
  | { kind: "unit-circle"; degrees: number; caption?: string }
  | { kind: "plane"; points: LabeledPt[]; segment?: [Pt, Pt]; caption?: string }
  | { kind: "matrix"; matrix: number[][]; vector?: number[]; caption?: string }
  | { kind: "vectors"; vectors: Arrow[]; caption?: string };

export interface Problem {
  tierId: TierId;
  prompt: string;
  answer: number | number[];
  /** Absolute error allowed. 0 means the parsed value must be an integer equal to the answer. */
  tolerance: number;
  formatHint: string;
  /** Extra spellings, compared after normalize() (sqrt, fractions, ignored spaces). */
  accept?: string[];
  visual?: VisualSpec;
  /** Operands or source numbers, in the order a test can recompute from. */
  given?: readonly number[];
}
