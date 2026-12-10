# Matrix calculus

Strategy for a future Math Blitz subject. Lesson design only. No generator and no grader change.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `matrix-calculus` |
| Level | 19 |
| Title | Matrix calculus |
| Summary line | Gradients, Jacobians, and matrix derivatives. |
| Chain predecessor | Tensors (level 18) |
| Chain successor | None among the five subjects in this task. If a later tier is appended, this one is no longer last. |
| Points per correct answer | 26,214,400 |
| Clears to open a next tier | None while this is the last tier. If a level 20 is appended later, the gate becomes 40, because `clearsToAdvance(19) = 40` once `TOPIC_BASE` has at least 20 entries. |
| `minScore` to open this tier | 943,718,600 |

`pointsFor(19) = 100 * 2^18 = 26,214,400`. Opening it requires 38 correct tensor answers and `highWater` at least 943,718,600. Nothing opens after it.

Conceptual prerequisites: calculus derivatives, the multivariable gradient of a polynomial in coordinates, and matrix multiplication from level 10. Tensors, the chain predecessor, supplies index notation. This subject does not require tensor calculus.

Convex optimization is level 16 and does not depend on this file. Its prompts write partial derivatives in coordinates. This file is where x^T A x and ‖Ax − b‖^2 are differentiated as matrix expressions.

## Layout, stated once

Denominator layout, used for every example:

- A scalar function of a column vector x has a column gradient.
- If A is symmetric, the gradient of x^T A x is 2 A x.
- If A is not symmetric, the gradient of x^T A x is (A + A^T) x.
- The gradient of ‖Ax − b‖^2 is 2 A^T (Ax − b).
- The Jacobian of a vector-valued map has one row per output and one column per input.
- A scalar function of a matrix A has a gradient of the same shape as A. The entry (i, j) is the partial derivative with respect to a_ij, so the differential is the sum of gradient entries times da_ij (the Frobenius pairing).
- Under that pairing, the gradient of tr(A^T B) with B constant is B, and the gradient of the squared Frobenius norm ‖A‖_F^2 is 2A.
- For a 2×2 matrix [[a, b], [c, d]], the gradient of the determinant ad − bc is [[d, −c], [−b, a]].

Numerator layout is not used. Prompts do not ask the player to convert between layouts.

## How answers are graded

One number, or a whole vector or matrix through `Problem.matrix`, which already exists. Tolerance 0. The examples are integers.

A single component is one integer, hint `Enter an integer.` A full gradient column uses `matrix` as n×1, the same shape level 10 uses for a matrix-vector product. A full Jacobian uses `matrix` with one row per output. The player types the shape (`2x1`, `3x2`; each side is from 1 to 4) and fills an integer grid. `answer` lists the same entries row-major.

A gradient or a Jacobian is unique. Do not mark these answers "up to scale". An eigenvector scale would be an intermediate-linear-algebra item.

**Implementation note.** Bands use this tier's solved count. `makeProblem` does not receive it today. This file does not change the function. No decimal rounding appears in these examples. If a later template introduces a decimal, the hint says `Round half up to 2 decimals.` and the tolerance is 0.005.

## Topic progression

1. Derivative of a scalar built from a 1-parameter matrix: det([[t, 1], [1, t]]) and the trace of a matrix whose entries are linear in t. Evaluate the derivative at a given t.
2. Gradient of x^T A x for a diagonal (hence symmetric) matrix. Then the same identity for a non-symmetric A, using (A + A^T) x.
3. One entry of a Jacobian, then the full Jacobian of a map R^2 → R^3 at a point.
4. One entry of a matrix gradient: squared Frobenius norm, then tr(A^T B), then the determinant gradient of a numeric 2×2.
5. One component of ∇‖Ax − b‖^2.

## Question types and examples

### Scalar functions of one parameter

**Type.** Derivative of a determinant. Band: early.

Prompt: Let f(t) = det([[t, 1], [1, t]]). What is f'(3)?

Work: f(t) = t^2 − 1, so f'(t) = 2t and f'(3) = 6.

Answer: `6`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Derivative of a trace. Band: early.

Prompt: Let A(t) = [[t, 2], [0, 3t]]. What is the derivative of tr(A(t))?

Work: the trace is 4t, so the derivative is 4.

Answer: `4`

Tolerance: 0

formatHint: `Enter an integer.`

### Gradients of x^T A x

**Type.** Symmetric case, full gradient. Band: mid.

Prompt: A = [[1, 0], [0, 3]] and x = (1, 1). Using denominator layout, enter the gradient of x^T A x.

Work: A is symmetric, so the gradient is 2 A x = 2(1, 3) = (2, 6). Also, x^T A x = 4, but the asked answer is the gradient.

Answer: `2, 6`

`matrix`: `[[2], [6]]`

Tolerance: 0

formatHint: `Type 2x1, then enter each integer in the grid.`

This is not the multivariable item "gradient of a x^2 + b y^2 at a point" written as a polynomial. The prompt names a matrix and the quadratic form x^T A x. Keep the coefficients inside A. Do not also generate the polynomial a x^2 + b y^2 on this tier.

**Type.** Non-symmetric case, one component. Band: late.

Prompt: A = [[0, 2], [0, 0]] and x = (1, 1). The gradient of x^T A x is (A + A^T) x. What is the first component?

Work: A + A^T = [[0, 2], [2, 0]], times (1, 1) is (2, 2). The first component is 2. The scalar function is 2 x_1 x_2, whose partial derivative in x_1 at this point is also 2.

Answer: `2`

Tolerance: 0

formatHint: `Enter an integer.`

### Jacobians

**Type.** One entry. Band: early.

Prompt: f(x, y) = (x + y, x y). What is the row-2, column-1 entry of the Jacobian at (2, 3)?

The Jacobian is [[1, 1], [y, x]]. At (2, 3) the (2, 1) entry is y = 3.

Answer: `3`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Full Jacobian. Band: mid.

Prompt: f(x, y) = (x + y, x y, x^2). Enter the Jacobian at (2, 3). First type the shape 3x2, then fill the grid.

The matrix is [[1, 1], [3, 2], [4, 0]].

`matrix`: `[[1, 1], [3, 2], [4, 0]]`

`answer`, row-major: `1, 1, 3, 2, 4, 0`

Tolerance: 0

formatHint: `Type 3x2, then enter each integer in the grid.`

### Matrix gradients

**Type.** One entry of the Frobenius gradient. Band: mid.

Prompt: A = [[1, 0], [−1, 2]]. The gradient of ‖A‖_F^2 is 2A. What is the row-2, column-2 entry of that gradient?

Work: 2 · 2 = 4.

Answer: `4`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Gradient of a trace pairing. Band: mid.

Prompt: B = [[1, 2], [3, 4]]. The gradient of tr(A^T B) with respect to A is B. What is the row-2, column-1 entry?

Answer: `3`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Determinant gradient. Band: late.

Prompt: A = [[2, 0], [1, 3]]. The gradient of det(A) is [[d, −c], [−b, a]] for A = [[a, b], [c, d]]. What is the row-1, column-1 entry of that gradient?

Work: that entry is d = 3. The full gradient is [[3, −1], [0, 2]].

Answer: `3`

Tolerance: 0

formatHint: `Enter an integer.`

### Least-squares gradient

**Type.** One component of ∇‖Ax − b‖^2. Band: late.

Prompt: A = [[1, 1], [0, 1]], x = (1, 1), and b = (0, 0). The gradient of ‖Ax − b‖^2 is 2 A^T (Ax − b). What is the first component?

Work: Ax = (2, 1). A^T = [[1, 0], [1, 1]]. A^T A = [[1, 1], [1, 2]]. A^T A x = (2, 3). Twice that is (4, 6). The first component is 4.

Answer: `4`

Tolerance: 0

formatHint: `Enter an integer.`

Companion: the second component is 6. Ask it on a different draw.

## Difficulty ramp

| Band | Solved count on this tier | Draws from |
| --- | --- | --- |
| Early | 0–7 | Derivative of the 1-parameter determinant, derivative of the trace, one Jacobian entry of (x + y, x y). |
| Mid | 8–19 | Gradient of x^T A x for diagonal A, full Jacobian of the map into R^3, one Frobenius entry, one entry of the trace pairing. |
| Late | 20 and above | Non-symmetric (A + A^T) x component, determinant gradient entry, first component of the least-squares gradient. |

**Implementation note.** The band is `progress.solved` for `matrix-calculus`. `makeProblem` does not receive that count yet. Keep new templates on integers unless the hint and the tolerance are updated together.

## Progression fit

Opens after 38 correct tensor answers and `highWater` ≥ 943,718,600. Each correct answer adds 26,214,400 and one solve. Each wrong answer subtracts 26,214,400. Among these five subjects, nothing after this tier reads the solved count. If a later subject is appended, that subject would use `clearsToAdvance(19)`. `withFullUnlock` would mark earlier tiers cleared once this id is in `TOPIC_BASE`. This task does not add the id.

The score is large because the existing formula doubles every level. This design does not replace that formula. Level 14 is already 819,200 points per answer. Level 19 is the next five doublings after the five new tiers.

## Non-overlap

- Not "the gradient of a x^2 + b y^2 at (x, y)" from multivariable calculus. The quadratic form is written x^T A x with a named matrix.
- Not one step of gradient descent, not a convex / concave label, and not a Lagrange multiplier. Convex optimization owns those, with partials written in coordinates.
- Not an eigenvalue problem. Intermediate linear algebra owns spectra.
- Not a tensor contraction that asks for T_ijj. Tensors owns that. A derivative may use an index only when the prompt is clearly a partial derivative of a scalar.
- Not div, curl, or a line integral.

## Later visuals

Optional: `matrix` for A, and `vectors` for x and b. The caption names the expression being differentiated. The picture does not replace the layout sentence in the lesson.
