# Intermediate linear algebra

Strategy for a future Math Blitz subject. This file is the lesson design only. It does not add a tier, a generator, or a grader change.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `intermediate-linear-algebra` |
| Level | 15 |
| Title | Intermediate linear algebra |
| Summary line | Orthogonal complements, Gram-Schmidt, null spaces, and spectra. |
| Chain predecessor | Probability (level 14) |
| Chain successor | Convex optimization (level 16) |
| Points per correct answer | 1,638,400 |
| Clears to open the next tier | 32 |
| `minScore` to open this tier | 45,875,400 |

The summary line is the sentence `TOPIC_BASE` would store. Points and clear counts use the existing formulas and are not a new scoring system: `pointsFor(level) = 100 * 2^(level-1)`, and for level ≥ 2, `clearsToAdvance(level) = 4 + 2*(level-1)`. Appending this tier does not change the point value or the `minScore` of any current tier. It does give probability an outgoing gate that is unused while probability is last: 30 correct probability answers, because `clearsToAdvance(14) = 30` once a level 15 exists.

Conceptual prerequisites, separate from that chain gate: level-10 linear algebra (2×2 determinant, dot product, matrix times vector, vector addition) and algebra. Calculus is not required.

If the level-10 expansion in `linear-algebra-expansion.md` is adopted, 2×2 eigenvalues are computed there: the diagonal of a triangular matrix, the characteristic polynomial det(A − λI), and the two roots. This subject then starts at eigenvectors and the spectral theorem, and it does not ask for those roots again. If that expansion is not adopted, restore the characteristic-polynomial drill here. It is the "larger eigenvalue" example below, and this subject must not assume the player has seen an eigenvalue.

## How answers are graded

Use the current `Problem` shapes: one number, a list of numbers, a matrix (a column vector is n by 1), or a `ChoiceSpec`. No freeform proof.

Two kinds of item:

- **Unique.** The prompt fixes the scale or asks for a dimension, a rank, an eigenvalue, or one coordinate. Tolerance 0. These can ship on the current exact grader.
- **Up to nonzero scalar.** A direction: one Gram-Schmidt vector, one eigenvector, or a basis of a 1-dimensional null space. Any nonzero multiple of the reference is correct. Both `[-1, 2]` and `[1, -2]` pass for the same line. The zero vector is wrong. `check.ts` does this for problems flagged `upTo: "nonzero-scale"`: it divides the player's vector and the reference by their first nonzero entries and compares them. A named scale ("first nonzero entry is 1") is unique, and a nonzero multiple of it is also accepted. A basis of dimension 2 or more uses `upTo: "same-span"`: correct when the given vectors are independent, there are as many as in the reference, and `rank([reference | given]) = rank(reference)`. See README, "Answers that are unique only up to scale".

`formatHint` strings already in the game:

- `Enter an integer.`
- `Enter an integer or a fraction such as 3/4.`
- `Enter integers separated by a comma, in the order asked.`

Choice prompts add their own hint, for example `Enter columns (c) or rows (r).`

## Topic progression

1. Orthogonal complement in R^2 and R^3, then the dimension formula for a sum, then a direct-sum yes/no.
2. Gram-Schmidt on two vectors, then on three.
3. Nullity and a 1-dimensional null space, then rank-nullity as a number and as a "which statement follows" choice.
4. A linear functional as a dot product with one vector, then evaluation, then the fact that every linear functional sends 0 to 0.
5. An eigenvector of a 2×2 whose eigenvalues are given, then the spectral theorem for a small real symmetric matrix (orthogonal eigenvectors, diagonal entries in that basis). The characteristic-polynomial drill below is the restore path for when level 10 does not teach eigenvalues.

## Question types and examples

### Orthogonal complement and direct sum

**Type.** Basis of an orthogonal complement, with the scale fixed so the current grader can mark it. Band: early.

Prompt: In R^2, U is the span of (1, 2). Give the basis vector of the orthogonal complement whose first entry is 1.

(2, −1) is orthogonal to (1, 2). Dividing by its first entry fixes the scale at (1, −1/2).

Answer: `1, -1/2`

Tolerance: 0

formatHint: `Enter numbers separated by a comma. Fractions such as -1/2 are allowed.`

**Type.** Same direction, up to nonzero scalar. Band: early. Needs the future parallel check.

Prompt: In R^2, U is the span of (1, 2). Give any nonzero vector orthogonal to U.

Reference: `(2, -1)`. Also correct: `(1, -1/2)`, `(-2, 1)`.

**Type.** Dimension of an intersection. Band: early. Unique integer.

Prompt: U is the span of (1, 0, 0) and W is the span of (0, 1, 0). What is the dimension of U ∩ W?

Answer: `0`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Sum that is not direct, because one generator is already in the other span. Band: mid.

Let U be the span of (1, 1, 0) and (0, 1, 1). Let W be the span of (1, 0, -1). Then (1, 0, -1) = (1, 1, 0) − (0, 1, 1), so W sits inside U, the intersection has dimension 1, and the sum has dimension 2.

Prompt: Using those spans, what is the dimension of U ∩ W?

Answer: `1`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Dimension formula, then a direct-sum choice. Band: mid. The choice is the proof-flavored item. The player does not write a proof.

Prompt: dim U = 2, dim W = 2, and dim(U ∩ W) = 1, inside a 3-dimensional space. What is dim(U + W)?

Answer: `3`

Tolerance: 0

formatHint: `Enter an integer.`

The identity used is dim(U + W) = dim U + dim W − dim(U ∩ W) = 3. A follow-up choice on the same numbers:

Prompt: On those dimensions, is the sum a direct sum?

formatHint: `Enter yes (y) or no (n).`

Choice: correct token `no`. Options: `yes` (letter y), `no` (letter n). Reason the player is not asked to type: a direct sum needs intersection {0}.

**Type.** Which statement follows. Band: late. Choice only.

Prompt: U and W are subspaces of V, U ∩ W = {0}, and dim U + dim W = dim V. Which follows?

formatHint: `Enter direct (d), equal (e), or zero (z).`

Choice: correct token `direct`, letter d, label "V is the direct sum of U and W". Other options: token `equal`, letter e, label "U equals W"; token `zero`, letter z, label "U or W is {0}".

### Gram-Schmidt

Unnormalized Gram-Schmidt: u1 = v1, and each later vector is the input minus its projections onto the vectors already built. Do not ask the player to normalize unless the prompt says so.

**Type.** Second coordinate after a fixed scale. Band: mid. Unique under the current grader.

Start with (1, 1, 1), then (1, 0, 1).

u1 = (1, 1, 1). The dot product with the second vector is 2 and the squared length is 3, so the projection is (2/3, 2/3, 2/3). The orthogonal vector is (1/3, −2/3, 1/3), which is the same direction as (1, −2, 1).

Prompt: Apply Gram-Schmidt to (1, 1, 1) then (1, 0, 1). Take the second orthogonal vector and scale it so its first nonzero entry is 1. What is the second coordinate?

Answer: `-2`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** The same vector, up to nonzero scalar. Band: mid. Future parallel check.

Prompt: Apply Gram-Schmidt to (1, 1, 1) then (1, 0, 1). Enter the second orthogonal vector, any nonzero scale.

Reference: `(1, -2, 1)`. Also correct: `(1/3, -2/3, 1/3)`.

**Type.** A coordinate from three vectors. Band: late. Unique.

Start with (1, 1, 0), then (1, 0, 1), then (0, 1, 1).

u1 = (1, 1, 0). u2 = (1/2, −1/2, 1). u3 = (−2/3, 2/3, 2/3).

Prompt: Apply Gram-Schmidt in that order. Scale the third orthogonal vector so its first nonzero entry is 1. What is the third coordinate?

Dividing (−2/3, 2/3, 2/3) by −2/3 gives (1, −1, −1). The third coordinate is −1.

Answer: `-1`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** That third direction, up to nonzero scalar. Band: late. Future parallel check.

Reference: `(-2, 2, 2)`, or equivalently `(1, -1, -1)`.

### Null space and rank-nullity

**Type.** Nullity of a rank-1 matrix with three columns. Band: mid. Unique integer. This is the 2-dimensional null-space case, so a single vector is not a full answer. Ask for the count, or ask for one vector after the prompt fixes both free variables.

The rows (1, 2, 3) and (2, 4, 6) are multiples, so the rank is 1. Rank-nullity: nullity = 3 − 1 = 2.

Prompt: A matrix has rows (1, 2, 3) and (2, 4, 6). How many vectors are in a basis of its null space?

Answer: `2`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** One null vector with the free variables fixed. Band: mid. Unique list. It is one vector of a 2-dimensional space, not a basis by itself.

Prompt: Solve x + 2y + 3z = 0 with y = 1 and z = 0. Enter x, y, z.

Answer: `-2, 1, 0`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in the order asked.`

**Type.** A 1-dimensional null space, up to nonzero scalar. Band: late. Future parallel check.

Rows (1, 0, 1), (0, 1, 1), and (1, 1, 2). The third row is the sum of the first two, so the rank is 2 and the nullity is 1. The null space is multiples of (−1, −1, 1).

Prompt: Give any nonzero vector in that null space.

Reference: `(-1, -1, 1)`. Also correct: `(1, 1, -1)`.

The unique companion, safe on today's grader:

Prompt: For that same matrix, what is the nullity?

Answer: `1`

**Type.** Which statement is rank-nullity. Band: late. Choice. This is the proof-flavored item.

Prompt: For an m by n matrix, which quantity equals rank plus nullity?

formatHint: `Enter columns (c), rows (r), or pivots (p).`

Choice: correct token `columns`, letter c. Other options: `rows` (letter r), `pivots` (letter p). Rank plus nullity equals the number of columns, not the number of pivots (that is the rank) and not the number of rows.

### Linear functionals

A linear functional on R^n is dot product with one fixed vector. The player finds that vector or evaluates it. Do not ask for a bare dot product of two vectors that are both given with no functional language. Level 10 already does that.

**Type.** Recover the vector. Band: early.

Prompt: f is linear on R^3, f(1, 0, 0) = 2, f(0, 1, 0) = −1, and f(0, 0, 1) = 4. Enter the vector c such that f(x) = c · x.

Answer: `2, -1, 4`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in the order asked.`

**Type.** Evaluate off the basis. Band: mid.

Prompt: With that same f, what is f(3, 1, 2)?

Answer: `13`

Work: 2·3 + (−1)·1 + 4·2 = 13.

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** What must be true. Band: late. Choice.

Prompt: f is linear and someone claims f(0, 0, 0) = 5. Which follows?

formatHint: `Enter impossible (i) or zero (z).`

Choice: correct token `impossible`, letter i, label "no linear functional does that". The other option, token `zero`, letter z, label "f is the zero functional", is the trap. Linearity forces f(0) = 0, so the claim cannot happen. The player is not asked to prove it.

### Spectral theorem

Teach eigenvectors and the spectral theorem in this block. The next example is the characteristic-polynomial drill. Use it only when the level-10 expansion is not adopted. When that expansion is adopted, skip this example and start at the eigenvector coordinate.

**Type.** Larger eigenvalue from the characteristic polynomial. Restore path only. Band: mid. Unique.

Matrix [[2, 1], [1, 2]]. The characteristic polynomial is (2 − λ)^2 − 1 = λ^2 − 4λ + 3 = (λ − 1)(λ − 3).

Prompt: What is the larger eigenvalue of [[2, 1], [1, 2]]?

Answer: `3`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Eigenvector coordinate with the scale fixed. Band: mid. Unique.

Prompt: For eigenvalue 1 of that matrix, the eigenvector with first entry 1 is (1, a). What is a?

Answer: `-1`

Check: (2 − 1)·1 + a = 0, so a = −1. The other eigenvalue, 3, has eigenvector (1, 1).

**Type.** Eigenvector up to nonzero scalar. Band: mid. Future parallel check.

Prompt: Give any nonzero eigenvector of [[2, 1], [1, 2]] for eigenvalue 3.

Reference: `(1, 1)`. Also correct: `(2, 2)`, `(-1, -1)`.

**Type.** Orthogonality the spectral theorem promises, asked as a number the player computes from eigenvectors the prompt already gives. Band: late. This is not a level-10 "dot these two vectors" drill: the prompt names them as eigenvectors of a symmetric matrix and asks for the dot product that the theorem says is zero.

Prompt: (1, 1) and (1, −1) are eigenvectors of the symmetric matrix [[2, 1], [1, 2]]. What is their dot product?

Answer: `0`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Trace check. Band: late. The sum of the eigenvalues equals the trace.

Prompt: A real symmetric matrix has eigenvalues 4, −1, and 2. What is its trace?

Answer: `5`

**Type.** The theorem as a choice. Band: late.

Prompt: Which statement is the spectral theorem for a real symmetric matrix?

formatHint: `Enter orthogonal (o), singular (s), or complex (c).`

Choice: correct token `orthogonal`, letter o, label "it has an orthonormal basis of real eigenvectors". Other options: token `singular`, letter s, label "it is always singular"; token `complex`, letter c, label "its eigenvalues need not be real".

## Difficulty ramp

Bands use how many correct answers the player already has on this tier (`progress.solved` for this id).

| Band | Solved count | Draws from |
| --- | --- | --- |
| Early | 0–7 | Orthogonal line in R^2, an obvious intersection dimension, recover a functional from the standard basis, the direct-sum choice only when the intersection is zero and the picture is small. |
| Mid | 8–19 | One Gram-Schmidt coordinate, nullity of the rank-1 two-row matrix, one scaled eigenvector coordinate, evaluate a functional off the basis. The integer-eigenvalue drill returns to this band only if the level-10 expansion is not adopted. |
| Late | 20 and above | Three-vector Gram-Schmidt, the rank-2 3×3 null direction, rank-nullity and spectral-theorem choices, the trace-of-eigenvalues check. |

About one item in five in the mid and late bands is a choice. The rest are numbers or short vectors. Wrong-answer traps on choices are the nearby false theorem, not a random word.

**Implementation note.** `makeProblem(tierId, rng)` does not receive the solved count today. A later generator passes `progress.solved` for this tier, or an optional argument, and weights the band. This document does not change that function. Until the argument exists, an implementer should not pretend the bands are live.

## Progression fit

`tierIsOpen` stays as it is. This tier opens when probability is open, the player has at least 30 correct probability answers, and `highWater` is at least 45,875,400. A correct answer here adds 1,638,400 to the score and adds 1 to this tier's solved count. A wrong answer subtracts 1,638,400 and does not add a solve. After 32 correct answers on this tier, convex optimization may open, and only if `highWater` has also reached that next tier's `minScore` (98,304,200). `withFullUnlock` would include this id once it sits in `TOPIC_BASE`. This task does not put it there.

Intro linear algebra stays level 10. Its four templates (determinant, dot product, matrix-vector, vector add) are not repeated as the question. A dot product may appear inside Gram-Schmidt or as the spectral orthogonality check above, where the prompt is about the theorem.

## Non-overlap

- Not a 2×2 determinant, a bare dot product, a matrix-vector product, or a vector sum.
- Not partial derivatives, gradients of x^2 + y^2, or the multivariable second-derivative test.
- Not a matrix derivative. Those belong to matrix calculus.
- When the level-10 expansion is adopted, do not ask for the roots of a 2×2 characteristic polynomial. That computation lives there. This subject still asks for an eigenvector, the orthogonality check, and the spectral-theorem choice. If the expansion is dropped, restore the larger-eigenvalue example in this file. No Jordan blocks, no complex eigenvalues, no proofs the player must type.

## Later visuals

Optional, and only existing kinds: `matrix` for the symmetric matrix, `vectors` when the prompt shows two spanning vectors. The answer is never read off the picture.
