# Tensors

Strategy for a future Math Blitz subject. Lesson design only. No generator and no grader change.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `tensors` |
| Level | 18 |
| Title | Tensors |
| Summary line | Order, products, and contractions. |
| Chain predecessor | Statistics (level 17) |
| Chain successor | Matrix calculus (level 19) |
| Points per correct answer | 13,107,200 |
| Clears to open the next tier | 38 |
| `minScore` to open this tier | 445,645,000 |

`pointsFor(18) = 100 * 2^17`. `clearsToAdvance(18) = 38`. The gate is 36 correct statistics answers and `highWater` at least 445,645,000.

## Frame: tensor algebra, not tensor calculus

This subject is tensor algebra on small explicit arrays.

In scope: order (how many indices), component count, addition when the shapes match, scalar multiplication, the Einstein summation convention on a fully written array, the outer product of two vectors, contraction of one repeated index, and the Kronecker product of two small matrices as the concrete block matrix of a tensor product.

Out of scope: manifolds, metrics as geometric objects, covariant derivatives, Christoffel symbols, curvature, and index raising on a continuum. Vector calculus already owns divergence, curl, and line integrals. Matrix calculus owns derivatives of matrix expressions. Those stay put.

"Rank" in this subject means order, the number of indices. When a prompt needs the linear-algebra rank of a matrix, it says "matrix rank" and points at a flattening. Early items use the word "order" so the two meanings do not collide. One late choice asks the player which meaning a sentence uses.

## How answers are graded

One number, a list, a matrix, or a choice. Components are small integers. Tolerance 0.

Hints:

- `Enter an integer.`
- `Enter integers separated by a comma, in the order asked.`

A single named entry is one integer. A whole matrix uses `Problem.matrix`, which already exists. The player types the shape (`2x2` or `4x4`; each side is from 1 to 4) and fills an integer grid row by row. `gradeMatrix` checks those cells. `answer` lists the same entries row-major so a test can recompute them. The grid accepts integers only.

A contraction that returns a vector is a list. The vector is unique. No scalar-multiple equivalence: a contraction is not a choice of basis.

**Implementation note.** Bands use this tier's solved count. `makeProblem` does not receive that count today. This file does not change the function.

## Topic progression

1. Order of a scalar, a vector, and a matrix. Then the number of components of a small 3-way array.
2. Addition and scalar multiplication of two arrays with the same shape. A choice when the shapes differ.
3. One outer-product entry, then a 2 by 2 outer product entered in full.
4. Einstein summation on one repeated index, first as a single sum the player can expand, then as a contraction of a 3-way array down to a vector.
5. One entry of a Kronecker product, then the trace identity tr(A ⊗ B) = tr(A) tr(B) on a numerical pair.
6. A choice that separates order from matrix rank.

## Question types and examples

### Order and components

**Type.** Order of a column. Band: early.

Prompt: A column of 4 numbers has shape 4×1. How many indices does it have as a tensor?

Answer: `1`

Tolerance: 0

formatHint: `Enter an integer.`

Companions: a single number has order 0. A 2×3 matrix has order 2.

**Type.** Component count. Band: early.

Prompt: An array T_ijk has dimensions 2, 3, and 2. How many components does it have?

Answer: `12`

Tolerance: 0

formatHint: `Enter an integer.`

### Addition

**Type.** One entry of a sum. Band: early.

Prompt: A and B are 2×2. A is [[1, 0], [−1, 4]] and B is [[2, 1], [1, −4]]. What is the (1, 1) entry of A + B? Rows and columns are numbered from 1.

Answer: `3`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Shapes that do not add. Band: mid. Choice.

Prompt: Can you add a vector with 3 components to a 2×2 matrix, as tensors?

formatHint: `Enter yes (y) or no (n).`

Choice: correct token `no`, letter n. Option token `yes`, letter y. Shapes differ, so there is no componentwise sum.

### Outer product

**Type.** One entry. Band: early.

Prompt: u = (1, 0, −1) and v = (2, 3). The outer product has entries u_i v_j. What is the entry in row 3, column 2?

Work: the matrix is [[2, 3], [0, 0], [−2, −3]]. Row 3, column 2 is −3.

Answer: `-3`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** A full 2×2 outer product. Band: mid.

Prompt: u = (1, 4) and v = (2, −1). Enter the outer product. First type the shape 2x2, then fill the grid.

The matrix is [[2, −1], [8, −4]].

`matrix`: `[[2, -1], [8, -4]]`

`answer` (row-major, for a recomputation check): `2, -1, 8, -4`

Tolerance: 0

formatHint: `Type 2x2, then enter each integer in the grid.`

### Contraction and Einstein notation

Repeated indices sum. The prompt writes every nonzero component, so the player is not guessing a convention from a blank array.

**Type.** A dot product written with a repeated index. Band: early. One notation drill only. The numbers are not a level-10 "dot product" word problem. The prompt uses the index line so the player practices the sum.

Prompt: u_i v_i with u = (1, 2, 3) and v = (2, 0, −1). Indices run from 1 to 3. What is the sum?

Work: 1·2 + 2·0 + 3·(−1) = −1.

Answer: `-1`

Tolerance: 0

formatHint: `Enter an integer.`

Do not use this template in the mid or late band. From mid onward, every contraction starts from an array of order 3 or a Kronecker identity.

**Type.** Contract one index of a 3-way array. Band: mid.

Components, all indices in {1, 2}. Every component not listed is 0.

- T_111 = 1
- T_122 = 2
- T_211 = 3
- T_222 = 4

S_i = T_ijj, summing on j.

S_1 = T_111 + T_122 = 3. S_2 = T_211 + T_222 = 7.

Prompt: What is S_1?

Answer: `3`

Tolerance: 0

formatHint: `Enter an integer.`

Companion: ask for S_2. Answer `7`.

**Type.** A scalar from a real Einstein sum. Band: late.

In T_ikk the index i appears once and k appears twice. The Einstein convention sums only k and leaves a vector, the same S as above. It does not sum i. To get one number, contract that vector with another vector so every index is repeated.

Prompt: Let v = (1, 1). What is v_i T_ikk? Both i and k are repeated, so both are summed. Indices run from 1 to 2.

Work: sum_k T_1kk = 3 and sum_k T_2kk = 7, then 1·3 + 1·7 = 10. The same total written as an explicit sum, which the prompt may use instead of the Einstein line, is sum_{i=1}^{2} sum_{k=1}^{2} T_ikk. That explicit sum is not Einstein notation, because it sums i even though i appears once.

Answer: `10`

Tolerance: 0

formatHint: `Enter an integer.`

### Kronecker product

A = [[a, b], [c, d]] and a 2×2 block B produce the 4×4 block matrix [[aB, bB], [cB, dB]].

**Type.** One entry. Band: mid.

A = [[1, 2], [0, −1]], B = [[0, 1], [1, 0]].

A ⊗ B equals

[[0, 1, 0, 2],

[1, 0, 2, 0],

[0, 0, 0, −1],

[0, 0, −1, 0]]

Prompt: What is the row-1, column-4 entry of A ⊗ B? Number rows and columns from 1.

Answer: `2`

Tolerance: 0

formatHint: `Enter an integer.`

Companion entry: row 4, column 3 is −1.

**Type.** The whole Kronecker block. Band: late.

Prompt: Enter A ⊗ B for the same A and B. First type the shape 4x4, then fill the grid. Each side of a shape is at most 4, so this block fits.

`matrix`:

[[0, 1, 0, 2],

[1, 0, 2, 0],

[0, 0, 0, −1],

[0, 0, −1, 0]]

`answer`, row-major: `0, 1, 0, 2, 1, 0, 2, 0, 0, 0, 0, -1, 0, 0, -1, 0`

Tolerance: 0

formatHint: `Type 4x4, then enter each integer in the grid.`

**Type.** Trace identity on numbers. Band: late.

Prompt: tr(A) = 3 and I_2 is the 2×2 identity. What is tr(A ⊗ I_2)?

Work: tr(A ⊗ I_2) = tr(A) tr(I_2) = 3 · 2 = 6.

Answer: `6`

Tolerance: 0

formatHint: `Enter an integer.`

The prompt states the identity the first few times, then a late variant leaves the identity in the lesson and still gives tr(A) and tr(B) as numbers so the step is one multiplication.

### Order versus matrix rank

**Type.** Choice. Band: late.

Prompt: A nonzero row vector has tensor order 1. Its matrix rank as a 1×n matrix is also 1. A 2×2 matrix of all ones has tensor order 2 and matrix rank 1. In this subject, the word "order" means which of these?

formatHint: `Enter indices (i) or pivots (p).`

Choice: correct token `indices`, letter i, label "the number of indices". Option: token `pivots`, letter p, label "the matrix rank".

## Difficulty ramp

| Band | Solved count on this tier | Draws from |
| --- | --- | --- |
| Early | 0–7 | Order, component count, one entry of a sum, one outer-product entry, the single index-sum drill. |
| Mid | 8–19 | Shape-mismatch choice, full 2×2 outer product, S_1 from the 3-way contraction, one Kronecker entry. |
| Late | 20 and above | The scalar v_i T_ikk, the whole 4×4 Kronecker block, the Kronecker trace, the order-versus-matrix-rank choice. |

**Implementation note.** The band needs `progress.solved` for `tensors`. `makeProblem` does not take that argument yet.

## Progression fit

Opens after 36 correct statistics answers and `highWater` ≥ 445,645,000. Each correct answer adds 13,107,200 and one solve. Each wrong answer subtracts 13,107,200. Matrix calculus opens after 38 correct answers here, together with `minScore` 943,718,600. No new unlock rule.

## Non-overlap

- Not a 2×2 determinant, and not "multiply this matrix by this vector" as the whole question. A contraction prompt writes an index equation and lists components.
- The early u_i v_i drill is the only dot-product-shaped item, and it leaves the pool after the early band.
- Not a derivative, a Jacobian, or a gradient. Matrix calculus is the next tier.
- Not divergence, curl, or a line integral.

## Later visuals

Optional: `matrix` for a Kronecker product or an outer product, with the asked entry called out in the caption. `card` for the short list of nonzero T_ijk components. No new visual kind.
