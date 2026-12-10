# Elementary linear algebra — more computational types

Strategy for the existing Math Blitz linear-algebra tier. Lesson design only. No generator and no grader change. This is not a new subject and not a new level.

Level 10 today asks for four things: the determinant of a 2×2 matrix, a dot product, a 2×2 matrix times a vector, and a vector sum. Those four stay. This document adds products, 3×3 determinants, inverses, row reduction, null-space bases, and 2×2 eigenvalues. Every answer is a number, a short list, an integer matrix, or a choice. Nothing asks for a proof.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `linear-algebra` (unchanged) |
| Level | 10 (unchanged) |
| Title | Linear algebra |
| Points per correct answer | 51,200 (unchanged) |
| Clears to open the next tier | 22 (unchanged) |

`pointsFor(10) = 100 * 2^9 = 51,200`. `clearsToAdvance(10) = 22`. Adding question types inside the tier does not move multivariable calculus or any later subject.

Boundary with intermediate linear algebra (level 15): this tier computes. It multiplies matrices, expands a determinant, inverts a 2×2, row-reduces a small system, and solves a 2×2 characteristic polynomial. Level 15 starts from a given eigenvalue and asks for an eigenvector, then orthogonality and the spectral theorem. Rank-nullity as a dimension statement stays at level 15. A basis of the null space of a small matrix lives here.

## How answers are graded

A whole matrix uses `Problem.matrix`. The player types the shape, each side from 1 to 4, then fills a grid. Each cell must match `^-?\d+$`, so the grid is integers only. `gradeMatrix` compares cells exactly. A 2×3 or 3×4 augmented matrix fits. A 3×3 product fits.

A fraction such as `3/2` or `-1/2` is a single number, or one entry of a list, through `gradeAnswer`. It is not a grid cell. A full inverse is entered on the grid only when every entry is an integer, which for these examples means the determinant is 1 or −1. When the determinant is 2 or −2, the prompt asks for one fraction entry, or for the integer adjugate.

A 1D null vector or an eigenvector is correct at any nonzero scale. Both `[-1, 2]` and `[1, -2]` are correct for the same line, and so are `[-2, 1]`, `[2, -1]`, and `[4, -2]`. The zero vector is wrong. `check.ts` handles this for problems flagged `upTo: "nonzero-scale"`: it divides the player's vector and the reference by their first nonzero entries and compares them.

Two kinds of prompt:

- **Named variable.** "Set y = 1" has one integer answer. It ships on today's exact grader. After the scale check exists, any nonzero multiple of that answer is also accepted.
- **Open direction.** "Enter any nonzero vector in the null space" or "any eigenvector" does not ship until that check exists.

A basis of a plane is correct when it has the right number of independent vectors and the same span. The check the grader must grow is `rank([reference | given]) = rank(reference)`, with the given columns independent. This task does not edit `check.ts`.

Hints:

- `Enter an integer.`
- `Enter an integer or a fraction such as 3/4.`
- `Enter integers separated by a comma, in the order asked.`
- `Enter the eigenvalues, smallest first.`
- `Type 2x2, then enter each integer in the grid.`
- `Enter yes (y) or no (n).`

**Implementation note.** Bands use this tier's solved count. `makeProblem` does not receive that count today. The early band keeps the four shipped types in about half the mix, so a player who just unlocked level 10 is not dropped into 3×3 products.

## Topic progression

1. One entry of a 2×2 product, then the whole product, then a 3×3 product with small entries, then the shape of a product when the factors are not square.
2. The 2×2 determinant stays as it is. New items: a triangular 3×3 (the product of the diagonal), a 3×3 by cofactor expansion, and one parameter that makes a 2×2 singular.
3. Is this 2×2 invertible? Then an inverse with determinant 1, as a full integer grid. Then determinant −2, as one fraction or as the integer adjugate.
4. RREF of a 2×3 augmented matrix with a unique solution, then a 2×3 whose last column shows inconsistency, then a 3×4 augmented matrix.
5. A basis of the null space of Ax = 0. Nullity 1 is one vector, with a named variable fixed so the entries are integers. Nullity 2 is both vectors, in the order the prompt names. A count of the basis is only a companion.
6. Eigenvalues of a triangular 2×2, read off the diagonal. Then the characteristic polynomial det(A − λI) = λ² − (trace)λ + det, entered as λ² + bλ + c. Then the two integer roots, smallest first. An eigenvector, up to scale, closes the topic.

## Question types and examples

### Matrix multiplication

**Type.** One entry. Band: early.

Prompt: A has rows (1, 2) and (3, 4). B has rows (0, 1) and (5, −2). What is the row-1, column-2 entry of AB?

Work: 1·1 + 2·(−2) = −3.

Answer: `-3`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** The whole 2×2 product. Band: mid.

Prompt: For those same matrices, enter AB. First type the shape 2x2, then fill the grid.

Work: the product is [[10, −3], [20, −5]].

`matrix`: `[[10, -3], [20, -5]]`

`answer`, row-major: `10, -3, 20, -5`

Tolerance: 0

formatHint: `Type 2x2, then enter each integer in the grid.`

**Type.** A 3×3 product. Band: late. Entries stay in −3 through 3 so each sum is three small products.

Prompt: A has rows (1, 0, 2), (0, 1, −1), and (3, 1, 0). B has rows (2, 1, 0), (0, 3, 1), and (1, 0, 1). Enter AB as a 3×3 grid.

Work: the product is [[4, 1, 2], [−1, 3, 0], [6, 6, 1]].

`matrix`: `[[4, 1, 2], [-1, 3, 0], [6, 6, 1]]`

Tolerance: 0

formatHint: `Type 3x3, then enter each integer in the grid.`

**Type.** Shape only. Band: late.

Prompt: A is 2×3 and B is 3×2. How many rows and columns does BA have? Enter rows, then columns.

BA is 3×3. AB would be 2×2. The prompt asks for BA.

Answer: `3, 3`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in the order asked.`

### Determinants

The shipped 2×2 determinant stays in the early mix. These items are the new ones.

**Type.** Triangular 3×3. Band: early.

Prompt: What is the determinant of the matrix with rows (3, 1, 4), (0, 2, 5), and (0, 0, −1)?

The matrix is upper triangular. The determinant is the product of the diagonal: 3·2·(−1) = −6.

Answer: `-6`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Cofactor expansion. Band: mid.

Prompt: What is the determinant of the matrix with rows (2, 0, 1), (1, 3, 2), and (0, 1, 1)?

Expand along the first row: 2·(3·1 − 2·1) + 1·(1·1 − 3·0) = 2·1 + 1 = 3.

Answer: `3`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** A parameter that makes the matrix singular. Band: late.

Prompt: Find k so that the determinant of [[1, 2], [3, k]] is 0.

Work: k − 6 = 0, so k = 6. This is the singular case. It is not an inverse problem.

Answer: `6`

Tolerance: 0

formatHint: `Enter an integer.`

### The 2×2 inverse

The generator resamples until the determinant is not zero, except for the explicit yes/no item. A full inverse goes on the integer grid only when the determinant is 1 or −1. When the determinant is 2 or −2, ask for one fraction or for the integer matrix M in A⁻¹ = (1/det) M.

**Type.** Invertible or not. Band: early. Choice.

Prompt: Is the matrix with rows (2, 4) and (3, 6) invertible?

The determinant is 12 − 12 = 0.

formatHint: `Enter yes (y) or no (n).`

Choice: correct token `no`, letter n. Option `yes`, letter y.

**Type.** Inverse with determinant 1. Band: early.

Prompt: A has rows (2, 1) and (5, 3). Enter A inverse. First type the shape 2x2.

The determinant is 6 − 5 = 1. The inverse is [[3, −1], [−5, 2]]. Check: the product is the identity.

`matrix`: `[[3, -1], [-5, 2]]`

Tolerance: 0

formatHint: `Type 2x2, then enter each integer in the grid.`

**Type.** One fraction entry when the determinant is −2. Band: mid.

Prompt: A has rows (4, 2) and (3, 1). The determinant is −2. What is the row-2, column-1 entry of A inverse?

A⁻¹ = (−1/2) · [[1, −2], [−3, 4]] = [[−1/2, 1], [3/2, −2]]. The asked entry is 3/2.

Answer: `3/2`

Tolerance: 0

formatHint: `Enter an integer or a fraction such as 3/4.`

**Type.** The integer adjugate, same matrix. Band: mid.

Prompt: For that same A, A inverse equals (1/det) times an integer matrix M. Enter M as a 2×2 grid.

M is [[1, −2], [−3, 4]].

`matrix`: `[[1, -2], [-3, 4]]`

Tolerance: 0

formatHint: `Type 2x2, then enter each integer in the grid.`

Generator note: early inverses use determinant ±1. Mid inverses may use determinant ±2, and then only as one fraction or as M. Do not ask for a grid of halves. Keep |det| at most 4.

### Row reduction

RREF is unique, so the grid match is exact. Build the system from an integer solution, or check the reduced matrix by hand, and reject any system whose reduced form is not all integers.

**Type.** Unique solution. Band: mid.

Prompt: Enter the reduced row echelon form of the augmented matrix for x + 2y = 5 and 3x + 4y = 11. The shape is 2x3.

Work: y = 2 and x = 1. The reduced matrix is [[1, 0, 1], [0, 1, 2]].

`matrix`: `[[1, 0, 1], [0, 1, 2]]`

Tolerance: 0

formatHint: `Type 2x3, then enter each integer in the grid.`

**Type.** An inconsistent system. Band: mid.

Prompt: Enter the reduced row echelon form of the matrix with rows (1, 2, 3) and (2, 4, 7). The shape is 2x3.

Subtract twice the first row from the second: (0, 0, 1). Clear the first row's last entry: (1, 2, 0). The reduced matrix is [[1, 2, 0], [0, 0, 1]]. The last row says 0 = 1, so there is no solution. The asked answer is the matrix, not the word "none".

`matrix`: `[[1, 2, 0], [0, 0, 1]]`

Tolerance: 0

formatHint: `Type 2x3, then enter each integer in the grid.`

**Type.** Three equations. Band: late.

Prompt: Enter the reduced row echelon form of the augmented matrix for x + y + z = 6, 2x + y − z = 1, and x − y + z = 2. The shape is 3x4.

The solution is x = 1, y = 2, z = 3. The reduced matrix is [[1, 0, 0, 1], [0, 1, 0, 2], [0, 0, 1, 3]].

`matrix`: `[[1, 0, 0, 1], [0, 1, 0, 2], [0, 0, 1, 3]]`

Tolerance: 0

formatHint: `Type 3x4, then enter each integer in the grid.`

### Null space

The graded answer is a basis of the solution set of Ax = 0. The prompt names the variables it fixes, such as "set y = 1" or "set z = 1". It does not say "the free variable", because a player who pivots differently may choose another column. Choose the named value that keeps the basis entries integers. Scaling so the first nonzero entry is 1 can turn an integer vector such as (−2, 1, 1) into (1, −1/2, −1/2), so the generator does not use that normalization.

Any nonzero multiple of a one-dimensional basis is the same line. Both `[-1, 2]` and `[1, -2]` pass once the grader divides by the first nonzero entry. Named-variable prompts ("set y = 1") and open prompts ("any nonzero vector") both use `upTo: "nonzero-scale"`. A plane basis uses `upTo: "same-span"`. The zero vector is always wrong.

**Type.** A basis of a line in the plane. Band: mid. Unique.

Prompt: A has rows (1, 2) and (2, 4). Find a basis of the null space. Set y = 1. Enter x, y.

Work: x + 2y = 0, so x = −2. The basis vector is (−2, 1).

Answer: `-2, 1`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in the order asked.`

The same line, up to nonzero scale, also accepts `(2, -1)`. The `nonzero-scale` check accepts that form.

Companion, still unique: how many vectors are in that basis? Answer `1`.

**Type.** A basis of a line in R^3. Band: mid. Unique.

Prompt: A has rows (1, 0, 2) and (0, 1, −1). Find a basis of the null space of A. Set z = 1. Enter x, y, z.

Work: x + 2z = 0 and y − z = 0, so x = −2 and y = 1.

Answer: `-2, 1, 1`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in the order asked.`

Up to scale, the reference is `(-2, 1, 1)`.

**Type.** Another line, with the pivot columns named. Band: late. Unique.

Prompt: A has rows (1, 1, 1) and (1, 2, 3). Find a basis of the null space. Set z = 1. Enter x, y, z.

Work: from the two rows, y = −2 and x = 1. Both rows dot (1, −2, 1) to 0.

Answer: `1, -2, 1`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in the order asked.`

**Type.** A basis of a plane. Band: late. Unique.

Prompt: A has rows (1, 2, −1) and (2, 4, −2). The null space is a plane. Enter a basis of two vectors. For the first, set y = 1 and z = 0. For the second, set y = 0 and z = 1. Enter x1, y1, z1, x2, y2, z2.

The equation is x + 2y − z = 0. The first vector is (−2, 1, 0). The second is (1, 0, 1).

Answer: `-2, 1, 0, 1, 0, 1`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in the order asked.`

A future same-span check accepts those two vectors in either order, and any other basis of the same plane. Until then, the prompt's order is the answer.

Companion: how many vectors are in a basis? The rows are multiples, so the rank is 1 and the nullity is 2. Answer `2`.

### Eigenvalues of a 2×2

Lists of two eigenvalues are entered smallest first, so the order is unique.

**Type.** Read a triangular matrix. Band: early.

Prompt: What are the eigenvalues of the matrix with rows (3, 5) and (0, −1)? Enter the smaller one first.

They are the diagonal entries, −1 and 3.

Answer: `-1, 3`

Tolerance: 0

formatHint: `Enter the eigenvalues, smallest first.`

**Type.** Characteristic polynomial. Band: mid.

Use det(A − λI). For a 2×2 matrix that determinant is λ² − (trace)λ + det(A). The prompt asks for it as λ² + bλ + c, so b is the negative of the trace.

Prompt: A has rows (−1, 3) and (−6, 8). Write det(A − λI) as λ² + bλ + c. Enter b, c.

The trace is 7 and the determinant is 10, so the polynomial is λ² − 7λ + 10. Then b = −7 and c = 10.

Answer: `-7, 10`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in the order asked.`

**Type.** The roots. Band: mid.

Prompt: What are the eigenvalues of that same matrix? Enter the smaller one first.

λ² − 7λ + 10 = (λ − 2)(λ − 5).

Answer: `2, 5`

Tolerance: 0

formatHint: `Enter the eigenvalues, smallest first.`

**Type.** One eigenvector, up to scale. Band: late. Needs the future parallel check.

Prompt: For that same matrix, give any nonzero eigenvector for eigenvalue 5.

Reference: `(1, 2)`. Also correct: `(2, 4)`. Check: A times (1, 2) is (5, 10).

Unique fallback: the eigenvector whose first entry is 1 is (1, a). What is a? Answer `2`.

Generator note: pick two different integers p and q and an integer matrix P with determinant ±1. Then A = P diag(p, q) P⁻¹ has integer entries and eigenvalues p and q. One such formula, with P = [[1, 1], [1, 2]], is A = [[2p − q, q − p], [2p − 2q, 2q − p]]. The pair p = 2, q = 5 gives the matrix above. Reject p = q when the item asks for two distinct eigenvalues.

## Difficulty ramp

| Band | Solved count on this tier | Draws from |
| --- | --- | --- |
| Early | 0–7 | About half the draws are the four shipped types. The new early items are one product entry, a triangular 3×3 determinant, the invertible-or-not choice, a determinant-±1 inverse, and a triangular eigenvalue list. |
| Mid | 8–19 | A full 2×2 product, a cofactor 3×3 determinant, one fraction of an inverse or the integer adjugate, a 2×3 reduced matrix, a one-vector null-space basis with a named variable fixed, the characteristic polynomial, and the two eigenvalues. |
| Late | 20 and above | A 3×3 product, the shape of BA, the value of k that makes a determinant 0, a 3×4 reduced matrix, a two-vector null-space basis, and one eigenvector. |

**Implementation note.** Selecting a band requires `progress.solved` for `linear-algebra`. `makeProblem` does not take that count yet. Do not put a fraction into the matrix grid.

## Progression fit

Same gate as today. Level 10 opens under the existing rules. Each correct answer, including these new types, adds 51,200 and one solve on `linear-algebra`. Each wrong answer subtracts 51,200. Multivariable calculus still opens after 22 correct answers on this tier and the existing score bar. No later tier's point value changes.

## Non-overlap

- Not an orthogonal complement, not Gram-Schmidt, and not "which statement is rank-nullity." Those are level 15.
- Not "is this symmetric matrix orthogonally diagonalizable." Level 15 owns the spectral theorem. This tier stops at the eigenvalues and one eigenvector of a 2×2.
- Not a matrix derivative, a Jacobian, or x^T A x. Those are matrix calculus.
- The shipped 2×2 determinant, dot product, matrix-vector product, and vector sum stay. They are not replaced by the new types.

## Later visuals

The existing `matrix` picture covers every item. An augmented matrix can use that same picture, with the caption "augmented". No new visual kind.
