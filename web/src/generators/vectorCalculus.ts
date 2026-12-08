import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, buildProblem, hideAnswer, nonzero } from "./format";

function cross(left: readonly number[], right: readonly number[]): [number, number, number] {
  return [
    (left[1] ?? 0) * (right[2] ?? 0) - (left[2] ?? 0) * (right[1] ?? 0),
    (left[2] ?? 0) * (right[0] ?? 0) - (left[0] ?? 0) * (right[2] ?? 0),
    (left[0] ?? 0) * (right[1] ?? 0) - (left[1] ?? 0) * (right[0] ?? 0),
  ];
}

function same(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function arrows(
  field: (x: number, y: number) => [number, number],
  prompt: string,
  answers: readonly number[],
): { x: number; y: number; dx: number; dy: number }[] {
  const drawn = [];
  for (const x of [-2, -1, 0, 1, 2]) {
    for (const y of [-2, -1, 0, 1, 2]) {
      const [dx, dy] = field(x, y);
      const len = Math.hypot(dx, dy) || 1;
      drawn.push({
        x: hideAnswer(x, prompt, answers),
        y: hideAnswer(y, prompt, answers),
        dx: hideAnswer((dx / len) * 0.38, prompt, answers),
        dy: hideAnswer((dy / len) * 0.38, prompt, answers),
      });
    }
  }
  return drawn;
}

function crossProduct(rng: Rng): Problem {
  let left: [number, number, number] = [1, 0, 0];
  let right: [number, number, number] = [0, 1, 0];
  let normal = cross(left, right);
  for (let attempt = 0; attempt < 16; attempt += 1) {
    left = [rng.int(-3, 3), rng.int(-3, 3), rng.int(-3, 3)];
    right = [rng.int(-3, 3), rng.int(-3, 3), rng.int(-3, 3)];
    normal = cross(left, right);
    if (normal.some((value) => value !== 0) && !same(normal, left) && !same(normal, right)) break;
  }
  if (!normal.some((value) => value !== 0) || same(normal, left) || same(normal, right)) {
    left = [1, 0, 0];
    right = [0, 1, 0];
    normal = [0, 0, 1];
  }
  const prompt = `What is the cross product of <${left.join(", ")}> and <${right.join(", ")}>?`;
  return buildProblem({
    tierId: "vector-calculus",
    prompt,
    answer: normal,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [...left, ...right],
    matrix: normal.map((value) => [value]),
    tex: `\\langle ${left.join(", ")} \\rangle \\times \\langle ${right.join(", ")} \\rangle = ?`,
    visual: {
      kind: "vectors",
      vectors: [
        { x: left[0], y: left[1], z: left[2], label: "a" },
        { x: right[0], y: right[1], z: right[2], label: "b" },
      ],
      join: "×",
      caption: "cross product",
    },
  });
}

function planeConstant(rng: Rng): Problem {
  const a = rng.pick([2, 3, 4]);
  const b = rng.pick([1, 2]);
  const c = rng.pick([1, 3]);
  const x = rng.pick([1, 2]);
  const y = rng.pick([3, 5]);
  const z = rng.pick([1, 4]);
  const answer = a * x + b * y + c * z;
  const prompt = `A plane has normal <${a}, ${b}, ${c}> and passes through (${x}, ${y}, ${z}). In the form ${a}x + ${b}y + ${c}z = ?, what is the constant?`;
  return buildProblem({
    tierId: "vector-calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, b, c, x, y, z],
    tex: `${a}x + ${b}y + ${c}z = ?\n\\text{through } (${x}, ${y}, ${z})`,
    visual: {
      kind: "vectors",
      vectors: [{ x: a, y: b, z: c, label: "n" }],
      caption: "normal",
    },
  });
}

function divergence(rng: Rng): Problem {
  const x = rng.int(1, 3);
  const y = rng.int(1, 3);
  const answer = 2 * x + 2 * y + 1;
  const prompt = `Let F = (x^2, y^2, z). What is the divergence of F at (${x}, ${y}, 1)?`;
  return buildProblem({
    tierId: "vector-calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [x, y],
    tex: `F = (x^{2}, y^{2}, z)\n\\nabla \\cdot F(${x}, ${y}, 1) = ?`,
    visual: {
      kind: "field",
      arrows: arrows((u, v) => [2 * u, 2 * v], prompt, [answer]),
      caption: "divergence",
    },
  });
}

function curl(rng: Rng): Problem {
  const x = rng.int(1, 4);
  const y = rng.int(2, 6);
  const answer = y - 1;
  const prompt = `Let F = (x + y, xy, 0). What is the k component of the curl at (${x}, ${y}, 0)?`;
  return buildProblem({
    tierId: "vector-calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [x, y],
    tex: `F = (x + y, xy, 0)\n(\\nabla \\times F) \\cdot \\mathbf{k} \\text{ at } (${x}, ${y}, 0) = ?`,
    visual: {
      kind: "field",
      arrows: arrows((u, v) => [u + v, u * v], prompt, [answer]),
      caption: "curl",
    },
  });
}

function lineIntegral(rng: Rng): Problem {
  const x1 = rng.pick([1, 2]);
  const y1 = rng.pick([1, 2]);
  const x2 = rng.pick([3, 4]);
  const y2 = rng.pick([1, 2]);
  const answer = x2 * x2 * y2 - x1 * x1 * y1;
  const prompt = `Let f(x, y) = x^2 y. What is the line integral of the gradient of f from (${x1}, ${y1}) to (${x2}, ${y2})?`;
  return buildProblem({
    tierId: "vector-calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [x1, y1, x2, y2],
    tex: `f(x, y) = x^{2}y\n\\int_{(${x1}, ${y1})}^{(${x2}, ${y2})} \\nabla f \\cdot d\\mathbf{r} = ?`,
    visual: {
      kind: "field",
      arrows: arrows((u, v) => [2 * u * v, u * u], prompt, [answer]),
      curve: [{ x: x1, y: y1 }, { x: x2, y: y2 }],
      caption: "conservative field",
    },
  });
}

function green(rng: Rng): Problem {
  const width = rng.int(3, 6);
  const height = rng.int(3, 6);
  const answer = width * height;
  const prompt = `By Green's theorem, what is the area of the rectangle with corners (0, 0), (${width}, 0), (${width}, ${height}), and (0, ${height})?`;
  return buildProblem({
    tierId: "vector-calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [width, height],
    tex: `\\text{area of } [0, ${width}] \\times [0, ${height}] = ?`,
    visual: {
      kind: "levels",
      curves: [[
        { x: 0, y: 0 },
        { x: width, y: 0 },
        { x: width, y: height },
        { x: 0, y: height },
        { x: 0, y: 0 },
      ]],
      caption: "region",
    },
  });
}

function flux(rng: Rng): Problem {
  const horizontal = rng.int(2, 5);
  const vertical = nonzero(rng, -3, 3);
  const normal = rng.int(2, 6);
  const area = rng.int(3, 6);
  const answer = normal * area;
  const prompt = `A constant field <${horizontal}, ${vertical}, ${normal}> passes through a horizontal rectangle of area ${area}. What is the flux?`;
  return buildProblem({
    tierId: "vector-calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [horizontal, vertical, normal, area],
    tex: `F = \\langle ${horizontal}, ${vertical}, ${normal} \\rangle\n\\text{flux through area } ${area} = ?`,
    visual: {
      kind: "field",
      arrows: arrows(() => [horizontal, normal], prompt, [answer]),
      caption: "flux",
    },
  });
}

export function makeVectorCalculus(rng: Rng): Problem {
  return rng.pick([crossProduct, planeConstant, divergence, curl, lineIntegral, green, flux])(rng);
}
