# Quantum Mechanics

Live Math Blitz subject. The generator is `web/src/generators/quantumMechanics.ts`.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `quantum-mechanics` |
| Level | 33 |
| Title | Quantum Mechanics |
| Summary line | State norms and probabilities, Pauli commutators, expectation values, energy eigenvalues, simple time evolution, and two-spin states. |
| Chain predecessor | Algebraic geometry (level 32) |
| Chain successor | Algebraic topology (level 34) |
| Points per correct answer | 429,496,729,600 |
| Clears to open the next tier | 68 |
| `minScore` to open this tier | 27,487,790,699,000 |

`pointsFor(33) = 100 * 2^32`. The gate is 66 correct algebraic-geometry answers and `highWater` at least 27,487,790,699,000. Algebraic topology opens after 68 correct answers on this tier. The points and the opening gate stay the same.

Algebraic geometry stays on plane curves. This subject is finite-dimensional matrix mechanics. There is no fractional level.

## Frame

Deterministic checks on vectors and 2×2 matrices. No proofs and no continuous Schrödinger equation.

In scope: the norm of a small integer vector and the probability of a basis state; the positive eigenvalue of a Pauli matrix and the coefficient in a Pauli or spin commutator; the expectation value of a diagonal observable; the eigenvalues of a 2×2 Hamiltonian; the probability after evolution under sigma x at a listed time; and probabilities for a product state, a Bell pair, or a partial measurement.

Out of scope: the continuous Schrödinger equation, position and momentum wavefunctions, Ito calculus, and any proof.

## How answers are graded

An integer, a fraction such as 1/2 or 9/25, or two integers smaller first. Tolerance 0.

`given[]` holds the same integers the prompt prints, in the order a test needs to recompute the answer. No card visual. The prompt states the rule for that item, and the player evaluates it.

## Topic progression

1. Norm of a 2-entry vector with an integer length, or the probability of one basis state. The last band uses three entries.
2. The positive eigenvalue of sigma x or sigma z. Then the coefficient c in a commutator. Spin one-half comes last.
3. Expectation value of a diagonal observable in a real state.
4. Eigenvalues of a diagonal Hamiltonian, then of an off-diagonal one, then of a symmetric one. Enter the smaller first.
5. Probability after evolution under sigma x. Time 0 or pi, then pi/2, then pi/4. hbar is 1.
6. Probability of a two-bit outcome for a product of basis states. Then an equal sum of 00 and 10. Then a Bell pair, a conditional measurement, or two equal superpositions.

## Question types and examples

### State

**Type.** Norm. Bands: early and middle.

Prompt: State. The vector is (3, 4). What is its norm?

Answer: `5`

**Type.** Probability. Band: last, and also earlier bands.

Prompt: State. The vector is (3, 4). What is the probability of basis state 1?

Work: 9/25.

Answer: `9/25`

### Pauli

**Type.** Eigenvalue. Band: early.

Prompt: Pauli. The matrix has rows (0, 1) and (1, 0). What is the positive eigenvalue?

Answer: `1`

**Type.** Commutator. Bands: middle and last.

Prompt: Pauli. The commutator of sigma x with sigma y equals c i times a Pauli matrix. What is c?

Answer: `2`

The reverse order gives -2. A matrix with itself gives 0. For spin operators the same coefficient is 1, -1, or 0. One half of sigma z has positive eigenvalue 1/2.

### Expectation

**Type.** Diagonal observable. Every band.

Prompt: Expectation. The state vector is (1, 1). The observable is diagonal with entries 1 and 3. What is the expectation value?

Work: (1 + 3) / 2 = 2.

Answer: `2`

### Energy

**Type.** Eigenvalues, smaller first. Every band.

Prompt: Energy. The Hamiltonian has rows (0, 2) and (2, 0). Enter the eigenvalues, smaller first.

Answer: `-2, 2`

### Evolution

**Type.** Probability. Every band.

Prompt: Evolution. The Hamiltonian is sigma x, hbar is 1, and the state starts in the first basis state. The time is pi/4. What is the probability of basis state 2?

Answer: `1/2`

Time 0 and time pi give 0 for the second basis state. Time pi/2 gives 1. The first basis state gets the rest.

### Spins

**Type.** Product and partial measurement. Every band.

Prompt: Spins. The first spin is 0 and the second spin is 1. What is the probability of measuring 01?

Answer: `1`

An equal sum of 00 and 11 gives probability 1/2 for 00 and for 11, and 0 for the other two outcomes. After the first qubit is measured, the second qubit matches it.
