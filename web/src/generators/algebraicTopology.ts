import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, HINT_INTS, bmatrix, buildProblem } from "./format";
import { bandFor, type Band } from "./support";

const TIER = "algebraic-topology" as const;

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function countsOf(spheres: number, dimension: number): number[] {
  const counts = Array.from({ length: dimension + 1 }, () => 0);
  counts[0] = 1;
  counts[dimension] = spheres;
  return counts;
}

function homology(rng: Rng, band: Band): Problem {
  if (band === "late" && rng.next() < 0.5) {
    if (rng.next() < 0.5) {
      return ask({
        prompt: "Homology. The space is the real projective plane. The first homology group is cyclic of order m. What is m?",
        answer: 2,
        formatHint: HINT_INT,
        given: [2],
        tex: "m = ?",
      });
    }
    const degree = rng.int(0, 2);
    return ask({
      prompt: `Homology. The space is the real projective plane. What is the Betti number b${degree}?`,
      answer: degree === 0 ? 1 : 0,
      formatHint: HINT_INT,
      given: [degree],
      tex: `b_{${degree}} = ?`,
    });
  }

  let counts: number[];
  let lead: string;
  if (band !== "early" && rng.next() < 0.4) {
    counts = [1, 2, 1];
    lead = "Homology. The torus has cells by dimension, starting at dimension 0.";
  } else {
    const dimension = band === "early" ? rng.pick([1, 2]) : rng.int(1, 3);
    const spheres = band === "early" ? rng.int(1, 4) : band === "mid" ? rng.int(1, 6) : rng.int(1, 8);
    counts = countsOf(spheres, dimension);
    const noun = dimension === 1
      ? (spheres === 1 ? "circle" : "circles")
      : (spheres === 1 ? "sphere" : "spheres");
    const shape = dimension === 1 ? `${spheres} ${noun}` : `${spheres} ${noun} of dimension ${dimension}`;
    lead = `Homology. A wedge of ${shape} has cells by dimension, starting at dimension 0.`;
  }
  const listed = counts.join(", ");
  const rule = "Every boundary is the zero map, so each Betti number equals the cell count in that dimension.";
  if (band === "mid" && rng.next() < 0.5) {
    const names = counts.map((_, index) => `b${index}`).join(", then ");
    return ask({
      prompt: `${lead} The counts are ${listed}. ${rule} Enter ${names}.`,
      answer: counts,
      formatHint: HINT_INTS,
      given: counts,
      tex: `${counts.map((_, index) => `b_{${index}}`).join(", ")} = ?`,
    });
  }
  const degree = rng.int(0, counts.length - 1);
  return ask({
    prompt: `${lead} The counts are ${listed}. ${rule} What is b${degree}?`,
    answer: counts[degree] ?? 0,
    formatHint: HINT_INT,
    given: [...counts, degree],
    tex: `b_{${degree}} = ?`,
  });
}

function euler(rng: Rng, band: Band): Problem {
  const length = band === "mid" ? 4 : 3;
  const counts = [rng.int(1, 8), ...Array.from({ length: length - 1 }, () => rng.int(0, 8))];
  const chi = counts.reduce((sum, value, index) => sum + (index % 2 === 0 ? value : -value), 0);
  const kind = rng.next() < 0.5 ? "cell counts" : "Betti numbers";
  return ask({
    prompt: `Euler. The ${kind}, starting at dimension 0, are ${counts.join(", ")}. What is the Euler characteristic?`,
    answer: chi,
    formatHint: HINT_INT,
    given: counts,
    tex: "\\chi = ?",
  });
}

function reducedRows(rng: Rng, rowCount: number, colCount: number): number[][] {
  const rows: number[][] = [];
  let pivot = 0;
  for (let index = 0; index < rowCount; index += 1) {
    const row = Array.from({ length: colCount }, () => 0);
    if (pivot < colCount && rng.next() < 0.75) {
      row[pivot] = rng.pick([-1, 1, 2]);
      for (let col = pivot + 1; col < colCount; col += 1) row[col] = rng.int(-1, 2);
      pivot += 1;
    }
    rows.push(row);
  }
  const nonzero = rows.filter((row) => row.some((value) => value !== 0));
  const zeros = rows.filter((row) => row.every((value) => value === 0));
  return [...nonzero, ...zeros];
}

function rowText(row: readonly number[]): string {
  return `(${row.join(", ")})`;
}

function boundary(rng: Rng, band: Band): Problem {
  const rowCount = band === "early" ? 1 : band === "mid" ? 2 : rng.int(2, 3);
  const colCount = rowCount + rng.int(0, 2);
  const rows = reducedRows(rng, rowCount, colCount);
  const image = rows.filter((row) => row.some((value) => value !== 0)).length;
  const kernel = colCount - image;
  const wantKernel = rng.next() < 0.5;
  const listed = rows.length === 1
    ? rowText(rows[0] ?? [])
    : `${rows.slice(0, -1).map(rowText).join(", ")} and ${rowText(rows[rows.length - 1] ?? [])}`;
  return ask({
    prompt: `Boundary. The boundary matrix is already reduced, so the image rank is the number of nonzero rows and the kernel rank is the column count minus the image rank. The rows are ${listed}. What is the ${wantKernel ? "kernel" : "image"} rank?`,
    answer: wantKernel ? kernel : image,
    formatHint: HINT_INT,
    given: [...rows.flat(), colCount, wantKernel ? 1 : 0],
    tex: `${bmatrix(rows)}\n${wantKernel ? "\\dim \\ker" : "\\operatorname{rank}"} = ?`,
  });
}

function fundamental(rng: Rng, band: Band): Problem {
  const circles = band === "early" ? rng.int(1, 4) : band === "mid" ? rng.int(1, 7) : rng.int(1, 9);
  return ask({
    prompt: `Fundamental. The number of circles in the wedge is ${circles}. The fundamental group is free on that many generators. What is the rank?`,
    answer: circles,
    formatHint: HINT_INT,
    given: [circles],
    tex: "\\operatorname{rank} = ?",
  });
}

function jones(rng: Rng, band: Band): Problem {
  const unknot = band === "early" || rng.next() < 0.5;
  const point = unknot ? rng.pick([1, -1]) : band === "late" ? -1 : 1;
  const value = unknot ? 1 : point + point ** 3 - point ** 4;
  const name = unknot ? "unknot" : "trefoil";
  const polynomial = unknot ? "1" : "t + t^3 - t^4";
  return ask({
    prompt: `Jones. The ${name} has Jones polynomial ${polynomial}. The value of t is ${point}, a root of unity. What is the value?`,
    answer: value,
    formatHint: HINT_INT,
    given: [point],
    tex: `V(${point}) = ?`,
  });
}

function covering(rng: Rng, band: Band): Problem {
  if (band === "early") {
    const sheets = rng.int(1, 6);
    return ask({
      prompt: `Covering. The circle map multiplies angles by ${sheets}. How many sheets does the covering have?`,
      answer: sheets,
      formatHint: HINT_INT,
      given: [sheets],
      tex: "s = ?",
    });
  }
  const sheets = band === "mid" ? rng.int(2, 5) : rng.int(2, 6);
  const vertices = rng.int(1, 3);
  if (band === "mid") {
    return ask({
      prompt: `Covering. The base vertex count is ${vertices}. The cover vertex count is ${sheets * vertices}. How many sheets does the covering have?`,
      answer: sheets,
      formatHint: HINT_INT,
      given: [vertices, sheets * vertices],
      tex: "s = ?",
    });
  }
  const edges = rng.int(1, 4);
  return ask({
    prompt: `Covering. The base vertex count is ${vertices} and the base edge count is ${edges}. The cover vertex count is ${sheets * vertices} and the cover edge count is ${sheets * edges}. How many sheets does the covering have?`,
    answer: sheets,
    formatHint: HINT_INT,
    given: [vertices, edges, sheets * vertices, sheets * edges],
    tex: "s = ?",
  });
}

export function makeAlgebraicTopology(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  const topic = rng.int(0, 5);
  if (topic === 0) return homology(rng, band);
  if (topic === 1) return euler(rng, band);
  if (topic === 2) return boundary(rng, band);
  if (topic === 3) return fundamental(rng, band);
  if (topic === 4) return jones(rng, band);
  return covering(rng, band);
}
