# Convex optimization

Strategy for a future Math Blitz subject. Lesson design only. No generator and no grader change.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `convex-optimization` |
| Level | 16 |
| Title | Convex optimization |
| Summary line | Convexity, gradient steps, and simple constraints. |
| Chain predecessor | Intermediate linear algebra (level 15) |
| Chain successor | Statistics (level 17) |
| Points per correct answer | 3,276,800 |
| Clears to open the next tier | 34 |
| `minScore` to open this tier | 98,304,200 |

Same formulas as the rest of the ladder. `pointsFor(16) = 100 * 2^15`. `clearsToAdvance(16) = 34`. Opening this tier still requires 32 correct answers on intermediate linear algebra and a `highWater` of at least 98,304,200.

This subject stays at level 16, before statistics and tensors and after intermediate linear algebra. Matrix calculus is level 19, later on the chain, so this subject does not assume it. Every gradient in a prompt is written out as ordinary partial derivatives.

Conceptual prerequisites: single-variable derivatives from calculus, and coordinates from linear algebra. Lagrange multipliers also appear in multivariable calculus as "maximize xy subject to x + y = k, what is the maximum?" Those items stay there. This subject asks for the multiplier, the next gradient step, a convexity label, or a projected point.

## How answers are graded

Numbers, short lists, or a `ChoiceSpec`. No proof paragraph.

Integer and fraction answers use tolerance 0 and one of:

- `Enter an integer.`
- `Enter an integer or a fraction such as 3/4.`
- `Enter integers separated by a comma, in the order asked.`

Decimal items, if a later template uses them, say the rounding in the hint and set the tolerance to match. Example hint: `Round half up to 2 decimals.` Tolerance 0.005. The examples in this document are exact integers or halves, so they do not need that tolerance. Directions and null-space bases are not answers here, so the scalar-multiple grader is not required.

**Implementation note.** Bands below depend on this tier's solved count. `makeProblem` does not receive that count today. Passing it is later work. This file does not change the function.

## Topic progression

1. Convexity from the second derivative of a polynomial in one variable, as a choice: convex, concave, or neither.
2. The same label from the Hessian of a quadratic in two variables, after the prompt shows the second partials or asks the player to compute a diagonal Hessian.
3. A Jensen gap as a number, on two points.
4. One step of gradient descent in one variable, then in two, with the step size and the partials given in the prompt.
5. Lagrange multiplier for one equality and two variables. Ask for λ or for one coordinate of the point, not for a copy of the multivariable "maximum of xy" problem.
6. Projection onto an interval or a square, then one active inequality and its multiplier.

## Question types and examples

### Convexity checks

**Type.** Second-derivative label. Band: early. Choice.

Prompt: f(t) = t^2. Is f convex, concave, or neither?

f''(t) = 2 > 0, so convex.

formatHint: `Enter convex (v), concave (c), or neither (n).`

Choice: correct token `convex`, letter v. Options: `convex` (v), `concave` (c), `neither` (n).

Companion prompts, same choice list:

- f(t) = −t^2 + 3t. f'' = −2. Correct token `concave`.
- f(t) = t^3. f''(t) = 6t changes sign. Correct token `neither`.

**Type.** Hessian label. Band: late. Choice. The prompt gives the second partials. Not the min / max / saddle label from multivariable calculus.

Prompt: f(x, y) = x^2 − y^2. The second partials are f_xx = 2 and f_yy = −2, and the mixed partial is 0. Is f convex, concave, or neither?

The Hessian eigenvalues are 2 and −2, so neither.

Choice: correct token `neither`.

A convex companion: f(x, y) = x^2 + 4y^2. Hessian eigenvalues 2 and 8, both positive. Correct token `convex`.

A positive-semidefinite companion, still convex: f(x, y) = x^2. Hessian eigenvalues 2 and 0. Correct token `convex`. The hint in the lesson text, not in the prompt the player must recite: semidefinite counts as convex.

**Type.** Jensen gap. Band: mid. Unique number.

Prompt: f(t) = t^2, x = 0, y = 2. What is (f(x) + f(y)) / 2 − f((x + y) / 2)?

Work: (0 + 4) / 2 − f(1) = 2 − 1 = 1. A nonnegative gap is the Jensen check for convexity. The asked answer is the gap, not the word "convex".

Answer: `1`

Tolerance: 0

formatHint: `Enter an integer.`

### Gradient descent

The prompt always states the derivative. Players are not asked to recall a matrix-calculus identity.

**Type.** One step that lands on the minimizer. Band: early.

Prompt: f(x) = (1/2)(x − 3)^2. Its derivative is x − 3. Start at x = 1 with step size 1. What is x after one step?

Work: 1 − 1·(1 − 3) = 3.

Answer: `3`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** One step in the plane. Band: mid.

Prompt: f(x, y) = x^2 + y^2. The partial derivatives are 2x and 2y. Start at (2, −1) with step size 1/4. Enter the new x and the new y.

Work: gradient at the start is (4, −2). Subtract (1/4) of that: (2, −1) − (1, −1/2) = (1, −1/2).

Answer: `1, -1/2`

Tolerance: 0

formatHint: `Enter an integer or a fraction such as 3/4.`

The list form is two numbers separated by a comma. Each entry is an integer or a fraction.

**Type.** Step size too large, asked as the new point, so the player sees the overshoot. Band: late.

Prompt: f(x) = (1/2)x^2. The derivative is x. Start at 4 with step size 2. What is x after one step?

Work: 4 − 2·4 = −4. The minimizer is 0. The point jumped to the other side.

Answer: `-4`

Tolerance: 0

formatHint: `Enter an integer.`

### Lagrange multipliers

State both gradients in the prompt. One equality constraint. Ask for λ or for one coordinate.

**Type.** The multiplier. Band: mid.

Prompt: Minimize x^2 + y^2 subject to x + y = 4. Use the gradient (2x, 2y) for the objective and (1, 1) for the constraint, and set them equal up to a multiplier λ. What is λ at the minimizer?

Work: 2x = λ, 2y = λ, and x + y = 4, so x = y = 2 and λ = 4.

Answer: `4`

Tolerance: 0

formatHint: `Enter an integer.`

Do not ask for the minimum value 8 as the main item. Multivariable calculus already asks for an optimum on a line. A later variant may ask for x, which is 2, and must say "the positive minimizer's x-coordinate" so the answer is unique.

**Type.** A coordinate, different constraint. Band: late.

Prompt: Minimize (x − 1)^2 + (y − 2)^2 subject to x = 3. The gradient of the objective is (2(x − 1), 2(y − 2)). The gradient of the constraint x − 3 is (1, 0). What is y at the minimizer?

Work: the second coordinate of the stationarity equation forces y = 2. Then x = 3 and λ = 4. The asked answer is y.

Answer: `2`

Tolerance: 0

formatHint: `Enter an integer.`

This is not "maximize xy subject to x + y = k".

### Simple constrained problems

**Type.** Projection onto a square. Band: early for one coordinate, mid for the point.

Prompt: Project the point (3, −1) onto the square 0 ≤ x ≤ 2, 0 ≤ y ≤ 2. Enter the projected x and y.

Each coordinate clamps on its own. The projection is (2, 0).

Answer: `2, 0`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in the order asked.`

Interval companion, early: project x = 5 onto x ≤ 2. Answer: `2`.

**Type.** Active constraint and its multiplier. Band: late.

Prompt: Minimize (x − 3)^2 subject to x ≤ 1. At the solution, the derivative of (x − 3)^2 plus λ equals 0, where λ multiplies (x − 1). What is λ?

Work: the constraint is active, so x = 1. Then 2(1 − 3) + λ = 0, so λ = 4.

Answer: `4`

Tolerance: 0

formatHint: `Enter an integer.`

Choice companion on the same problem:

Prompt: At that solution, is the inequality active?

formatHint: `Enter yes (y) or no (n).`

Choice: correct token `yes`, letter y. Option `no`, letter n.

## Difficulty ramp

| Band | Solved count on this tier | Draws from |
| --- | --- | --- |
| Early | 0–7 | Second-derivative label, one gradient step in one variable, projection onto an interval. |
| Mid | 8–19 | Jensen gap, one gradient step in the plane, λ for x^2 + y^2 on x + y = 4, projection onto the square. |
| Late | 20 and above | Hessian convex / concave / neither, the overshooting step, the distance-to-a-point Lagrange coordinate, the inequality multiplier. |

**Implementation note.** The band is chosen from `progress.solved` for `convex-optimization`. `makeProblem` does not take that count yet. Decimal templates, if added later, must name the rounding in `formatHint` (`Round half up to 2 decimals.`) and set `tolerance` to 0.005.

## Progression fit

Opens after 32 correct intermediate-linear-algebra answers and `highWater` ≥ 98,304,200. Each correct answer adds 3,276,800 and one solve. Each wrong answer subtracts 3,276,800 and adds no solve. Statistics opens after 34 correct answers here, and only together with that next `minScore`. No new unlock rule.

## Non-overlap

- Do not ask "what is the maximum of xy subject to x + y = k?" Multivariable calculus already grades that optimum.
- Do not ask min, max, or saddle. That choice set belongs to the multivariable second-derivative test. The labels here are convex, concave, and neither.
- Do not ask for ∇(a x^2 + b y^2) as a bare gradient at a point. If a step needs that gradient, the partial derivatives are written in the prompt, and the answer is the next point or the multiplier.
- Do not use the symbols x^T A x or ‖Ax − b‖^2. Those are matrix-calculus items. Coordinate formulas only.
- No KKT systems with two inequalities, no dual problems, no barrier methods.

## Later visuals

Optional: `levels` for a single constraint line, `plot` for a convex parabola. The answer is a number or a short list, not a sketch.
