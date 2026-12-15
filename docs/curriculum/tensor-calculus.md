# Tensor Calculus

Live Math Blitz subject. The generator is `web/src/generators/tensorCalculus.ts`.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `tensor-calculus` |
| Level | 26 |
| Title | Tensor Calculus |
| Summary line | Covariant derivatives, Christoffel symbols, Ricci scalars, index raising and lowering, and the divergence theorem. |
| Chain predecessor | Tensors (level 25), tensor algebra only |
| Chain successor | Matrix calculus (level 27) |
| Points per correct answer | 3,355,443,200 |
| Clears to open the next tier | 54 |
| `minScore` to open this tier | 167,772,164,600 |

`pointsFor(26) = 100 * 2^25`. `clearsToAdvance(26) = 54`. The gate is 52 correct tensors answers and `highWater` at least 167,772,164,600.

The curriculum sketch numbered tensors as level 18 and matrix calculus as level 19. On the live ladder, stochastic processes is level 24, tensors is level 25, and this subject is level 26. Matrix calculus is level 27. There is no fractional level.

## Frame: calculus on a metric, not more algebra

Tensors already covers order, products, contractions, and Kronecker products. This subject starts where that one stops.

In scope: lowering and raising an index with a 2×2 metric, Christoffel symbols of a constant metric and of the polar plane, one component of a covariant derivative, the Ricci scalar of a flat plane and of a sphere, and the divergence theorem as a number for a constant field or a rectangle.

Out of scope: proofs, coordinate-free definitions, the Riemann tensor as a full array, and any metric whose curvature is not 0 or 2/a^2. Matrix calculus still owns derivatives of det and trace.

## How answers are graded

One integer. Tolerance 0. Hint: `Enter an integer.`

`given[]` holds the same integers the prompt prints, in the order a test needs to recompute the answer. No card visual. The prompt states the rule for that item, and the player evaluates it.

## Topic progression

1. Lower one component on a diagonal metric. Then lower one component on a symmetric 2×2 metric.
2. Raise one component on a diagonal metric whose entries divide the lowered components.
3. A Christoffel symbol of a constant diagonal metric is 0. Then Gamma r theta theta on the polar plane equals −r.
4. A Cartesian covariant derivative is an ordinary derivative. Then one polar component adds the Christoffel term.
5. The Ricci scalar of a flat plane is 0. A sphere of radius a has Ricci scalar 2/a^2.
6. The divergence theorem: flux through a closed boundary equals the integral of the divergence. A constant field has flux 0. A rectangle with divergence 1 has flux equal to its area. A rectangle with divergence a + b has flux (a + b) times its area.

## Question types and examples

### Lower index

**Type.** Diagonal. Band: early.

Prompt: Lower index. The metric is diagonal with entries 2 and 3. The vector components are 4 and −1. On a diagonal metric, lowered component i is metric entry i times vector component i. What is the first lowered component?

Answer: `8`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Full metric. Band: mid.

Prompt: The metric has rows (2, 1) and (1, 3). The vector components are 4 and −1. Lowered component i is the dot product of metric row i with the vector. What is the first lowered component?

Work: 2·4 + 1·(−1) = 7.

Answer: `7`

### Raise index

**Type.** Diagonal. Bands: middle and last.

Prompt: Raise index. The metric is diagonal with entries 2 and 3. The lowered components are 4 and −3. Divide lowered component i by metric entry i. What is the first raised component?

Answer: `2`

### Christoffel

**Type.** Constant metric. Band: early.

Prompt: Christoffel. The metric is dx^2 + dy^2 with constant diagonal entries. Every Christoffel symbol of a constant diagonal metric is 0. What is Gamma x yy?

Answer: `0`

**Type.** Polar plane. Bands: middle and last.

Prompt: Christoffel. In polar coordinates, Gamma r theta theta equals −r. At r = 4, what is Gamma r theta theta?

Answer: `-4`

### Covariant derivative

**Type.** Cartesian. Band: early.

Prompt: Covariant derivative. Coordinates are Cartesian, so every Christoffel symbol is 0 and the covariant derivative is the ordinary derivative. The component v x equals 3 times x. What is the x covariant derivative of v x?

Answer: `3`

**Type.** Polar. Band: last.

Prompt: Covariant derivative. Gamma r theta theta equals −r. The component v r does not change with theta, and v theta equals 2. Add Gamma r theta theta times v theta. At r = 4, what is the theta covariant derivative of v r?

Work: −4 · 2 = −8.

Answer: `-8`

### Ricci scalar

**Type.** Plane. Band: early.

Prompt: Ricci scalar. A flat plane has vanishing curvature. What is its Ricci scalar?

Answer: `0`

**Type.** Sphere, scaled. Band: middle.

Prompt: A sphere of radius a has Ricci scalar 2/a^2. Here a = 3. What is a squared times the Ricci scalar?

Answer: `2`

**Type.** Unit sphere. Band: last.

Prompt: A sphere of radius a has Ricci scalar 2/a^2. Here a = 1. What is the Ricci scalar?

Answer: `2`

### Divergence theorem

**Type.** Constant field. Band: early.

Prompt: Divergence. A constant vector field has divergence 0. The divergence theorem says the flux through a closed boundary equals the integral of the divergence. What is that flux?

Answer: `0`

**Type.** Rectangle, divergence 1. Band: middle.

Prompt: v x equals x and v y equals 0, so the divergence is 1. The region is a rectangle of width 3 and height 4. What is that flux?

Answer: `12`

**Type.** Rectangle, divergence a + b. Band: last.

Prompt: v x equals 2 times x and v y equals 3 times y. The divergence is the sum of those coefficients. The region is a rectangle of width 4 and height 5. What is that flux?

Work: (2 + 3) · 4 · 5 = 100.

Answer: `100`

## Difficulty ramp

| Band | Solved count on this tier | Draws from |
| --- | --- | --- |
| Early | 0–7 | Diagonal lowering, constant Christoffel symbol, Cartesian covariant derivative, flat Ricci scalar, constant-field flux. |
| Mid | 8–19 | Full-metric lowering, diagonal raising, polar Christoffel symbol, a squared times the sphere's Ricci scalar, rectangle flux for divergence 1. |
| Late | 20 and above | Diagonal raising, polar Christoffel symbol, polar covariant derivative, unit-sphere Ricci scalar, rectangle flux for divergence a + b. |

Bands use this tier's solved count through `makeProblem`.

## Progression fit

Opens after 50 correct tensors answers and `highWater` ≥ 80,530,641,400. Each correct answer adds 1,677,721,600 and one solve. Each wrong answer subtracts 1,677,721,600. Matrix calculus opens after 52 correct answers here, together with the next `minScore`. The unlock rule is unchanged. A save that already has a solve on matrix calculus or any later topic opens this tier through the existing grandfather.

## Non-overlap

- Not an order, an outer product, a contraction, or a Kronecker product. Those stay on Tensors.
- Not a derivative of a determinant or a trace. Matrix calculus is the next tier.
- Not a vector-calculus curl or a line integral. The divergence item is the closed-boundary flux of a vector written with a divergence.

## Later visuals

None. Tex states the metric, the symbol, or the divergence, and one line ends with `?`. No card.
