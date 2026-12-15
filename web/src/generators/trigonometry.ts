import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_FRAC, HINT_INT, HINT_PI, HINT_ROOT, buildProblem } from "./format";
import { bandFor, card } from "./support";

const SPECIAL: Record<string, { value: number; accept: string[] }> = {
  sin0: { value: 0, accept: ["0"] },
  sin30: { value: 1 / 2, accept: ["1/2"] },
  sin45: { value: Math.SQRT2 / 2, accept: ["sqrt(2)/2", "√2/2", "root 2/2"] },
  sin60: { value: Math.sqrt(3) / 2, accept: ["sqrt(3)/2", "√3/2", "root 3/2"] },
  sin90: { value: 1, accept: ["1"] },
  cos0: { value: 1, accept: ["1"] },
  cos30: { value: Math.sqrt(3) / 2, accept: ["sqrt(3)/2", "√3/2", "root 3/2"] },
  cos45: { value: Math.SQRT2 / 2, accept: ["sqrt(2)/2", "√2/2", "root 2/2"] },
  cos60: { value: 1 / 2, accept: ["1/2"] },
  cos90: { value: 0, accept: ["0"] },
  tan0: { value: 0, accept: ["0"] },
  tan30: { value: 1 / Math.sqrt(3), accept: ["1/sqrt(3)", "sqrt(3)/3", "√3/3", "1/root 3", "root 3/3"] },
  tan45: { value: 1, accept: ["1"] },
  tan60: { value: Math.sqrt(3), accept: ["sqrt(3)", "√3", "root 3"] },
};

const RATIOS: readonly (readonly [number, number, number])[] = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [7, 24, 25],
  [20, 21, 29],
];

const RADIANS: readonly (readonly [number, number, number])[] = [
  [1, 1, 180],
  [2, 1, 360],
  [1, 2, 90],
  [1, 3, 60],
  [1, 6, 30],
  [3, 2, 270],
  [2, 3, 120],
  [5, 6, 150],
  [1, 4, 45],
  [5, 4, 225],
  [5, 3, 300],
  [7, 6, 210],
  [11, 6, 330],
  [4, 3, 240],
];

const HALF: readonly {
  fn: "sin" | "cos" | "tan";
  degrees: number;
  value: number;
  forms: string[];
}[] = [
  {
    fn: "sin",
    degrees: 15,
    value: (Math.sqrt(6) - Math.sqrt(2)) / 4,
    forms: ["(sqrt(6)-sqrt(2))/4", "sqrt(6)/4-sqrt(2)/4"],
  },
  {
    fn: "cos",
    degrees: 15,
    value: (Math.sqrt(6) + Math.sqrt(2)) / 4,
    forms: ["(sqrt(6)+sqrt(2))/4", "sqrt(6)/4+sqrt(2)/4"],
  },
  {
    fn: "tan",
    degrees: 15,
    value: 2 - Math.sqrt(3),
    forms: ["2-sqrt(3)"],
  },
  {
    fn: "sin",
    degrees: 22.5,
    value: Math.sqrt(2 - Math.sqrt(2)) / 2,
    forms: ["sqrt(2-sqrt(2))/2", "sqrt((2-sqrt(2))/4)"],
  },
  {
    fn: "cos",
    degrees: 22.5,
    value: Math.sqrt(2 + Math.sqrt(2)) / 2,
    forms: ["sqrt(2+sqrt(2))/2", "sqrt((2+sqrt(2))/4)"],
  },
  {
    fn: "tan",
    degrees: 22.5,
    value: Math.sqrt(2) - 1,
    forms: ["sqrt(2)-1"],
  },
  {
    fn: "sin",
    degrees: 67.5,
    value: Math.sqrt(2 + Math.sqrt(2)) / 2,
    forms: ["sqrt(2+sqrt(2))/2", "sqrt((2+sqrt(2))/4)"],
  },
  {
    fn: "cos",
    degrees: 67.5,
    value: Math.sqrt(2 - Math.sqrt(2)) / 2,
    forms: ["sqrt(2-sqrt(2))/2", "sqrt((2-sqrt(2))/4)"],
  },
  {
    fn: "tan",
    degrees: 67.5,
    value: Math.sqrt(2) + 1,
    forms: ["sqrt(2)+1"],
  },
];

function gcd(left: number, right: number): number {
  let a = Math.abs(left);
  let b = Math.abs(right);
  while (b !== 0) {
    const next = a % b;
    a = b;
    b = next;
  }
  return a || 1;
}

function radicalAccept(forms: readonly string[]): string[] {
  const out = new Set<string>();
  for (const form of forms) {
    out.add(form);
    out.add(form.replace(/sqrt/g, "root"));
    out.add(form.replace(/sqrt/g, "√"));
  }
  return [...out];
}

function fractionAccept(numerator: number, denominator: number): string[] {
  return [`${numerator}/${denominator}`];
}

function special(rng: Rng): Problem {
  const fn = rng.pick(["sin", "cos", "tan"] as const);
  const angles = fn === "tan" ? [0, 30, 45, 60] : [0, 30, 45, 60, 90];
  const degrees = rng.pick(angles);
  const row = SPECIAL[`${fn}${degrees}`];
  if (!row) throw new Error(`missing trig value ${fn}${degrees}`);
  const rooted = row.accept.some((form) => /sqrt|√|root/.test(form));
  return buildProblem({
    tierId: "trigonometry",
    prompt: `What is ${fn}(${degrees}°)?`,
    answer: row.value,
    tolerance: 0,
    formatHint: rooted ? HINT_ROOT : HINT_FRAC,
    accept: row.accept,
    given: [degrees],
    tex: `\\${fn}(${degrees}^{\\circ}) = ?`,
    visual: { kind: "unit-circle", degrees, caption: `${fn}(${degrees}°)` },
  });
}

function ratio(rng: Rng): Problem {
  const [opposite, adjacent, hypotenuse] = rng.pick(RATIOS);
  const fn = rng.pick(["sin", "cos"] as const);
  const numerator = fn === "sin" ? opposite : adjacent;
  return buildProblem({
    tierId: "trigonometry",
    prompt: `In a right triangle, the side opposite angle A is ${opposite}, the adjacent side is ${adjacent}, and the hypotenuse is ${hypotenuse}. What is ${fn}(A)?`,
    answer: numerator / hypotenuse,
    tolerance: 0,
    formatHint: HINT_FRAC,
    accept: [`${numerator}/${hypotenuse}`],
    given: [opposite, adjacent, hypotenuse],
    tex: `\\${fn}(A) = ?`,
    visual: {
      kind: "shape",
      shape: "right-triangle",
      labels: { a: String(opposite), b: String(adjacent), c: String(hypotenuse) },
      caption: `${fn}(A)`,
    },
  });
}

function cofunction(rng: Rng): Problem {
  const degrees = rng.int(10, 80);
  const sine = rng.int(0, 1) === 0;
  const answer = 90 - degrees;
  const prompt = sine
    ? `sin(${degrees}°) equals cos of what angle, in degrees?`
    : `cos(${degrees}°) equals sin of what angle, in degrees?`;
  return buildProblem({
    tierId: "trigonometry",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [degrees, sine ? 1 : 0],
    tex: sine ? `\\sin(${degrees}^{\\circ}) = \\cos(?^{\\circ})` : `\\cos(${degrees}^{\\circ}) = \\sin(?^{\\circ})`,
    visual: card("co-function", [`${degrees}°`]),
  });
}

function radians(rng: Rng): Problem {
  const [numerator, denominator, degrees] = rng.pick(RADIANS);
  const shown =
    denominator === 1
      ? numerator === 1
        ? "π"
        : `${numerator}π`
      : numerator === 1
        ? `π/${denominator}`
        : `${numerator}π/${denominator}`;
  return buildProblem({
    tierId: "trigonometry",
    prompt: `How many degrees is ${shown}?`,
    answer: degrees,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [numerator, denominator],
    tex: denominator === 1 ? `${numerator}\\pi = ?^{\\circ}` : `\\frac{${numerator}\\pi}{${denominator}} = ?^{\\circ}`,
    visual: card("radians", [shown]),
  });
}

function signedCoeff(value: number): string {
  if (value === 1) return "";
  if (value === -1) return "-";
  return String(value);
}

function waveParts(amplitude: number, frequency: number, phase: number, shift: number): { plain: string; tex: string } {
  const amp = signedCoeff(amplitude);
  const arg =
    phase === 0
      ? frequency === 1
        ? "x"
        : `${frequency}x`
      : frequency === 1
        ? phase > 0
          ? `x-${phase}`
          : `x+${-phase}`
        : phase > 0
          ? `${frequency}(x-${phase})`
          : `${frequency}(x+${-phase})`;
  const tail = shift === 0 ? "" : shift > 0 ? `+${shift}` : `${shift}`;
  const spacedAmp = amp === "" || amp === "-" ? amp : `${amp} `;
  const spacedTail = shift === 0 ? "" : shift > 0 ? ` + ${shift}` : ` - ${-shift}`;
  return {
    plain: `y = ${spacedAmp}sin(${arg})${spacedTail}`,
    tex: `y = ${amp}\\sin(${arg})${tail}`,
  };
}

function periodAccept(frequency: number): string[] {
  const shared = gcd(2, frequency);
  const numerator = 2 / shared;
  const denominator = frequency / shared;
  const body =
    denominator === 1
      ? numerator === 1
        ? "pi"
        : `${numerator}pi`
      : numerator === 1
        ? `pi/${denominator}`
        : `${numerator}pi/${denominator}`;
  return [body, body.replaceAll("pi", "π")];
}

/** which: 0 amplitude, 1 period, 2 phase shift, 3 vertical shift. */
function wave(rng: Rng, easy = false): Problem {
  const drawn = easy ? rng.int(1, 6) : rng.int(-6, 6);
  const amplitude = drawn === 0 ? 1 : drawn;
  const frequency = rng.pick([1, 2, 3, 4, 6]);
  const phase = easy ? 0 : rng.int(-4, 4);
  const shift = easy ? rng.int(0, 4) : rng.int(-5, 5);
  const which = easy ? 0 : rng.int(0, 3);
  const shown = waveParts(amplitude, frequency, phase, shift);
  const period = (2 / frequency) * Math.PI;
  const answer = which === 0 ? Math.abs(amplitude) : which === 1 ? period : which === 2 ? phase : shift;
  const asked = which === 0 ? "amplitude" : which === 1 ? "period" : which === 2 ? "phase shift" : "vertical shift";
  const periodForms = periodAccept(frequency);
  return buildProblem({
    tierId: "trigonometry",
    prompt: `For ${shown.plain}, what is the ${asked}?`,
    answer,
    tolerance: 0,
    formatHint: which === 1 ? HINT_PI : HINT_INT,
    accept: which === 1 ? periodForms : undefined,
    given: [amplitude, frequency, phase, shift, which],
    tex: `${shown.tex}\n\\text{${asked}} = ?`,
    visual: card(asked, [shown.plain]),
  });
}

function doubleAngle(rng: Rng): Problem {
  let [opposite, adjacent, hypotenuse] = rng.pick(RATIOS);
  if (rng.int(0, 1) === 0) [opposite, adjacent] = [adjacent, opposite];
  const sine = rng.int(0, 1) === 0;
  const rawNumerator = sine ? 2 * opposite * adjacent : adjacent * adjacent - opposite * opposite;
  const rawDenominator = hypotenuse * hypotenuse;
  const shared = gcd(rawNumerator, rawDenominator);
  const numerator = rawNumerator / shared;
  const denominator = rawDenominator / shared;
  const fn = sine ? "sin" : "cos";
  return buildProblem({
    tierId: "trigonometry",
    prompt: `Angle A is acute. sin A = ${opposite}/${hypotenuse} and cos A = ${adjacent}/${hypotenuse}. What is ${fn}(2A)?`,
    answer: numerator / denominator,
    tolerance: 0,
    formatHint: HINT_FRAC,
    accept: fractionAccept(numerator, denominator),
    given: [opposite, adjacent, hypotenuse, sine ? 1 : 0],
    tex: `\\${fn}(2A) = ?`,
    visual: card("double angle", [`sin A = ${opposite}/${hypotenuse}`, `cos A = ${adjacent}/${hypotenuse}`]),
  });
}

function pythagorean(rng: Rng): Problem {
  const [opposite, adjacent, hypotenuse] = rng.pick(RATIOS);
  return buildProblem({
    tierId: "trigonometry",
    prompt: `Use the Pythagorean identity. Angle A is acute and sin A = ${opposite}/${hypotenuse}. What is cos A?`,
    answer: adjacent / hypotenuse,
    tolerance: 0,
    formatHint: HINT_FRAC,
    accept: fractionAccept(adjacent, hypotenuse),
    given: [opposite, hypotenuse],
    tex: `\\sin A = \\frac{${opposite}}{${hypotenuse}}\n\\cos A = ?`,
    visual: card("Pythagorean", [`sin A = ${opposite}/${hypotenuse}`]),
  });
}

function reference(rng: Rng): Problem {
  const degrees = rng.pick([120, 135, 150, 210, 225, 240, 300, 315, 330]);
  const answer = degrees <= 180 ? 180 - degrees : degrees <= 270 ? degrees - 180 : 360 - degrees;
  return buildProblem({
    tierId: "trigonometry",
    prompt: `What is the reference angle, in degrees, for ${degrees}°?`,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [degrees],
    tex: `${degrees}^{\\circ} \\rightarrow ?`,
    visual: card("reference angle", [`${degrees}°`]),
  });
}

function halfAngle(rng: Rng): Problem {
  const row = rng.pick(HALF);
  const shown = String(row.degrees);
  return buildProblem({
    tierId: "trigonometry",
    prompt: `Use a half-angle identity. What is the exact value of ${row.fn}(${shown}°)?`,
    answer: row.value,
    tolerance: 0,
    formatHint: HINT_ROOT,
    accept: radicalAccept(row.forms),
    given: [row.degrees],
    tex: `\\${row.fn}(${shown}^{\\circ}) = ?`,
    visual: card("half angle", [`${row.fn}(${shown}°)`]),
  });
}

const QUARTER = HALF.filter((row) => row.degrees === 22.5 || row.degrees === 67.5);

const EQUATIONS: readonly {
  fn: "sin" | "cos" | "tan";
  rhs: string;
  tex: string;
  target: number;
  answers: readonly number[];
  tokens: readonly string[];
}[] = [
  { fn: "sin", rhs: "0", tex: "0", target: 0, answers: [0, Math.PI], tokens: ["0", "pi"] },
  { fn: "sin", rhs: "1", tex: "1", target: 1, answers: [Math.PI / 2], tokens: ["pi/2"] },
  { fn: "sin", rhs: "-1", tex: "-1", target: -1, answers: [(3 * Math.PI) / 2], tokens: ["3pi/2"] },
  { fn: "sin", rhs: "1/2", tex: "\\frac{1}{2}", target: 1 / 2, answers: [Math.PI / 6, (5 * Math.PI) / 6], tokens: ["pi/6", "5pi/6"] },
  { fn: "sin", rhs: "√2/2", tex: "\\frac{\\sqrt{2}}{2}", target: Math.SQRT2 / 2, answers: [Math.PI / 4, (3 * Math.PI) / 4], tokens: ["pi/4", "3pi/4"] },
  { fn: "sin", rhs: "√3/2", tex: "\\frac{\\sqrt{3}}{2}", target: Math.sqrt(3) / 2, answers: [Math.PI / 3, (2 * Math.PI) / 3], tokens: ["pi/3", "2pi/3"] },
  { fn: "sin", rhs: "-1/2", tex: "-\\frac{1}{2}", target: -1 / 2, answers: [(7 * Math.PI) / 6, (11 * Math.PI) / 6], tokens: ["7pi/6", "11pi/6"] },
  { fn: "cos", rhs: "1", tex: "1", target: 1, answers: [0], tokens: ["0"] },
  { fn: "cos", rhs: "0", tex: "0", target: 0, answers: [Math.PI / 2, (3 * Math.PI) / 2], tokens: ["pi/2", "3pi/2"] },
  { fn: "cos", rhs: "-1", tex: "-1", target: -1, answers: [Math.PI], tokens: ["pi"] },
  { fn: "cos", rhs: "1/2", tex: "\\frac{1}{2}", target: 1 / 2, answers: [Math.PI / 3, (5 * Math.PI) / 3], tokens: ["pi/3", "5pi/3"] },
  { fn: "cos", rhs: "-1/2", tex: "-\\frac{1}{2}", target: -1 / 2, answers: [(2 * Math.PI) / 3, (4 * Math.PI) / 3], tokens: ["2pi/3", "4pi/3"] },
  { fn: "tan", rhs: "0", tex: "0", target: 0, answers: [0, Math.PI], tokens: ["0", "pi"] },
  { fn: "tan", rhs: "1", tex: "1", target: 1, answers: [Math.PI / 4, (5 * Math.PI) / 4], tokens: ["pi/4", "5pi/4"] },
  { fn: "tan", rhs: "√3", tex: "\\sqrt{3}", target: Math.sqrt(3), answers: [Math.PI / 3, (4 * Math.PI) / 3], tokens: ["pi/3", "4pi/3"] },
  { fn: "tan", rhs: "-1", tex: "-1", target: -1, answers: [(3 * Math.PI) / 4, (7 * Math.PI) / 4], tokens: ["3pi/4", "7pi/4"] },
];

/** a, b, included angle in degrees, opposite side. */
const COSINES: readonly (readonly [number, number, 60 | 90 | 120, number])[] = [
  [5, 5, 60, 5],
  [3, 8, 60, 7],
  [5, 8, 60, 7],
  [7, 15, 60, 13],
  [8, 15, 60, 13],
  [6, 16, 60, 14],
  [5, 21, 60, 19],
  [3, 4, 90, 5],
  [5, 12, 90, 13],
  [8, 15, 90, 17],
  [7, 24, 90, 25],
  [3, 5, 120, 7],
  [6, 10, 120, 14],
  [7, 8, 120, 13],
  [5, 16, 120, 19],
  [9, 15, 120, 21],
  [11, 24, 120, 31],
];

const IDENTITIES: readonly {
  family: number;
  prompt: string;
  value: number;
  forms: readonly string[];
  degrees: readonly [number, number];
}[] = [
  { family: 0, prompt: "Use a product-to-sum identity. What is sin(75°) sin(15°)?", value: 1 / 4, forms: ["1/4"], degrees: [75, 15] },
  { family: 1, prompt: "Use a product-to-sum identity. What is cos(75°) cos(15°)?", value: 1 / 4, forms: ["1/4"], degrees: [75, 15] },
  { family: 2, prompt: "Use a product-to-sum identity. What is sin(60°) cos(30°)?", value: 3 / 4, forms: ["3/4"], degrees: [60, 30] },
  { family: 0, prompt: "Use a product-to-sum identity. What is sin(105°) sin(15°)?", value: 1 / 4, forms: ["1/4"], degrees: [105, 15] },
  { family: 0, prompt: "Use a product-to-sum identity. What is sin(45°) sin(15°)?", value: (Math.sqrt(3) - 1) / 4, forms: ["(sqrt(3)-1)/4", "sqrt(3)/4-1/4"], degrees: [45, 15] },
  { family: 1, prompt: "Use a product-to-sum identity. What is cos(45°) cos(15°)?", value: (Math.sqrt(3) + 1) / 4, forms: ["(sqrt(3)+1)/4", "sqrt(3)/4+1/4"], degrees: [45, 15] },
  { family: 3, prompt: "Use a sum-to-product identity. What is sin(75°) + sin(15°)?", value: Math.sqrt(6) / 2, forms: ["sqrt(6)/2"], degrees: [75, 15] },
  { family: 4, prompt: "Use a sum-to-product identity. What is cos(75°) + cos(15°)?", value: Math.sqrt(6) / 2, forms: ["sqrt(6)/2"], degrees: [75, 15] },
  { family: 5, prompt: "Use a sum-to-product identity. What is sin(75°) - sin(15°)?", value: Math.sqrt(2) / 2, forms: ["sqrt(2)/2"], degrees: [75, 15] },
  { family: 6, prompt: "Use a sum-to-product identity. What is cos(15°) - cos(75°)?", value: Math.sqrt(2) / 2, forms: ["sqrt(2)/2"], degrees: [15, 75] },
];

function tokenAccept(tokens: readonly string[]): string[] {
  const written = tokens.length > 1 ? [tokens.join(", "), tokens.join(",")] : [...tokens];
  const forms = new Set<string>();
  for (const form of written) {
    forms.add(form);
    forms.add(form.replaceAll("pi", "π"));
  }
  return [...forms];
}

function unitCircleQuarter(rng: Rng): Problem {
  const row = rng.pick(QUARTER);
  const shown = String(row.degrees);
  return buildProblem({
    tierId: "trigonometry",
    prompt: `On the unit circle, what is the exact value of ${row.fn}(${shown}°)?`,
    answer: row.value,
    tolerance: 0,
    formatHint: HINT_ROOT,
    accept: radicalAccept(row.forms),
    given: [row.degrees, row.fn === "sin" ? 0 : row.fn === "cos" ? 1 : 2],
    tex: `\\${row.fn}(${shown}^{\\circ}) = ?`,
    visual: { kind: "unit-circle", degrees: row.degrees, caption: `${row.fn}(${shown}°)` },
  });
}

function solveEquation(rng: Rng): Problem {
  const row = rng.pick(EQUATIONS);
  const many = row.answers.length > 1;
  const prompt = many
    ? `Solve ${row.fn}(x) = ${row.rhs} for x in [0, 2π). What are the solutions, from smallest to largest?`
    : `Solve ${row.fn}(x) = ${row.rhs} for x in [0, 2π). What is the solution?`;
  const fnCode = row.fn === "sin" ? 0 : row.fn === "cos" ? 1 : 2;
  return buildProblem({
    tierId: "trigonometry",
    prompt,
    answer: many ? [...row.answers] : row.answers[0] ?? 0,
    tolerance: 0,
    formatHint: HINT_PI,
    accept: tokenAccept(row.tokens),
    given: [fnCode, row.target, row.answers.length],
    tex: `\\${row.fn}(x) = ${row.tex}\nx = ?`,
    visual: card("trig equation", [`${row.fn}(x) = ${row.rhs}`]),
  });
}

function lawOfCosines(rng: Rng): Problem {
  const [left, right, angle, side] = rng.pick(COSINES);
  return buildProblem({
    tierId: "trigonometry",
    prompt: `Use the law of cosines. Two sides of length ${left} and ${right} enclose a ${angle}° angle. How long is the third side?`,
    answer: side,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [left, right, angle],
    tex: `c^{2} = ${left}^{2} + ${right}^{2} - 2\\cdot${left}\\cdot${right}\\cos(${angle}^{\\circ})\nc = ?`,
    visual: card("law of cosines", [`${left} and ${right}`, `${angle}° included`]),
  });
}

function sumProduct(rng: Rng): Problem {
  const row = rng.pick(IDENTITIES);
  const radical = row.forms.some((form) => form.includes("sqrt"));
  return buildProblem({
    tierId: "trigonometry",
    prompt: row.prompt,
    answer: row.value,
    tolerance: 0,
    formatHint: radical ? HINT_ROOT : HINT_FRAC,
    accept: radical ? radicalAccept(row.forms) : [...row.forms],
    given: [row.family, row.degrees[0], row.degrees[1]],
    tex: row.prompt.includes("product-to-sum") ? "\\text{product} = ?" : "\\text{sum} = ?",
    visual: card(row.family <= 2 ? "product-to-sum" : "sum-to-product", [row.prompt.replace(/^Use a .*?\. /, "")]),
  });
}

function lawOfSines(rng: Rng): Problem {
  const oppositeThirty = rng.int(2, 20);
  const askHypotenuse = rng.int(0, 1) === 0;
  const answer = askHypotenuse ? oppositeThirty * 2 : oppositeThirty;
  const prompt = askHypotenuse
    ? `In a triangle, angle A is 30° and the opposite side is ${oppositeThirty}. Angle B is 90°. How long is the side opposite B?`
    : `In a triangle, angle B is 90° and the opposite side is ${oppositeThirty * 2}. Angle A is 30°. How long is the side opposite A?`;
  return buildProblem({
    tierId: "trigonometry",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [oppositeThirty, askHypotenuse ? 1 : 0],
    tex: askHypotenuse
      ? `\\frac{${oppositeThirty}}{\\sin(30^{\\circ})} = \\frac{?}{\\sin(90^{\\circ})}`
      : `\\frac{?}{\\sin(30^{\\circ})} = \\frac{${oppositeThirty * 2}}{\\sin(90^{\\circ})}`,
    visual: card("law of sines", askHypotenuse ? [`30° opposite ${oppositeThirty}`] : [`90° opposite ${oppositeThirty * 2}`]),
  });
}

export function makeTrigonometry(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (band === "early") return rng.pick([special, ratio, cofunction, radians, (draw: Rng) => wave(draw, true)])(rng);
  if (band === "mid") return rng.pick([(draw: Rng) => wave(draw, false), doubleAngle, pythagorean, reference, lawOfSines])(rng);
  return rng.pick([
    halfAngle,
    unitCircleQuarter,
    solveEquation,
    lawOfCosines,
    sumProduct,
    (draw: Rng) => wave(draw, false),
  ])(rng);
}
