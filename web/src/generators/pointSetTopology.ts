import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_FRAC, HINT_INT, HINT_INTS, buildProblem } from "./format";
import { bandFor, yesNo } from "./support";

const TIER = "point-set-topology" as const;
const YES_NO = "\\text{(y) yes} \\qquad \\text{(n) no}";
const OPEN_OPTIONS = "\\text{(o) open} \\quad \\text{(c) closed} \\quad \\text{(b) both} \\quad \\text{(n) neither}";
const SET_HINT = "Enter integers separated by a comma, in increasing order.";

const OPENNESS: ChoiceSpec = {
  correct: "open",
  options: [
    { token: "open", label: "open", letter: "o" },
    { token: "closed", label: "closed", letter: "c" },
    { token: "both", label: "both", letter: "b" },
    { token: "neither", label: "neither", letter: "n" },
  ],
};

type Openness = "open" | "closed" | "both" | "neither";

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  // No visual: tex states the whole question.
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function openness(prompt: string, tex: string, correct: Openness, given: number[]): Problem {
  return ask({
    prompt: `${prompt} Is it open, closed, both, or neither?`,
    answer: [],
    formatHint: "Enter open (o), closed (c), both (b), or neither (n).",
    choice: { ...OPENNESS, correct },
    given,
    tex: `${tex}\n\\text{In } \\mathbb{R}\\text{: open, closed, both, or neither?}\n${OPEN_OPTIONS}`,
  });
}

function half(value: number): string {
  return Number.isInteger(value) ? String(value) : `\\tfrac{${value * 2}}{2}`;
}

// ---------- open and closed sets in R ----------

function intervalKind(rng: Rng): Problem {
  const left = rng.int(-3, 3);
  const right = left + rng.int(1, 5);
  const kind = rng.pick(["open", "closed", "half-left", "half-right", "ray-open", "ray-closed"] as const);
  const shapes: Record<typeof kind, [string, Openness]> = {
    open: [`(${left}, ${right})`, "open"],
    closed: [`[${left}, ${right}]`, "closed"],
    "half-left": [`[${left}, ${right})`, "neither"],
    "half-right": [`(${left}, ${right}]`, "neither"],
    "ray-open": [`(${left}, \\infty)`, "open"],
    "ray-closed": [`[${left}, \\infty)`, "closed"],
  };
  const [set, correct] = shapes[kind];
  return openness(`U = ${set.replace("\\infty", "infinity")} in R.`, `U = ${set}`, correct, [left, right]);
}

function specialSet(rng: Rng): Problem {
  const point = rng.int(-5, 5);
  const item = rng.pick([
    { prompt: `U = {${point}} in R.`, tex: `U = \\{${point}\\}`, correct: "closed" as const },
    { prompt: "U = R, the whole line.", tex: "U = \\mathbb{R}", correct: "both" as const },
    { prompt: "U is the empty set in R.", tex: "U = \\varnothing", correct: "both" as const },
    { prompt: "U = Z, the integers, in R.", tex: "U = \\mathbb{Z}", correct: "closed" as const },
    { prompt: "U = Q, the rationals, in R.", tex: "U = \\mathbb{Q}", correct: "neither" as const },
  ]);
  return openness(item.prompt, item.tex, item.correct, [point]);
}

function unionKind(rng: Rng): Problem {
  const a = rng.int(-3, 2);
  const b = a + rng.int(1, 3);
  const c = b + rng.int(2, 4);
  const d = c + rng.int(1, 3);
  const item = rng.pick([
    { set: `(${a}, ${b}) \\cup \\{${c}\\}`, correct: "neither" as const },
    { set: `[${a}, ${b}] \\cup \\{${c}\\}`, correct: "closed" as const },
    { set: `(${a}, ${b}) \\cup (${c}, ${d})`, correct: "open" as const },
    { set: `[${a}, ${b}] \\cup [${c}, ${d}]`, correct: "closed" as const },
    { set: `(${a}, ${b}] \\cup (${c}, ${d})`, correct: "neither" as const },
  ]);
  return openness(`U = ${item.set.replace(/\\cup/g, "union").replace(/\\[{}]/g, "")}.`, `U = ${item.set}`, item.correct, [a, b, c, d]);
}

function largestEpsilon(rng: Rng): Problem {
  const left = rng.int(-3, 2);
  const right = left + rng.int(2, 7);
  const halfStep = rng.next() < 0.4;
  const at = halfStep ? rng.int(left, right - 1) + 0.5 : rng.int(left + 1, right - 1);
  const answer = Math.min(at - left, right - at);
  return ask({
    prompt: `What is the largest epsilon such that (${at} - epsilon, ${at} + epsilon) is contained in (${left}, ${right})?`,
    answer,
    formatHint: halfStep ? HINT_FRAC : HINT_INT,
    given: [left, right, at],
    tex: `U = (${left}, ${right}),\\quad x = ${half(at)}\n\\text{largest } \\varepsilon \\text{ with } (x - \\varepsilon,\\ x + \\varepsilon) \\subseteq U\n\\varepsilon = ?`,
  });
}

function boundary(rng: Rng): Problem {
  const start = rng.int(-3, 2);
  const cut = start + rng.int(1, 3);
  const end = cut + rng.int(1, 3);
  return ask({
    prompt: `List the boundary points of [${start}, ${cut}) union (${cut}, ${end}], in increasing order.`,
    answer: [start, cut, end],
    formatHint: SET_HINT,
    given: [start, cut, end],
    tex: `U = [${start}, ${cut}) \\cup (${cut}, ${end}]\\quad \\text{(list in increasing order)}\n\\partial U = ?`,
  });
}

function isolated(rng: Rng): Problem {
  const a = rng.int(-3, 2);
  const b = a + rng.int(2, 4);
  const p = b + rng.int(1, 3);
  const q = p + rng.int(1, 3);
  return ask({
    prompt: `List the isolated points of (${a}, ${b}) union {${p}, ${q}}, in increasing order.`,
    answer: [p, q],
    formatHint: SET_HINT,
    given: [a, b, p, q],
    tex: `U = (${a}, ${b}) \\cup \\{${p}, ${q}\\}\\quad \\text{(list in increasing order)}\n\\text{isolated points of } U = ?`,
  });
}

function interiorEnds(rng: Rng): Problem {
  const a = rng.int(-3, 2);
  const b = a + rng.int(2, 4);
  const p = b + rng.int(1, 3);
  return ask({
    prompt: `The interior of [${a}, ${b}] union {${p}} is an open interval (a, b). Enter a, b.`,
    answer: [a, b],
    formatHint: HINT_INTS,
    given: [a, b, p],
    tex: `U = [${a}, ${b}] \\cup \\{${p}\\}\n\\operatorname{int} U = (a, b)\n(a, b) = ?`,
  });
}

// ---------- finite topological spaces ----------

type Family = number[][];

/** Small topologies on {1, ..., n}. Each is relabeled at random before use. */
const SPACES: readonly { size: number; opens: Family }[] = [
  { size: 3, opens: [[], [1], [1, 2], [1, 2, 3]] },
  { size: 3, opens: [[], [1], [2], [1, 2], [1, 2, 3]] },
  { size: 3, opens: [[], [1, 2], [1, 2, 3]] },
  { size: 3, opens: [[], [1], [1, 2], [1, 3], [1, 2, 3]] },
  { size: 4, opens: [[], [1], [1, 2], [3, 4], [1, 3, 4], [1, 2, 3, 4]] },
  { size: 4, opens: [[], [1], [2], [1, 2], [1, 2, 3], [1, 2, 3, 4]] },
];

function sorted(set: readonly number[]): number[] {
  return [...set].sort((left, right) => left - right);
}

function same(left: readonly number[], right: readonly number[]): boolean {
  const a = sorted(left);
  const b = sorted(right);
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function has(family: Family, set: readonly number[]): boolean {
  return family.some((member) => same(member, set));
}

function setTex(set: readonly number[]): string {
  return set.length === 0 ? "\\varnothing" : `\\{${sorted(set).join(", ")}\\}`;
}

function familyTex(family: Family): string {
  return `\\{${family.map(setTex).join(",\\ ")}\\}`;
}

function setText(set: readonly number[]): string {
  return set.length === 0 ? "empty" : `{${sorted(set).join(", ")}}`;
}

function familyText(family: Family): string {
  return family.map(setText).join(", ");
}

function relabeled(rng: Rng): { points: number[]; opens: Family } {
  const space = rng.pick(SPACES);
  const labels = Array.from({ length: space.size }, (_, index) => index + 1);
  for (let index = labels.length - 1; index > 0; index -= 1) {
    const swap = rng.int(0, index);
    [labels[index], labels[swap]] = [labels[swap] ?? 0, labels[index] ?? 0];
  }
  const move = (point: number) => labels[point - 1] ?? point;
  const opens = space.opens.map((set) => sorted(set.map(move))).sort((a, b) => a.length - b.length || (a[0] ?? 0) - (b[0] ?? 0));
  return { points: labels.slice().sort((a, b) => a - b), opens };
}

function isTopology(points: readonly number[], family: Family): boolean {
  if (!has(family, []) || !has(family, points)) return false;
  for (const a of family) {
    for (const b of family) {
      const union = sorted([...new Set([...a, ...b])]);
      const meet = a.filter((value) => b.includes(value));
      if (!has(family, union) || !has(family, meet)) return false;
    }
  }
  return true;
}

function closure(points: readonly number[], opens: Family, set: readonly number[]): number[] {
  // The complement of the union of open sets that miss `set`.
  const away = new Set<number>();
  for (const open of opens) if (open.every((value) => !set.includes(value))) open.forEach((value) => away.add(value));
  return points.filter((value) => !away.has(value));
}

function interior(opens: Family, set: readonly number[]): number[] {
  const inside = new Set<number>();
  for (const open of opens) if (open.every((value) => set.includes(value))) open.forEach((value) => inside.add(value));
  return sorted([...inside]);
}

function subsets(points: readonly number[]): number[][] {
  const out: number[][] = [];
  for (let mask = 1; mask < 1 << points.length; mask += 1) out.push(points.filter((_, index) => mask & (1 << index)));
  return out;
}

function topologyTex(points: readonly number[], opens: Family): string {
  return `X = ${setTex(points)},\\quad \\tau = ${familyTex(opens)}`;
}

function topologyText(points: readonly number[], opens: Family): string {
  return `X = ${setText(points)} with open sets ${familyText(opens)}.`;
}

function closureOf(rng: Rng): Problem {
  const { points, opens } = relabeled(rng);
  const choices = subsets(points).filter((set) => set.length < points.length && !same(closure(points, opens, set), set));
  const target = choices.length > 0 ? rng.pick(choices) : [points[0] ?? 1];
  const answer = closure(points, opens, target);
  return ask({
    prompt: `${topologyText(points, opens)} What is the closure of ${setText(target)}? List its points in increasing order.`,
    answer,
    formatHint: SET_HINT,
    given: [...points, ...target],
    tex: `${topologyTex(points, opens)}\n\\text{(list the points in increasing order)}\n\\overline{${setTex(target)}} = ?`,
  });
}

function interiorOf(rng: Rng): Problem {
  const { points, opens } = relabeled(rng);
  // Nonempty interiors only, and not already open, so the answer is never the empty set or the set itself.
  const choices = subsets(points).filter((set) => {
    const inner = interior(opens, set);
    return inner.length > 0 && !same(inner, set);
  });
  const target = choices.length > 0 ? rng.pick(choices) : points;
  const answer = interior(opens, target);
  return ask({
    prompt: `${topologyText(points, opens)} What is the interior of ${setText(target)}? List its points in increasing order.`,
    answer,
    formatHint: SET_HINT,
    given: [...points, ...target],
    tex: `${topologyTex(points, opens)}\n\\text{(list the points in increasing order)}\n\\operatorname{int} ${setTex(target)} = ?`,
  });
}

function topologyCheck(rng: Rng): Problem {
  const { points, opens } = relabeled(rng);
  const broken = rng.next() < 0.5;
  const middle = opens.filter((set) => set.length > 0 && set.length < points.length);
  let family = opens;
  if (broken && middle.length > 0) {
    const drop = rng.pick(middle);
    family = opens.filter((set) => !same(set, drop));
  }
  const valid = isTopology(points, family);
  return ask({
    prompt: `X = ${setText(points)}. Is ${familyText(family)} a topology on X?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(valid ? "yes" : "no"),
    given: points,
    tex: `X = ${setTex(points)},\\quad \\tau = ${familyTex(family)}\n\\text{Is } \\tau \\text{ a topology on } X\\text{?}\n${YES_NO}`,
  });
}

function missingSet(rng: Rng): Problem {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const { points, opens } = relabeled(rng);
    const middle = opens.filter((set) => set.length > 0 && set.length < points.length);
    if (middle.length === 0) continue;
    const drop = rng.pick(middle);
    const family = opens.filter((set) => !same(set, drop));
    if (isTopology(points, family)) continue;
    // The dropped set must be the only single set that repairs the family.
    const repairs = subsets(points).filter((set) => !has(family, set) && isTopology(points, [...family, set]));
    if (repairs.length !== 1) continue;
    return ask({
      prompt: `X = ${setText(points)}. ${familyText(family)} is not a topology on X. Which single set must be added? List its points in increasing order.`,
      answer: sorted(drop),
      formatHint: SET_HINT,
      given: points,
      tex: `X = ${setTex(points)},\\quad \\tau = ${familyTex(family)}\n\\text{(list its points in increasing order)}\n\\text{the one set to add so } \\tau \\text{ is a topology} = ?`,
    });
  }
  return chainRepair(rng);
}

/** A chain with two singletons and the whole set. Their union is the unique missing open set. */
function chainRepair(rng: Rng): Problem {
  const start = rng.int(0, 3);
  const points = [start, start + 1, start + 2];
  const pairs: [number, number][] = [
    [points[0] ?? 0, points[1] ?? 1],
    [points[0] ?? 0, points[2] ?? 2],
    [points[1] ?? 1, points[2] ?? 2],
  ];
  const pair = rng.pick(pairs);
  const family = [[], [pair[0]], [pair[1]], points].map((set) => sorted(set));
  const answer = sorted(pair);
  return ask({
    prompt: `X = ${setText(points)}. ${familyText(family)} is not a topology on X. Which single set must be added? List its points in increasing order.`,
    answer,
    formatHint: SET_HINT,
    given: points,
    tex: `X = ${setTex(points)},\\quad \\tau = ${familyTex(family)}\n\\text{(list its points in increasing order)}\n\\text{the one set to add so } \\tau \\text{ is a topology} = ?`,
  });
}

function finiteMap(rng: Rng): Problem {
  const { points, opens } = relabeled(rng);
  const values = points.map(() => rng.int(0, 1));
  if (values.every((value) => value === values[0])) values[0] = 1 - (values[0] ?? 0);
  const preimage = points.filter((_, index) => values[index] === 1);
  const continuous = has(opens, preimage);
  const listing = points.map((point, index) => `f(${point}) = ${values[index]}`);
  return ask({
    prompt: `${topologyText(points, opens)} Y = {0, 1} has open sets empty, {1}, and Y. ${listing.join(", ")}. Is f continuous?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(continuous ? "yes" : "no"),
    given: [...points, ...values],
    tex: `${topologyTex(points, opens)}\nY = \\{0, 1\\},\\ \\tau_Y = \\{\\varnothing, \\{1\\}, Y\\},\\quad ${listing.join(",\\ ")}\n\\text{Is } f : X \\to Y \\text{ continuous?} \\qquad ${YES_NO}`,
  });
}

function continuousCount(rng: Rng): Problem {
  const { points, opens } = relabeled(rng);
  // f is continuous exactly when f^{-1}({1}) is open, so there is one continuous map per open set.
  return ask({
    prompt: `${topologyText(points, opens)} Y = {0, 1} has open sets empty, {1}, and Y. How many maps X to Y are continuous?`,
    answer: opens.length,
    formatHint: HINT_INT,
    given: points,
    tex: `${topologyTex(points, opens)}\nY = \\{0, 1\\},\\quad \\tau_Y = \\{\\varnothing, \\{1\\}, Y\\}\n\\#\\{\\text{continuous } f : X \\to Y\\} = ?`,
  });
}

function connectedFinite(rng: Rng): Problem {
  const pick = rng.int(0, 2);
  let points: number[];
  let opens: Family;
  if (pick === 0) {
    ({ points, opens } = relabeled(rng));
  } else if (pick === 1) {
    const start = rng.int(0, 4);
    points = [start, start + 1];
    opens = [[], [points[0] ?? 0], [points[1] ?? 1], points];
  } else {
    const start = rng.int(0, 3);
    points = [start, start + 1, start + 2];
    const alone = rng.pick(points);
    const rest = points.filter((point) => point !== alone);
    opens = [[], [alone], rest, points].map((set) => sorted(set));
  }
  // Disconnected when some open set other than empty and X has an open complement.
  const split = opens.some((set) => set.length > 0 && set.length < points.length && has(opens, points.filter((p) => !set.includes(p))));
  return ask({
    prompt: `${topologyText(points, opens)} Is X connected?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(split ? "no" : "yes"),
    given: points,
    tex: `${topologyTex(points, opens)}\n\\text{Is } X \\text{ connected?}\n${YES_NO}`,
  });
}

// ---------- continuity on R ----------

function preimageLine(rng: Rng): Problem {
  const slope = rng.pick([2, 3, -2]);
  const shift = rng.int(-3, 3);
  const lo = rng.int(-3, 2);
  const hi = lo + rng.int(1, 3);
  // f maps lo and hi to these; the preimage of (f(lo), f(hi)) is (lo, hi).
  const ends = [slope * lo + shift, slope * hi + shift].sort((a, b) => a - b);
  const f = `${slope}x${shift === 0 ? "" : ` ${shift < 0 ? "-" : "+"} ${Math.abs(shift)}`}`;
  return ask({
    prompt: `f(x) = ${f}. The preimage of (${ends[0]}, ${ends[1]}) is an open interval (a, b). Enter a, b.`,
    answer: [lo, hi],
    formatHint: HINT_INTS,
    given: [slope, shift, ...ends],
    tex: `f(x) = ${f}\nf^{-1}\\big((${ends[0]}, ${ends[1]})\\big) = (a, b)\n(a, b) = ?`,
  });
}

function preimageSquare(rng: Rng): Problem {
  const r = rng.int(1, 3);
  const s = r + rng.int(1, 3);
  const twoPieces = rng.next() < 0.5;
  const below = -rng.int(1, 4);
  return ask({
    prompt: twoPieces
      ? `f(x) = x^2. The preimage of (${r * r}, ${s * s}) is two open intervals. Enter all four endpoints in increasing order.`
      : `f(x) = x^2. The preimage of (${below}, ${s * s}) is an open interval (a, b). Enter a, b.`,
    answer: twoPieces ? [-s, -r, r, s] : [-s, s],
    formatHint: twoPieces ? SET_HINT : HINT_INTS,
    given: twoPieces ? [r * r, s * s] : [below, s * s],
    tex: twoPieces
      ? `f(x) = x^{2}\nf^{-1}\\big((${r * r}, ${s * s})\\big) = (a, b) \\cup (c, d)\n(a, b, c, d) = ?`
      : `f(x) = x^{2}\nf^{-1}\\big((${below}, ${s * s})\\big) = (a, b)\n(a, b) = ?`,
  });
}

function stepPreimage(rng: Rng): Problem {
  const lo = rng.pick([-1, -0.5, 0.5]);
  const hi = lo + rng.pick([1, 2]);
  // f = 0 on x < 0 and 1 on x >= 0; the preimage of (lo, hi) depends on which of 0 and 1 it holds.
  const hasZero = lo < 0 && hi > 0;
  const hasOne = lo < 1 && hi > 1;
  const preimageOpen = hasZero === hasOne || (hasZero && !hasOne);
  const show = (value: number) => (Number.isInteger(value) ? String(value) : `${value < 0 ? "-" : ""}\\tfrac{${Math.abs(value) * 2}}{2}`);
  return ask({
    prompt: `f(x) = 0 for x < 0 and f(x) = 1 for x at least 0. Is the preimage of (${lo}, ${hi}) an open set?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(preimageOpen ? "yes" : "no"),
    given: [lo, hi],
    tex: `f(x) = \\begin{cases} 0 & x < 0 \\\\ 1 & x \\ge 0 \\end{cases}\n\\text{Is } f^{-1}\\big((${show(lo)}, ${show(hi)})\\big) \\text{ open in } \\mathbb{R}\\text{?}\n${YES_NO}`,
  });
}

// ---------- connectedness and compactness ----------

function pieces(rng: Rng): Problem {
  const removed = rng.int(1, 4);
  const circle = rng.next() < 0.4;
  return ask({
    prompt: circle
      ? `Remove ${removed} distinct point${removed === 1 ? "" : "s"} from a circle. How many connected pieces remain?`
      : `Remove ${removed} distinct point${removed === 1 ? "" : "s"} from the real line. How many connected pieces remain?`,
    answer: circle ? removed : removed + 1,
    formatHint: HINT_INT,
    given: [removed],
    tex: circle
      ? `S^{1} \\text{ minus } ${removed} \\text{ distinct point${removed === 1 ? "" : "s"}}\n\\text{number of connected components} = ?`
      : `\\mathbb{R} \\text{ minus } ${removed} \\text{ distinct point${removed === 1 ? "" : "s"}}\n\\text{number of connected components} = ?`,
  });
}

function unionPieces(rng: Rng): Problem {
  const a = rng.int(-4, 0);
  const b = a + rng.int(1, 2);
  const touching = rng.next() < 0.5;
  const c = touching ? b : b + rng.int(1, 2);
  const d = c + rng.int(1, 2);
  const p = d + rng.int(1, 3);
  const count = (touching ? 1 : 2) + 1;
  return ask({
    prompt: `How many connected components does [${a}, ${b}] union [${c}, ${d}] union {${p}} have?`,
    answer: count,
    formatHint: HINT_INT,
    given: [a, b, c, d, p],
    tex: `U = [${a}, ${b}] \\cup [${c}, ${d}] \\cup \\{${p}\\}\n\\text{number of connected components of } U = ?`,
  });
}

function intermediateValue(rng: Rng): Problem {
  const a = rng.int(-2, 1);
  const b = a + rng.int(2, 4);
  const fa = rng.int(-5, 0);
  const fb = rng.int(1, 6);
  const inside = rng.next() < 0.5;
  const target = inside ? rng.int(fa, fb) : rng.pick([fa - rng.int(1, 3), fb + rng.int(1, 3)]);
  return ask({
    prompt: `f is continuous on [${a}, ${b}], f(${a}) = ${fa}, and f(${b}) = ${fb}. Must f take the value ${target} somewhere on [${a}, ${b}]?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(inside ? "yes" : "no"),
    given: [a, b, fa, fb, target],
    tex: `f \\text{ continuous on } [${a}, ${b}],\\quad f(${a}) = ${fa},\\quad f(${b}) = ${fb}\n\\text{Must } f(c) = ${target} \\text{ for some } c \\in [${a}, ${b}]\\text{?}\n${YES_NO}`,
  });
}

function compactChoice(rng: Rng): Problem {
  const a = rng.int(-3, 1);
  const b = a + rng.int(1, 4);
  const c = b + rng.int(1, 3);
  const item = rng.pick([
    { set: `[${a}, ${b}]`, yes: true },
    { set: `(${a}, ${b}]`, yes: false },
    { set: `[${a}, \\infty)`, yes: false },
    { set: `[${a}, ${b}] \\cup \\{${c}\\}`, yes: true },
    { set: `\\mathbb{Z}`, yes: false },
    { set: `\\{0\\} \\cup \\{1/n : n \\ge 1\\}`, yes: true },
    { set: `\\{1/n : n \\ge 1\\}`, yes: false },
  ]);
  return ask({
    prompt: `Is ${item.set.replace(/\\cup/g, "union").replace(/\\infty/g, "infinity").replace(/\\mathbb\{Z\}/, "Z").replace(/\\ge/g, ">=").replace(/\\[{}]/g, "")} a compact subset of R?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(item.yes ? "yes" : "no"),
    given: [a, b, c],
    tex: `K = ${item.set} \\subseteq \\mathbb{R}\n\\text{Is } K \\text{ compact? (closed and bounded)}\n${YES_NO}`,
  });
}

function extremeValue(rng: Rng): Problem {
  const h = rng.int(-2, 2);
  const k = rng.int(-3, 3);
  const a = h - rng.int(1, 3);
  const b = h + rng.int(1, 3);
  const askMax = rng.next() < 0.6;
  const f = (x: number) => (x - h) ** 2 + k;
  const value = askMax ? Math.max(f(a), f(b)) : k;
  const shift = h === 0 ? "x" : `x ${h < 0 ? "+" : "-"} ${Math.abs(h)}`;
  const tail = k === 0 ? "" : ` ${k < 0 ? "-" : "+"} ${Math.abs(k)}`;
  return ask({
    prompt: `f(x) = (${shift})^2${tail} on [${a}, ${b}]. What is the ${askMax ? "maximum" : "minimum"} value?`,
    answer: value,
    formatHint: HINT_INT,
    given: [h, k, a, b],
    tex: `f(x) = (${shift})^{2}${tail} \\text{ on } [${a}, ${b}]\n${askMax ? "\\max" : "\\min"}_{[${a}, ${b}]} f = ?`,
  });
}

function subcover(rng: Rng): Problem {
  const top = rng.int(1, 3);
  const reach = rng.pick([1, 2]);
  const half = rng.pick([
    { tex: "\\tfrac{1}{3}", text: "1/3" },
    { tex: "\\tfrac{1}{4}", text: "1/4" },
    { tex: "\\tfrac{1}{5}", text: "1/5" },
  ]);
  const item = rng.pick([
    { tex: `\\{(1/n, ${top + 1}) : n \\ge 1\\} \\text{ covers } (0, ${top}]`, text: `The sets (1/n, ${top + 1}) for n >= 1 cover (0, ${top}].`, yes: false },
    { tex: `\\{(-1/n, ${top} + 1/n) : n \\ge 1\\} \\text{ covers } [0, ${top}]`, text: `The sets (-1/n, ${top} + 1/n) for n >= 1 cover [0, ${top}].`, yes: true },
    { tex: `\\{(n - ${reach}, n + ${reach}) : n \\in \\mathbb{Z}\\} \\text{ covers } \\mathbb{R}`, text: `The sets (n - ${reach}, n + ${reach}) for integers n cover R.`, yes: false },
    { tex: `\\{(x - ${half.tex}, x + ${half.tex}) : x \\in [0, ${top}]\\} \\text{ covers } [0, ${top}]`, text: `The sets (x - ${half.text}, x + ${half.text}) for x in [0, ${top}] cover [0, ${top}].`, yes: true },
  ]);
  return ask({
    prompt: `${item.text} Does some finite subcollection still cover it?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(item.yes ? "yes" : "no"),
    given: [top],
    tex: `${item.tex}\n\\text{Is there a finite subcover?}\n${YES_NO}`,
  });
}

export function makePointSetTopology(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (band === "early") {
    return rng.pick([intervalKind, specialSet, largestEpsilon, topologyCheck, preimageLine, pieces, intermediateValue])(rng);
  }
  if (band === "mid") {
    return rng.pick([unionKind, boundary, closureOf, missingSet, preimageSquare, finiteMap, compactChoice, extremeValue, unionPieces])(rng);
  }
  return rng.pick([interiorEnds, interiorOf, isolated, stepPreimage, continuousCount, connectedFinite, subcover, closureOf, missingSet])(rng);
}
