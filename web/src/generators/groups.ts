import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_INT, buildProblem } from "./format";
import { makeRingsAndFields } from "./rings";
import { bandFor, yesNo } from "./support";

const TIER = "abstract-algebra-groups" as const;
const SET_HINT = "Enter integers separated by a comma, in increasing order.";
const PERM_HINT = "Enter σ(1), σ(2), … separated by commas.";
const YES_NO = "\\text{(y) yes} \\qquad \\text{(n) no}";
const SUBGROUP_OPTIONS = "\\text{(s) subgroup} \\quad \\text{(c) fails closure} \\quad \\text{(i) fails inverses}";
const AXIOM_OPTIONS = "\\text{(g) group} \\quad \\text{(c) not closed}\n\\text{(e) no identity} \\quad \\text{(v) no inverses}";
const PARITY_OPTIONS = "\\text{(e) even} \\qquad \\text{(o) odd}";

const SUBGROUP: ChoiceSpec = {
  correct: "subgroup",
  options: [
    { token: "subgroup", label: "subgroup", letter: "s" },
    { token: "closure", label: "fails closure", letter: "c" },
    { token: "inverses", label: "fails inverses", letter: "i" },
  ],
};

const AXIOM: ChoiceSpec = {
  correct: "inverse",
  options: [
    { token: "group", label: "group", letter: "g" },
    { token: "closure", label: "not closed", letter: "c" },
    { token: "identity", label: "no identity", letter: "e" },
    { token: "inverse", label: "no inverse", letter: "v" },
  ],
};

const PARITY: ChoiceSpec = {
  correct: "odd",
  options: [
    { token: "even", label: "even", letter: "e" },
    { token: "odd", label: "odd", letter: "o" },
  ],
};

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  // No visual: tex states the whole question.
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

// ---------- notation ----------

const SUBSCRIPT = "₀₁₂₃₄₅₆₇₈₉";

/** ℤ₁₀ for prompts, so the plain sentence reads as math too. */
function zText(modulus: number): string {
  return `ℤ${String(modulus).replace(/\d/g, (digit) => SUBSCRIPT[Number(digit)] ?? digit)}`;
}

function zTex(modulus: number): string {
  return `\\mathbb{Z}_{${modulus}}`;
}

function sText(size: number): string {
  return `S${String(size).replace(/\d/g, (digit) => SUBSCRIPT[Number(digit)] ?? digit)}`;
}

function setTex(values: readonly number[]): string {
  return `\\{${values.join(", ")}\\}`;
}

function setText(values: readonly number[]): string {
  return `{${values.join(", ")}}`;
}

function byValue(left: number, right: number): number {
  return left - right;
}

// ---------- number theory ----------

function gcd(left: number, right: number): number {
  let a = Math.abs(left);
  let b = Math.abs(right);
  while (b !== 0) {
    const next = a % b;
    a = b;
    b = next;
  }
  return a;
}

function lcm(left: number, right: number): number {
  return (left / gcd(left, right)) * right;
}

function units(modulus: number): number[] {
  const values: number[] = [];
  for (let value = 1; value < modulus; value += 1) {
    if (gcd(value, modulus) === 1) values.push(value);
  }
  return values;
}

function mulOrder(element: number, modulus: number): number {
  let power = element % modulus;
  let steps = 1;
  while (power !== 1 && steps <= modulus) {
    power = (power * element) % modulus;
    steps += 1;
  }
  return steps;
}

function generated(element: number, modulus: number): number[] {
  const seen = new Set<number>();
  let value = 0;
  while (!seen.has(value)) {
    seen.add(value);
    value = (value + element) % modulus;
  }
  return [...seen].sort(byValue);
}

function powers(element: number, modulus: number): number[] {
  const seen = new Set<number>();
  let value = element % modulus;
  while (!seen.has(value)) {
    seen.add(value);
    value = (value * element) % modulus;
  }
  return [...seen].sort(byValue);
}

function properDivisors(value: number): number[] {
  const out: number[] = [];
  for (let divisor = 2; divisor < value; divisor += 1) if (value % divisor === 0) out.push(divisor);
  return out;
}

function isCyclicUnits(modulus: number): boolean {
  const group = units(modulus);
  return group.some((value) => mulOrder(value, modulus) === group.length);
}

// ---------- permutations (one-line arrays, 1-based) ----------

function shuffled(rng: Rng, size: number): number[] {
  const values = Array.from({ length: size }, (_, index) => index + 1);
  for (let index = size - 1; index > 0; index -= 1) {
    const swap = rng.int(0, index);
    [values[index], values[swap]] = [values[swap] ?? 0, values[index] ?? 0];
  }
  return values;
}

function randomPerm(rng: Rng, size: number): number[] {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const perm = shuffled(rng, size);
    if (perm.some((value, index) => value !== index + 1)) return perm;
  }
  return [2, 1, ...Array.from({ length: size - 2 }, (_, index) => index + 3)];
}

function cycle(size: number, points: readonly number[]): number[] {
  const image = Array.from({ length: size }, (_, index) => index + 1);
  for (let index = 0; index < points.length; index += 1) {
    const from = points[index] ?? 1;
    image[from - 1] = points[(index + 1) % points.length] ?? from;
  }
  return image;
}

function randomCycle(rng: Rng, size: number, length: number): number[] {
  return shuffled(rng, size).slice(0, length);
}

/** left ∘ right: apply right first. */
function after(left: readonly number[], right: readonly number[]): number[] {
  return right.map((value) => left[value - 1] ?? value);
}

function invert(perm: readonly number[]): number[] {
  const image = Array.from({ length: perm.length }, () => 0);
  perm.forEach((value, index) => {
    image[value - 1] = index + 1;
  });
  return image;
}

function cyclesOf(perm: readonly number[]): number[][] {
  const seen = new Set<number>();
  const out: number[][] = [];
  for (let start = 1; start <= perm.length; start += 1) {
    if (seen.has(start)) continue;
    const loop: number[] = [];
    let point = start;
    while (!seen.has(point)) {
      seen.add(point);
      loop.push(point);
      point = perm[point - 1] ?? point;
    }
    if (loop.length > 1) out.push(loop);
  }
  return out;
}

function cycleTex(points: readonly number[]): string {
  return `(${points.join("\\ ")})`;
}

function cycleText(points: readonly number[]): string {
  return `(${points.join(" ")})`;
}

function permOrder(perm: readonly number[]): number {
  return cyclesOf(perm).reduce((total, loop) => lcm(total, loop.length), 1);
}

function allPerms(size: number): number[][] {
  if (size === 1) return [[1]];
  const out: number[][] = [];
  for (const smaller of allPerms(size - 1)) {
    for (let slot = 0; slot < size; slot += 1) out.push([...smaller.slice(0, slot), size, ...smaller.slice(slot)]);
  }
  return out;
}

function listImages(name: string, size: number): string {
  return `(${Array.from({ length: size }, (_, index) => `${name}(${index + 1})`).join(", ")})`;
}

// ---------- arithmetic in Z_n and U(n) ----------

function sumMod(rng: Rng): Problem {
  const modulus = rng.int(5, 12);
  const left = rng.int(1, modulus - 1);
  const right = rng.int(1, modulus - 1);
  return ask({
    prompt: `In ${zText(modulus)} (addition mod ${modulus}), what is ${left} + ${right}?`,
    answer: (left + right) % modulus,
    formatHint: HINT_INT,
    given: [modulus, left, right],
    tex: `\\text{In } ${zTex(modulus)} \\text{ (addition mod } ${modulus}\\text{)}\n${left} + ${right} = ?`,
  });
}

function productUnit(rng: Rng): Problem {
  const modulus = rng.pick([5, 7, 8, 9, 10, 11, 12]);
  const group = units(modulus).filter((value) => value !== 1);
  const left = rng.pick(group);
  const right = rng.pick(group);
  return ask({
    prompt: `In U(${modulus}) (multiplication mod ${modulus}), what is ${left} · ${right}?`,
    answer: (left * right) % modulus,
    formatHint: HINT_INT,
    given: [modulus, left, right],
    tex: `\\text{In } U(${modulus}) \\text{ (multiplication mod } ${modulus}\\text{)}\n${left} \\cdot ${right} = ?`,
  });
}

function cayleyEntry(rng: Rng): Problem {
  const modulus = rng.int(4, 8);
  const row = rng.int(0, modulus - 1);
  const column = rng.int(0, modulus - 1);
  return ask({
    prompt: `In the Cayley table of ${zText(modulus)}, rows and columns are labeled 0 to ${modulus - 1}. What is the entry in row ${row}, column ${column}?`,
    answer: (row + column) % modulus,
    formatHint: HINT_INT,
    given: [modulus, row, column],
    tex: `\\text{Cayley table of } ${zTex(modulus)} \\text{, rows and columns labeled } 0, \\dots, ${modulus - 1}\n\\text{entry in row } ${row} \\text{, column } ${column} = ?`,
  });
}

function inverseAdditive(rng: Rng): Problem {
  const modulus = rng.int(6, 16);
  const element = rng.int(1, modulus - 1);
  return ask({
    prompt: `In ${zText(modulus)}, what is the inverse of ${element}?`,
    answer: (modulus - element) % modulus,
    formatHint: HINT_INT,
    given: [modulus, element],
    tex: `\\text{In } ${zTex(modulus)} \\text{ (addition mod } ${modulus}\\text{)}\n\\text{inverse of } ${element} = ?`,
  });
}

function orderAdditive(rng: Rng): Problem {
  const modulus = rng.pick([8, 9, 10, 12, 15, 18, 20]);
  const element = rng.int(1, modulus - 1);
  return ask({
    prompt: `In ${zText(modulus)}, what is the order of ${element}?`,
    answer: modulus / gcd(element, modulus),
    formatHint: HINT_INT,
    given: [modulus, element],
    tex: `G = ${zTex(modulus)},\\ \\text{operation } +\n\\operatorname{ord}(${element}) = ?`,
  });
}

function applyCyclePoint(rng: Rng): Problem {
  const size = rng.pick([5, 6]);
  const points = randomCycle(rng, size, rng.int(3, 5));
  const image = cycle(size, points);
  const backward = rng.next() < 0.35;
  const point = rng.int(1, size);
  const value = backward ? (invert(image)[point - 1] ?? point) : (image[point - 1] ?? point);
  return ask({
    prompt: `In ${sText(size)}, σ = ${cycleText(points)}. What is σ${backward ? "⁻¹" : ""}(${point})?`,
    answer: value,
    formatHint: HINT_INT,
    given: [size, ...points, point],
    tex: `\\sigma = ${cycleTex(points)} \\in S_{${size}}\n\\sigma${backward ? "^{-1}" : ""}(${point}) = ?`,
  });
}

function closureCheck(rng: Rng): Problem {
  const modulus = rng.pick([6, 8, 9, 10, 12]);
  const subgroup = generated(rng.pick(properDivisors(modulus)), modulus);
  const outside = Array.from({ length: modulus }, (_, index) => index).filter((value) => !subgroup.includes(value));
  const set = rng.next() < 0.5 ? subgroup : [...subgroup, rng.pick(outside)].sort(byValue);
  const closed = set.every((a) => set.every((b) => set.includes((a + b) % modulus)));
  return ask({
    prompt: `Is ${setText(set)} closed under addition mod ${modulus}?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(closed ? "yes" : "no"),
    given: [modulus, ...set],
    tex: `S = ${setTex(set)} \\subseteq ${zTex(modulus)}\n\\text{Is } S \\text{ closed under addition mod } ${modulus}\\text{?}\n${YES_NO}`,
  });
}

function inverseUnit(rng: Rng): Problem {
  const modulus = rng.pick([7, 9, 10, 11, 13, 14, 15]);
  const element = rng.pick(units(modulus).filter((value) => value !== 1));
  const inverse = units(modulus).find((value) => (value * element) % modulus === 1) ?? 1;
  return ask({
    prompt: `In U(${modulus}), what is the inverse of ${element}?`,
    answer: inverse,
    formatHint: HINT_INT,
    given: [modulus, element],
    tex: `\\text{In } U(${modulus}) \\text{ (multiplication mod } ${modulus}\\text{)}\n${element}^{-1} = ?`,
  });
}

function orderUnit(rng: Rng): Problem {
  const modulus = rng.pick([7, 9, 11, 13, 14, 15]);
  const element = rng.pick(units(modulus).filter((value) => value !== 1));
  return ask({
    prompt: `In U(${modulus}), what is the order of ${element}?`,
    answer: mulOrder(element, modulus),
    formatHint: HINT_INT,
    given: [modulus, element],
    tex: `G = U(${modulus}),\\ \\text{operation multiplication mod ${modulus}}\n\\operatorname{ord}(${element}) = ?`,
  });
}

function generatorCount(rng: Rng): Problem {
  const modulus = rng.int(5, 24);
  return ask({
    prompt: `How many generators does ${zText(modulus)} have?`,
    answer: units(modulus).length,
    formatHint: HINT_INT,
    given: [modulus],
    tex: `G = ${zTex(modulus)},\\ \\text{operation } +\n\\#\\{\\text{generators of } G\\} = ?`,
  });
}

function cyclicSubgroup(rng: Rng): Problem {
  const modulus = rng.pick([12, 15, 16, 18, 20]);
  const element = rng.pick(Array.from({ length: modulus - 2 }, (_, index) => index + 2).filter((value) => gcd(value, modulus) > 1));
  return ask({
    prompt: `In ${zText(modulus)}, list the subgroup generated by ${element}, in increasing order.`,
    answer: generated(element, modulus),
    formatHint: SET_HINT,
    given: [modulus, element],
    tex: `G = ${zTex(modulus)},\\ \\text{operation } +\n\\text{(list in increasing order)}\n\\langle ${element} \\rangle = ?`,
  });
}

function orderCount(rng: Rng): Problem {
  const modulus = rng.pick([12, 16, 18, 20, 24]);
  const target = rng.pick([...properDivisors(modulus), modulus]);
  let count = 0;
  for (let element = 0; element < modulus; element += 1) {
    if (modulus / gcd(element, modulus) === target) count += 1;
  }
  return ask({
    prompt: `How many elements of ${zText(modulus)} have order ${target}?`,
    answer: count,
    formatHint: HINT_INT,
    given: [modulus, target],
    tex: `G = ${zTex(modulus)},\\ \\text{operation } +\n\\#\\{g \\in G : \\operatorname{ord}(g) = ${target}\\} = ?`,
  });
}

// ---------- permutations ----------

function composeCycles(rng: Rng): Problem {
  const size = rng.pick([3, 4, 5]);
  const left = randomCycle(rng, size, rng.int(2, Math.min(size, 4)));
  const right = randomCycle(rng, size, rng.int(2, Math.min(size, 4)));
  const image = after(cycle(size, left), cycle(size, right));
  return ask({
    prompt: `In ${sText(size)}, σ = ${cycleText(left)}${cycleText(right)}, applying the right cycle first. Enter σ(1) through σ(${size}).`,
    answer: image,
    formatHint: PERM_HINT,
    given: [size, ...left, ...right],
    tex: `\\sigma = ${cycleTex(left)}${cycleTex(right)} \\in S_{${size}} \\quad \\text{(apply the right cycle first)}\n${listImages("\\sigma", size)} = ?`,
  });
}

function invertPerm(rng: Rng): Problem {
  const size = rng.pick([4, 5]);
  const perm = randomPerm(rng, size);
  const top = Array.from({ length: size }, (_, index) => index + 1);
  return ask({
    prompt: `σ sends ${top.join(", ")} to ${perm.join(", ")}. Enter σ⁻¹(1) through σ⁻¹(${size}).`,
    answer: invert(perm),
    formatHint: "Enter σ⁻¹(1), σ⁻¹(2), … separated by commas.",
    given: perm,
    tex: `\\sigma = \\begin{pmatrix} ${top.join(" & ")} \\\\ ${perm.join(" & ")} \\end{pmatrix}\n${listImages("\\sigma^{-1}", size)} = ?`,
  });
}

function randomCycled(rng: Rng): { size: number; loops: number[][] } {
  const size = rng.pick([5, 6, 7]);
  const loops = cyclesOf(randomPerm(rng, size));
  return { size, loops };
}

function cycleOrder(rng: Rng): Problem {
  const { size, loops } = randomCycled(rng);
  const perm = loops.reduce((total, loop) => after(total, cycle(size, loop)), Array.from({ length: size }, (_, index) => index + 1));
  return ask({
    prompt: `In ${sText(size)}, what is the order of ${loops.map(cycleText).join("")}?`,
    answer: permOrder(perm),
    formatHint: HINT_INT,
    given: [size, ...loops.flat()],
    tex: `\\sigma = ${loops.map(cycleTex).join("")} \\in S_{${size}}\n\\operatorname{ord}(\\sigma) = ?`,
  });
}

function parity(rng: Rng): Problem {
  const { size, loops } = randomCycled(rng);
  const swaps = loops.reduce((total, loop) => total + loop.length - 1, 0);
  return ask({
    prompt: `In ${sText(size)}, is ${loops.map(cycleText).join("")} even or odd?`,
    answer: [],
    formatHint: "Enter even (e) or odd (o).",
    choice: { ...PARITY, correct: swaps % 2 === 0 ? "even" : "odd" },
    given: [size, ...loops.flat()],
    tex: `\\sigma = ${loops.map(cycleTex).join("")} \\in S_{${size}}\n\\text{Is } \\sigma \\text{ even or odd?}\n${PARITY_OPTIONS}`,
  });
}

function countCycleType(rng: Rng): Problem {
  const size = rng.pick([4, 5]);
  const orders = allPerms(size).map(permOrder);
  const target = rng.pick([...new Set(orders)].filter((value) => value > 1).sort(byValue));
  return ask({
    prompt: `How many elements of ${sText(size)} have order ${target}?`,
    answer: orders.filter((value) => value === target).length,
    formatHint: HINT_INT,
    given: [size, target],
    tex: `G = S_{${size}}\n\\#\\{\\sigma \\in G : \\operatorname{ord}(\\sigma) = ${target}\\} = ?`,
  });
}

function groupSize(rng: Rng): Problem {
  const size = rng.int(3, 6);
  let factorial = 1;
  for (let value = 2; value <= size; value += 1) factorial *= value;
  const item = rng.pick([
    { tex: `|S_{${size}}|`, text: `|${sText(size)}|`, answer: factorial },
    { tex: `|A_{${size}}|`, text: `the order of the alternating group A${String(size).replace(/\d/g, (d) => SUBSCRIPT[Number(d)] ?? d)}`, answer: factorial / 2 },
    { tex: `[S_{${size}} : A_{${size}}]`, text: `the number of cosets of A${String(size).replace(/\d/g, (d) => SUBSCRIPT[Number(d)] ?? d)} in ${sText(size)}`, answer: 2 },
  ]);
  return ask({
    prompt: `What is ${item.text}?`,
    answer: item.answer,
    formatHint: HINT_INT,
    given: [size],
    tex: `S_{${size}} \\text{ symmetric group},\\quad A_{${size}} \\text{ alternating group}\n${item.tex} = ?`,
  });
}

// ---------- subgroups and Lagrange ----------

function subgroupCheck(rng: Rng): Problem {
  const modulus = rng.pick([8, 10, 12, 15, 18]);
  const subgroup = generated(rng.pick(properDivisors(modulus)), modulus);
  let set = subgroup;
  if (rng.next() < 0.5) {
    const outside = Array.from({ length: modulus }, (_, index) => index).filter((value) => !subgroup.includes(value));
    const extra = rng.pick(outside);
    // Add an element and its inverse, so the honest failure is closure.
    set = [...new Set([...subgroup, extra, (modulus - extra) % modulus])].sort(byValue);
  }
  const closed = set.every((a) => set.every((b) => set.includes((a + b) % modulus)));
  return ask({
    prompt: `In ${zText(modulus)}, does ${setText(set)} pass the subgroup test?`,
    answer: [],
    formatHint: "Enter subgroup (s), closure (c), or inverses (i).",
    choice: { ...SUBGROUP, correct: closed ? "subgroup" : "closure" },
    given: [modulus, ...set],
    tex: `H = ${setTex(set)} \\subseteq ${zTex(modulus)}\n\\text{Is } H \\text{ a subgroup? If not, what fails?}\n${SUBGROUP_OPTIONS}`,
  });
}

function integerSubset(rng: Rng): Problem {
  const step = rng.int(2, 6);
  const item = rng.pick([
    { tex: `H = ${step}\\mathbb{Z} = \\{\\dots, -${step}, 0, ${step}, ${2 * step}, \\dots\\}`, text: `the multiples of ${step}`, correct: "subgroup" as const },
    { tex: `H = \\{0, ${step}, ${2 * step}, ${3 * step}, \\dots\\}`, text: `the nonnegative multiples of ${step}`, correct: "inverses" as const },
    { tex: `H = ${step}\\mathbb{Z} + 1 = \\{\\dots, ${1 - step}, 1, ${1 + step}, \\dots\\}`, text: `the integers that are 1 mod ${step}`, correct: "closure" as const },
  ]);
  return ask({
    prompt: `In the integers under addition, do ${item.text} pass the subgroup test?`,
    answer: [],
    formatHint: "Enter subgroup (s), closure (c), or inverses (i).",
    choice: { ...SUBGROUP, correct: item.correct },
    given: [step],
    tex: `${item.tex} \\subseteq (\\mathbb{Z}, +)\n\\text{Is } H \\text{ a subgroup? If not, what fails?}\n${SUBGROUP_OPTIONS}`,
  });
}

function divisorCount(rng: Rng): Problem {
  const order = rng.int(6, 36);
  let count = 0;
  for (let divisor = 1; divisor <= order; divisor += 1) if (order % divisor === 0) count += 1;
  return ask({
    prompt: `G is cyclic of order ${order}. How many subgroups does G have? (One for each positive divisor of ${order}.)`,
    answer: count,
    formatHint: HINT_INT,
    given: [order],
    tex: `G \\text{ cyclic},\\quad |G| = ${order}\n\\#\\{\\text{subgroups of } G\\} = ?`,
  });
}

function elementOrderPossible(rng: Rng): Problem {
  const order = rng.pick([8, 9, 10, 12, 14, 15, 16, 18, 20, 21]);
  const yes = rng.next() < 0.5;
  const fits = properDivisors(order);
  const misses = Array.from({ length: order - 2 }, (_, index) => index + 2).filter((value) => order % value !== 0);
  const element = yes ? rng.pick(fits) : rng.pick(misses);
  return ask({
    prompt: `Can a group of order ${order} have an element of order ${element}?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(order % element === 0 ? "yes" : "no"),
    given: [order, element],
    tex: `|G| = ${order}\n\\text{Can } G \\text{ have an element of order } ${element}\\text{?}\n${YES_NO}`,
  });
}

function possibleOrders(rng: Rng): Problem {
  const order = rng.pick([8, 10, 12, 14, 15, 16, 18, 20, 21, 24]);
  return ask({
    prompt: `G has order ${order}. Which orders does Lagrange's theorem allow for a non-identity element? List them in increasing order.`,
    answer: [...properDivisors(order), order],
    formatHint: SET_HINT,
    given: [order],
    tex: `|G| = ${order},\\quad g \\ne e \\quad \\text{(list in increasing order)}\n\\text{possible values of } \\operatorname{ord}(g) = ?`,
  });
}

function indexGenerated(rng: Rng): Problem {
  const modulus = rng.pick([12, 15, 18, 20, 24]);
  const element = rng.int(1, modulus - 1);
  return ask({
    prompt: `In ${zText(modulus)}, H is the subgroup generated by ${element}. What is the index of H?`,
    answer: gcd(element, modulus),
    formatHint: HINT_INT,
    given: [modulus, element],
    tex: `G = ${zTex(modulus)},\\ \\text{operation } +,\\quad H = \\langle ${element} \\rangle\n[G : H] = ?`,
  });
}

function cosetSetup(rng: Rng): { modulus: number; members: number[] } {
  const modulus = rng.pick([12, 15, 18, 20]);
  const members = generated(rng.pick(properDivisors(modulus)), modulus);
  return { modulus, members };
}

function cosetList(rng: Rng): Problem {
  const { modulus, members } = cosetSetup(rng);
  const shift = rng.int(1, modulus - 1);
  const listed = members.map((value) => (shift + value) % modulus).sort(byValue);
  return ask({
    prompt: `In ${zText(modulus)}, H = ${setText(members)}. List the coset ${shift} + H, in increasing order.`,
    answer: listed,
    formatHint: SET_HINT,
    given: [modulus, shift, ...members],
    tex: `H = ${setTex(members)} \\le ${zTex(modulus)} \\quad \\text{(list in increasing order)}\n${shift} + H = ?`,
  });
}

function cosetCount(rng: Rng): Problem {
  const { modulus, members } = cosetSetup(rng);
  return ask({
    prompt: `In ${zText(modulus)}, H = ${setText(members)}. How many distinct cosets does H have?`,
    answer: modulus / members.length,
    formatHint: HINT_INT,
    given: [modulus, ...members],
    tex: `H = ${setTex(members)} \\le ${zTex(modulus)}\n\\#\\{\\text{cosets of } H\\} = ?`,
  });
}

function sameCoset(rng: Rng): Problem {
  const { modulus, members } = cosetSetup(rng);
  const left = rng.int(0, modulus - 1);
  const share = rng.next() < 0.5;
  const outside = Array.from({ length: modulus }, (_, index) => index).filter((value) => !members.includes(value));
  const right = (left + (share ? rng.pick(members.filter((value) => value !== 0)) : rng.pick(outside))) % modulus;
  const shared = members.includes((right - left + modulus) % modulus);
  return ask({
    prompt: `In ${zText(modulus)}, H = ${setText(members)}. Are ${left} and ${right} in the same coset of H?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(shared ? "yes" : "no"),
    given: [modulus, left, right, ...members],
    tex: `H = ${setTex(members)} \\le ${zTex(modulus)}\n\\text{Is } ${left} + H = ${right} + H\\text{?}\n${YES_NO}`,
  });
}

function mulCoset(rng: Rng): Problem {
  const modulus = rng.pick([7, 11, 13]);
  const group = units(modulus);
  const small = group.filter((value) => value !== 1 && [2, 3].includes(mulOrder(value, modulus)));
  const members = powers(rng.pick(small), modulus);
  const shift = rng.pick(group.filter((value) => !members.includes(value)));
  const listed = members.map((value) => (shift * value) % modulus).sort(byValue);
  return ask({
    prompt: `In U(${modulus}), H = ${setText(members)}. List the coset ${shift}H, in increasing order.`,
    answer: listed,
    formatHint: SET_HINT,
    given: [modulus, shift, ...members],
    tex: `H = ${setTex(members)} \\le U(${modulus}) \\quad \\text{(list in increasing order)}\n${shift}H = ?`,
  });
}

function orderTwoCount(rng: Rng): Problem {
  const first = rng.int(2, 8);
  const second = rng.int(2, 8);
  // Solutions of 2x = 0 in each factor, minus the identity.
  const count = gcd(2, first) * gcd(2, second) - 1;
  return ask({
    prompt: `In ${zText(first)} × ${zText(second)}, how many elements have order 2?`,
    answer: count,
    formatHint: HINT_INT,
    given: [first, second],
    tex: `G = ${zTex(first)} \\times ${zTex(second)}\n\\#\\{g \\in G : \\operatorname{ord}(g) = 2\\} = ?`,
  });
}

// ---------- group axioms ----------

type Axiom = "group" | "closure" | "identity" | "inverse";

function analyze(set: readonly number[], op: (a: number, b: number) => number): Axiom {
  if (!set.every((a) => set.every((b) => set.includes(op(a, b))))) return "closure";
  const identity = set.find((e) => set.every((s) => op(e, s) === s && op(s, e) === s));
  if (identity === undefined) return "identity";
  if (!set.every((s) => set.some((t) => op(s, t) === identity))) return "inverse";
  return "group";
}

function axiomFail(rng: Rng): Problem {
  const kind = rng.pick(["group-add", "group-mul", "closure", "inverse"] as const);
  let modulus: number;
  let set: number[];
  let additive: boolean;
  if (kind === "group-add" || kind === "closure") {
    modulus = rng.pick([6, 8, 9, 10, 12]);
    set = generated(rng.pick(properDivisors(modulus)), modulus);
    additive = true;
    if (kind === "closure") {
      const outside = Array.from({ length: modulus }, (_, index) => index).filter((value) => !set.includes(value));
      set = [...set, rng.pick(outside)].sort(byValue);
    }
  } else if (kind === "group-mul") {
    modulus = rng.pick([7, 11, 13]);
    set = powers(rng.pick(units(modulus).filter((value) => value !== 1)), modulus);
    additive = false;
  } else {
    modulus = rng.pick([6, 8, 9, 10, 12, 15]);
    const nonUnit = rng.pick(Array.from({ length: modulus - 2 }, (_, index) => index + 2).filter((value) => gcd(value, modulus) > 1));
    set = [...new Set([1, ...powers(nonUnit, modulus)])].sort(byValue);
    additive = false;
  }
  const correct = analyze(set, additive ? (a, b) => (a + b) % modulus : (a, b) => (a * b) % modulus);
  const op = additive ? "addition" : "multiplication";
  return ask({
    prompt: `Is ${setText(set)} under ${op} mod ${modulus} a group? If not, which property fails?`,
    answer: [],
    formatHint: "Enter group (g), closure (c), identity (e), or inverse (v).",
    choice: { ...AXIOM, correct },
    given: [modulus, ...set],
    tex: `S = ${setTex(set)} \\text{ under ${op} mod } ${modulus}\n\\text{Is } S \\text{ a group? If not, what fails?}\n${AXIOM_OPTIONS}`,
  });
}

function starOperation(shift: number): { tex: string; text: string } {
  const sign = shift < 0 ? "+" : "-";
  return { tex: `a * b = a + b ${sign} ${Math.abs(shift)}`, text: `a * b = a + b ${sign} ${Math.abs(shift)}` };
}

function starIdentity(rng: Rng): Problem {
  const shift = rng.pick([-5, -4, -3, -2, 2, 3, 4, 5, 6]);
  const op = starOperation(shift);
  return ask({
    prompt: `On the integers, ${op.text}. What is the identity element?`,
    answer: shift,
    formatHint: HINT_INT,
    given: [shift],
    tex: `(\\mathbb{Z}, *),\\quad ${op.tex}\n\\text{identity } e = ?`,
  });
}

function starInverse(rng: Rng): Problem {
  const shift = rng.pick([-5, -4, -3, -2, 2, 3, 4, 5, 6]);
  const element = rng.int(-4, 12);
  const op = starOperation(shift);
  return ask({
    prompt: `On the integers, ${op.text}. The identity is ${shift}. What is the inverse of ${element}?`,
    answer: 2 * shift - element,
    formatHint: HINT_INT,
    given: [shift, element],
    tex: `(\\mathbb{Z}, *),\\quad ${op.tex},\\quad e = ${shift}\n${element}^{-1} = ?`,
  });
}

function matrixOrder(rng: Rng): Problem {
  const rows = rng.pick([
    [[0, -1], [1, 0]],
    [[0, 1], [-1, 0]],
    [[-1, 0], [0, -1]],
    [[0, 1], [1, 0]],
    [[1, 0], [0, -1]],
    [[0, -1], [1, -1]],
    [[-1, -1], [1, 0]],
    [[1, -1], [1, 0]],
    [[0, 1], [-1, 1]],
    [[-1, 1], [-1, 0]],
  ]);
  const times = (a: number[][], b: number[][]) =>
    a.map((row) => [0, 1].map((col) => (row[0] ?? 0) * (b[0]?.[col] ?? 0) + (row[1] ?? 0) * (b[1]?.[col] ?? 0)));
  let power = rows;
  let order = 1;
  while (!(power[0]?.[0] === 1 && power[0]?.[1] === 0 && power[1]?.[0] === 0 && power[1]?.[1] === 1) && order < 12) {
    power = times(power, rows);
    order += 1;
  }
  const flatRows = rows.flat();
  return ask({
    prompt: `Under matrix multiplication, what is the order of the matrix with rows (${rows[0]?.join(", ")}) and (${rows[1]?.join(", ")})?`,
    answer: order,
    formatHint: HINT_INT,
    given: flatRows,
    tex: `M = \\begin{pmatrix} ${rows[0]?.join(" & ")} \\\\ ${rows[1]?.join(" & ")} \\end{pmatrix} \\in GL_2(\\mathbb{Z})\n\\operatorname{ord}(M) = ?`,
  });
}

// ---------- cyclic groups and isomorphism ----------

function cyclicUnit(rng: Rng): Problem {
  const modulus = rng.pick([5, 6, 7, 8, 9, 10, 12, 14, 15, 16, 18, 20]);
  return ask({
    prompt: `Is U(${modulus}) cyclic?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(isCyclicUnits(modulus) ? "yes" : "no"),
    given: [modulus],
    tex: `U(${modulus}) = \\{\\text{units mod } ${modulus}\\} \\text{ under multiplication}\n\\text{Is } U(${modulus}) \\text{ cyclic?}\n${YES_NO}`,
  });
}

function isoChoice(rng: Rng): Problem {
  if (rng.next() < 0.55) {
    const first = rng.int(2, 6);
    const second = rng.int(2, 6);
    return ask({
      prompt: `Is ${zText(first)} × ${zText(second)} isomorphic to ${zText(first * second)}?`,
      answer: [],
      formatHint: "Enter yes (y) or no (n).",
      choice: yesNo(gcd(first, second) === 1 ? "yes" : "no"),
      given: [first, second],
      tex: `\\text{Is } ${zTex(first)} \\times ${zTex(second)} \\cong ${zTex(first * second)}\\text{?}\n${YES_NO}`,
    });
  }
  const modulus = rng.pick([5, 8, 9, 10, 12, 14, 15, 18]);
  const size = units(modulus).length;
  return ask({
    prompt: `U(${modulus}) has ${size} elements. Is it isomorphic to ${zText(size)}?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(isCyclicUnits(modulus) ? "yes" : "no"),
    given: [modulus],
    tex: `|U(${modulus})| = ${size}\n\\text{Is } U(${modulus}) \\cong ${zTex(size)}\\text{?}\n${YES_NO}`,
  });
}

function evaluateIso(rng: Rng): Problem {
  const prime = rng.pick([5, 7, 11, 13]);
  const roots = units(prime).filter((value) => mulOrder(value, prime) === prime - 1);
  const root = rng.pick(roots);
  const power = rng.int(2, prime - 2);
  let value = 1;
  for (let step = 0; step < power; step += 1) value = (value * root) % prime;
  return ask({
    prompt: `φ is an isomorphism from ${zText(prime - 1)} to U(${prime}) with φ(1) = ${root}. What is φ(${power})?`,
    answer: value,
    formatHint: HINT_INT,
    given: [prime, root, power],
    tex: `\\varphi : ${zTex(prime - 1)} \\to U(${prime}) \\text{ an isomorphism},\\quad \\varphi(1) = ${root}\n\\varphi(${power}) = ?`,
  });
}

export function makeGroups(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (rng.next() < 0.45) return makeRingsAndFields(rng, band);
  if (band === "early") {
    return rng.pick([sumMod, productUnit, cayleyEntry, inverseAdditive, orderAdditive, applyCyclePoint])(rng);
  }
  if (band === "mid") {
    return rng.pick([
      closureCheck,
      inverseUnit,
      orderUnit,
      generatorCount,
      cyclicSubgroup,
      orderCount,
      composeCycles,
      invertPerm,
      cycleOrder,
      subgroupCheck,
      divisorCount,
      elementOrderPossible,
      indexGenerated,
      cosetList,
      cosetCount,
      orderTwoCount,
    ])(rng);
  }
  return rng.pick([
    axiomFail,
    starIdentity,
    starInverse,
    matrixOrder,
    cyclicUnit,
    parity,
    countCycleType,
    integerSubset,
    possibleOrders,
    groupSize,
    sameCoset,
    mulCoset,
    isoChoice,
    evaluateIso,
  ])(rng);
}
