import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_INT, buildProblem } from "./format";
import { bandFor, yesNo, type Band } from "./support";

const TIER = "general-topology" as const;

type Subset = readonly number[];

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

const DISCRETE: Subset[] = [[], [1], [2], [1, 2]];
const INDISCRETE: Subset[] = [[], [1, 2]];
const SIERPINSKI: Subset[] = [[], [1], [1, 2]];
const CO_SIERPINSKI: Subset[] = [[], [2], [1, 2]];
const PARTICULAR: Subset[] = [[], [1], [1, 2], [1, 3], [1, 2, 3]];

function same(left: Subset, right: Subset): boolean {
  if (left.length !== right.length) return false;
  const a = [...left].sort((p, q) => p - q);
  const b = [...right].sort((p, q) => p - q);
  return a.every((value, index) => value === b[index]);
}

function listed(opens: readonly Subset[], set: Subset): boolean {
  return opens.some((open) => same(open, set));
}

function holds(set: Subset, point: number): boolean {
  return set.includes(point);
}

function hits(left: Subset, right: Subset): boolean {
  return left.some((point) => right.includes(point));
}

function pairs(points: readonly number[]): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) out.push([points[i]!, points[j]!]);
  }
  return out;
}

function isHausdorff(points: readonly number[], opens: readonly Subset[]): boolean {
  return pairs(points).every(([left, right]) => opens.some((nearLeft) => (
    holds(nearLeft, left)
    && !holds(nearLeft, right)
    && opens.some((nearRight) => holds(nearRight, right) && !holds(nearRight, left) && !hits(nearLeft, nearRight))
  )));
}

function isT1(points: readonly number[], opens: readonly Subset[]): boolean {
  return pairs(points).every(([left, right]) => (
    opens.some((open) => holds(open, left) && !holds(open, right))
    && opens.some((open) => holds(open, right) && !holds(open, left))
  ));
}

function isT0(points: readonly number[], opens: readonly Subset[]): boolean {
  return pairs(points).every(([left, right]) => opens.some((open) => holds(open, left) !== holds(open, right)));
}

function comparison(left: readonly Subset[], right: readonly Subset[]): "finer" | "coarser" | "equal" | "neither" {
  const leftHasRight = right.every((set) => listed(left, set));
  const rightHasLeft = left.every((set) => listed(right, set));
  if (leftHasRight && rightHasLeft) return "equal";
  if (leftHasRight) return "finer";
  if (rightHasLeft) return "coarser";
  return "neither";
}

function showSet(set: Subset): string {
  return set.length === 0 ? "empty" : [...set].sort((a, b) => a - b).join(" ");
}

function showOpens(opens: readonly Subset[]): string {
  const parts = opens.map(showSet);
  if (parts.length <= 1) return parts[0] ?? "empty";
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;
}

function pointsOf(opens: readonly Subset[]): number[] {
  const found = new Set<number>();
  for (const set of opens) for (const point of set) found.add(point);
  return [...found].sort((a, b) => a - b);
}

function productCount(left: readonly Subset[], right: readonly Subset[]): number {
  const masks: number[] = [];
  for (const across of left) {
    for (const down of right) {
      let mask = 0;
      for (const i of across) for (const j of down) mask |= 1 << ((i - 1) * 2 + (j - 1));
      masks.push(mask);
    }
  }
  const open = new Set<number>([0]);
  const queue = [0];
  while (queue.length > 0) {
    const current = queue.pop() ?? 0;
    for (const mask of masks) {
      const next = current | mask;
      if (!open.has(next)) {
        open.add(next);
        queue.push(next);
      }
    }
  }
  return open.size;
}

function intersections(points: readonly number[], blocks: readonly Subset[]): Subset[] {
  const found: Subset[] = [points];
  const count = 1 << blocks.length;
  for (let mask = 1; mask < count; mask += 1) {
    let current = [...points];
    blocks.forEach((block, index) => {
      if ((mask & (1 << index)) === 0) return;
      current = current.filter((point) => block.includes(point));
    });
    if (!found.some((set) => same(set, current))) found.push(current);
  }
  return found;
}

function unions(blocks: readonly Subset[]): Subset[] {
  const found: Subset[] = [[]];
  const count = 1 << blocks.length;
  for (let mask = 1; mask < count; mask += 1) {
    const merged = new Set<number>();
    blocks.forEach((block, index) => {
      if ((mask & (1 << index)) === 0) return;
      for (const point of block) merged.add(point);
    });
    const set = [...merged].sort((a, b) => a - b);
    if (!found.some((item) => same(item, set))) found.push(set);
  }
  return found;
}

const ORDER: ChoiceSpec = {
  correct: "finer",
  options: [
    { token: "finer", label: "finer", letter: "f" },
    { token: "coarser", label: "coarser", letter: "c" },
    { token: "equal", label: "equal", letter: "e" },
    { token: "neither", label: "neither", letter: "n" },
  ],
};

function separation(
  label: "Hausdorff" | "T1" | "T0",
  opens: readonly Subset[],
  answer: "yes" | "no",
): Problem {
  const points = pointsOf(opens);
  const rule = label === "Hausdorff"
    ? "Disjoint open sets must separate every pair of points."
    : label === "T1"
      ? "Each point of a pair needs an open set that misses the other point."
      : "Some open set must contain one point of a pair and miss the other.";
  return ask({
    prompt: `${label}. Points are ${points.join(", ")}. Open sets are ${showOpens(opens)}. ${rule} Does this space satisfy ${label}?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(answer),
    given: points,
    tex: `\\text{${label} on }\\{${points.join(",")}\\}\n\\text{yes or no?}`,
  });
}

function compare(left: readonly Subset[], right: readonly Subset[]): Problem {
  const verdict = comparison(left, right);
  return ask({
    prompt: `Compare. Topology A has open sets ${showOpens(left)}. Topology B has open sets ${showOpens(right)}. A is finer when every open set of B is open in A and A is not the same list. Is A finer, coarser, equal, or neither?`,
    answer: [],
    formatHint: "Enter finer (f), coarser (c), equal (e), or neither (n).",
    choice: { ...ORDER, correct: verdict },
    given: [left.length, right.length],
    tex: `\\text{compare A and B}\n\\text{finer, coarser, equal, or neither?}`,
  });
}

function product(left: readonly Subset[], right: readonly Subset[]): Problem {
  return ask({
    prompt: `Product. The first space has points 1, 2 and open sets ${showOpens(left)}. The second space has points 1, 2 and open sets ${showOpens(right)}. A product open set is a union of rectangles made from one open set of each space. How many product open sets are there?`,
    answer: productCount(left, right),
    formatHint: HINT_INT,
    given: [left.length, right.length],
    tex: `\\text{product of two spaces on }\\{1,2\\}\n\\text{number of open sets} = ?`,
  });
}

function basisCount(blocks: readonly Subset[]): Problem {
  return ask({
    prompt: `Basis. Points are 1, 2. The blocks are ${showOpens(blocks)}. How many different unions of blocks are there, counting the empty union?`,
    answer: unions(blocks).length,
    formatHint: HINT_INT,
    given: blocks.map((block) => block.length),
    tex: `\\text{unions of the blocks}\n\\text{count} = ?`,
  });
}

function subbasisCount(blocks: readonly Subset[]): Problem {
  const points = [1, 2];
  const generated = unions(intersections(points, blocks));
  return ask({
    prompt: `Subbasis. Points are 1, 2. The sets are ${showOpens(blocks)}. Finite intersections include the whole space as the empty intersection. How many open sets do all unions of those intersections give, counting the empty union?`,
    answer: generated.length,
    formatHint: HINT_INT,
    given: blocks.map((block) => block.reduce((sum, point) => sum + point, 0)),
    tex: `\\text{topology generated by the subbasis}\n\\text{count} = ?`,
  });
}

function arrow(map: readonly number[]): string {
  return map.map((image, index) => `${index + 1} to ${image}`).join(" and ");
}

function preimage(map: readonly number[], target: Subset): number[] {
  const found: number[] = [];
  map.forEach((image, index) => {
    if (target.includes(image)) found.push(index + 1);
  });
  return found;
}

function imageOf(map: readonly number[], source: Subset): number[] {
  const found = new Set<number>();
  for (const point of source) {
    const image = map[point - 1];
    if (image !== undefined) found.add(image);
  }
  return [...found].sort((a, b) => a - b);
}

function complement(points: readonly number[], set: Subset): number[] {
  return points.filter((point) => !set.includes(point));
}

function continuous(domain: readonly Subset[], codomain: readonly Subset[], map: readonly number[]): boolean {
  return codomain.every((open) => listed(domain, preimage(map, open)));
}

function openMap(domain: readonly Subset[], codomain: readonly Subset[], map: readonly number[]): boolean {
  return domain.every((open) => listed(codomain, imageOf(map, open)));
}

function closedMap(domain: readonly Subset[], codomain: readonly Subset[], map: readonly number[]): boolean {
  const domainPoints = pointsOf(domain);
  const codomainPoints = pointsOf(codomain);
  const domainClosed = domain.map((open) => complement(domainPoints, open));
  const codomainClosed = codomain.map((open) => complement(codomainPoints, open));
  return domainClosed.every((closed) => listed(codomainClosed, imageOf(map, closed)));
}

function mapQuestion(
  label: "Continuous" | "Open map" | "Closed map",
  domain: readonly Subset[],
  codomain: readonly Subset[],
  map: readonly number[],
  answer: "yes" | "no",
): Problem {
  const rule = label === "Continuous"
    ? "A map is continuous when the preimage of every codomain open set is open in the domain."
    : label === "Open map"
      ? "A map is open when the image of every domain open set is open in the codomain."
      : "A map is closed when the image of every domain closed set is closed in the codomain. Closed sets are the complements of the open sets.";
  return ask({
    prompt: `${label}. Domain open sets are ${showOpens(domain)}. Codomain open sets are ${showOpens(codomain)}. The map sends ${arrow(map)}. ${rule} Is the map ${label === "Continuous" ? "continuous" : label === "Open map" ? "open" : "closed"}?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(answer),
    given: map,
    tex: `\\text{${label}}\n\\text{yes or no?}`,
  });
}

export function makeGeneralTopology(rng: Rng, solved = 0): Problem {
  const band: Band = bandFor(solved);
  if (band === "early") {
    return rng.pick([
      () => separation("Hausdorff", DISCRETE, isHausdorff([1, 2], DISCRETE) ? "yes" : "no"),
      () => separation("Hausdorff", INDISCRETE, isHausdorff([1, 2], INDISCRETE) ? "yes" : "no"),
      () => compare(DISCRETE, INDISCRETE),
      () => compare(INDISCRETE, DISCRETE),
      () => product(INDISCRETE, INDISCRETE),
      () => basisCount([[1], [2]]),
      () => mapQuestion("Continuous", DISCRETE, DISCRETE, [1, 2], continuous(DISCRETE, DISCRETE, [1, 2]) ? "yes" : "no"),
    ])();
  }
  if (band === "mid") {
    return rng.pick([
      () => separation("T1", DISCRETE, isT1([1, 2], DISCRETE) ? "yes" : "no"),
      () => separation("T1", SIERPINSKI, isT1([1, 2], SIERPINSKI) ? "yes" : "no"),
      () => compare(SIERPINSKI, INDISCRETE),
      () => compare(INDISCRETE, SIERPINSKI),
      () => product(SIERPINSKI, INDISCRETE),
      () => basisCount([[1, 2]]),
      () => mapQuestion("Open map", DISCRETE, INDISCRETE, [1, 1], openMap(DISCRETE, INDISCRETE, [1, 1]) ? "yes" : "no"),
      () => mapQuestion("Open map", DISCRETE, DISCRETE, [1, 2], openMap(DISCRETE, DISCRETE, [1, 2]) ? "yes" : "no"),
    ])();
  }
  return rng.pick([
    () => separation("T0", SIERPINSKI, isT0([1, 2], SIERPINSKI) ? "yes" : "no"),
    () => separation("T0", INDISCRETE, isT0([1, 2], INDISCRETE) ? "yes" : "no"),
    () => separation("Hausdorff", PARTICULAR, isHausdorff([1, 2, 3], PARTICULAR) ? "yes" : "no"),
    () => compare(SIERPINSKI, CO_SIERPINSKI),
    () => compare(DISCRETE, DISCRETE),
    () => product(DISCRETE, DISCRETE),
    () => subbasisCount([[1], [1, 2]]),
    () => subbasisCount([[1], [2]]),
    () => mapQuestion("Closed map", DISCRETE, DISCRETE, [1, 2], closedMap(DISCRETE, DISCRETE, [1, 2]) ? "yes" : "no"),
    () => mapQuestion("Continuous", SIERPINSKI, SIERPINSKI, [2, 1], continuous(SIERPINSKI, SIERPINSKI, [2, 1]) ? "yes" : "no"),
  ])();
}
