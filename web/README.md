# MathBlitz (browser)

This file is for developers and contains spoilers. Players should start with the [root README](../README.md).

The game starts as a plain black terminal prompt. You pick addition, subtraction, multiplication, or division and a number of digits. As your best score climbs, harder topics unlock, and each one looks better than the last.

The original Python game stays in the repository root. This folder does not replace it.

## Play

```bash
cd web
npm install
npm run dev
```

Open the URL Vite prints. `npm run build` writes a static site to `web/dist`. `npm run preview` serves that build.

| Address | What it does |
| --- | --- |
| `/` | Normal play. Score and best are saved in this browser. |
| `/?new=1` | A fresh run from 0 that is not saved. Unlocks and the unlock moment still happen. |
| `?seed=1` | Add this to any address for a repeatable problem sequence. |

## Rules

- A correct answer scores +100. A wrong answer scores -100. Input that isn't an answer (empty, a malformed number, an unlisted choice, or an incomplete matrix) does not change the score.
- Topics unlock from your best score and stay unlocked if the current score drops. The first time you cross a threshold, a chime plays and you're asked whether to jump straight into the new topic (Y or N).
- At the menu, 1–4 are the four operations. 5–17 are the later topics once they unlock. Q quits. RESET twice clears the saved score.
- Arithmetic (topics 1–4) shows text feedback. Press Enter to continue or B for the menu.
- From topic 5 up there is no feedback text. A right answer glows green, plays a soft tone, and moves to the next problem. A wrong answer glows red and you try the same problem again. B or Esc on an empty answer returns to the menu. M on an empty answer mutes the sounds.
- Choice questions list their options as words with a short letter, for example "converges (C) or diverges (D)". You can type either the letter or the word.
- Vector and matrix answers ask for the shape first (`2,1`, `2x1`, or `2 1`, each side 1–4) and then open a bracketed grid. Arrow keys, Tab, and Backspace move between cells. Enter grades the grid. A wrong shape is a wrong answer.
- Division problems divide evenly. Arithmetic operands have exactly the number of digits you asked for (1–8, or 1–7 for multiplication).

## Topics

| Best score | Topic | What you practice |
| --- | --- | --- |
| 0 | Arithmetic | Add, subtract, multiply, divide |
| 400 | Roots & Exponents | Roots and integer powers |
| 800 | Pre-algebra | Evaluate, combine, one-step equations |
| 1300 | Algebra 1 | Linear equations, slope, functions |
| 1800 | Algebra 2 | Quadratics, logs, exponent rules |
| 2400 | Geometry | Area, circles, right triangles |
| 3000 | Trigonometry | Special angles and ratios |
| 3700 | Pre-calculus | Sequences, composition, rates |
| 4500 | Calculus | Derivatives, integrals, limits, and series |
| 5400 | Linear Algebra | Determinants, dot products, matrices |
| 6400 | Multivariable Calculus | Partials, gradients, limits, multiple integrals |
| 7500 | Vector Calculus | Normals, divergence, curl, line integrals |
| 8700 | Differential Equations | First-order ODEs, roots, slope fields |
| 10000 | Probability | Counting, conditional probability, expectation |

From topic 5 up, questions are typeset with KaTeX and each one has a figure that animates once and then holds still. The figures include plots, shapes, a unit circle, 3D vectors and matrices (three.js, loaded only when needed), surfaces, vector fields, slope fields, and distributions.

Score and best score are stored in `localStorage` under `mathblitz.v1`.

## Tests

From this folder, `npm test` runs Vitest against `tests/` at the repository root. `npm run typecheck` runs `tsc --noEmit`. The tests cover generators across seeds, grading (including choice and matrix answers), progression, keeping answers out of the figures, and a scan of every topic's TeX for formatting mistakes.

Pure modules, safe to import from those tests:

- `web/src/rng` — `mulberry32`
- `web/src/state/progression` — `TIERS`, `freshProgress`, `applyResult`, `unlockedTiers`, `highestUnlocked`
- `web/src/generators` — `makeProblem`, `validateArithmeticOptions`
- `web/src/check` — `gradeAnswer`, `normalize`, `parseShape`, `gradeMatrix`
