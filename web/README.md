# MathBlitz (browser)

This file is for developers and contains spoilers. Players should start with the [root README](../README.md).

The game starts as a plain black terminal prompt. You pick addition, subtraction, multiplication, or division and a number of digits. Harder topics unlock only after you have solved enough of the topic before them, and each one is worth more than the last.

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

- Arithmetic scores +100. Each later topic is worth double the one before it, and a wrong answer costs the same amount on that topic. Input that isn't an answer (empty, a malformed number, an unlisted choice, or an incomplete matrix) does not change the score.
- A topic stays locked until two things are true: your best score has reached its bar, and you have enough correct answers on the topic just before it. Six correct arithmetic answers open Roots & Exponents. The music can start on the third. Six correct roots answers open Pre-algebra, and each topic after that asks for two more than the one before it. Topics stay unlocked if the current score drops. The first time one opens, a chime plays and you're asked whether to jump straight into it (Y or N). Grinding arithmetic cannot open Algebra 1 or anything after it.
- At the menu, 1–4 are the four operations. 5–17 are the later topics once they unlock. Q quits. RESET twice clears the saved score.
- Arithmetic (topics 1–4) explains Enter and B after the first two correct answers. After that, Enter grades the answer and moves straight to the next problem. A wrong answer stays on that problem, shakes it, and shows "try again" for a moment. B on an answer returns to the menu. An unlock asks for Y or N; Enter alone does not choose.
- From topic 5 up there is no feedback text. A right answer glows green, plays a soft tone, and moves to the next problem. A wrong answer glows red and you try the same problem again. B or Esc on an empty answer returns to the menu. M on an empty answer mutes the sounds.
- Choice questions list their options as words with a short letter, for example "converges (C) or diverges (D)". You can type either the letter or the word.
- Vector and matrix answers ask for the shape first (`2,1`, `2x1`, or `2 1`, each side 1–4) and then open a bracketed grid. Arrow keys, Tab, and Backspace move between cells. Enter grades the grid. A wrong shape is a wrong answer.
- Division problems divide evenly. Arithmetic operands have exactly the number of digits you asked for (1–8, or 1–7 for multiplication).

## Topics

| Best score | Correct on the previous topic | Points | Topic | What you practice |
| --- | --- | --- | --- | --- |
| 0 | — | 100 | Arithmetic | Add, subtract, multiply, divide |
| 600 | 6 arithmetic | 200 | Roots & Exponents | Roots and integer powers |
| 1,800 | 6 roots | 400 | Pre-algebra | Evaluate, combine, one-step equations |
| 5,000 | 8 pre-algebra | 800 | Algebra 1 | Linear equations, slope, functions |
| 13,000 | 10 algebra 1 | 1,600 | Algebra 2 | Quadratics, logs, exponent rules |
| 32,200 | 12 algebra 2 | 3,200 | Geometry | Area, circles, right triangles |
| 77,000 | 14 geometry | 6,400 | Trigonometry | Special angles and ratios |
| 179,400 | 16 trigonometry | 12,800 | Pre-calculus | Sequences, composition, rates |
| 409,800 | 18 pre-calculus | 25,600 | Calculus | Derivatives, integrals, limits, and series |
| 921,800 | 20 calculus | 51,200 | Linear Algebra | Determinants, dot products, matrices |
| 2,048,200 | 22 linear algebra | 102,400 | Multivariable Calculus | Partials, gradients, limits, multiple integrals |
| 4,505,800 | 24 multivariable | 204,800 | Vector Calculus | Normals, divergence, curl, line integrals |
| 9,830,600 | 26 vector calculus | 409,600 | Differential Equations | First-order ODEs, roots, slope fields |
| 21,299,400 | 28 differential equations | 819,200 | Probability | Counting, conditional probability, expectation |

From topic 5 up, questions are typeset with KaTeX and each one has a figure that animates once and then holds still. The figures include plots, shapes, a unit circle, 3D vectors and matrices (three.js, loaded only when needed), surfaces, vector fields, slope fields, and distributions.

Score, best score, and correct answers per topic are stored in `localStorage` under `mathblitz.v1`. An older save keeps its score and starts the solve counts at zero, so skipped topics lock again until the topic before them is solved.

## Tests

From this folder, `npm test` runs Vitest against `tests/` at the repository root. `npm run typecheck` runs `tsc --noEmit`. The tests cover generators across seeds, grading (including choice and matrix answers), progression, keeping answers out of the figures, and a scan of every topic's TeX for formatting mistakes.

Pure modules, safe to import from those tests:

- `web/src/rng` — `mulberry32`
- `web/src/state/progression` — `TIERS`, `freshProgress`, `applyResult`, `unlockedTiers`, `highestUnlocked`
- `web/src/generators` — `makeProblem`, `validateArithmeticOptions`
- `web/src/check` — `gradeAnswer`, `normalize`, `parseShape`, `gradeMatrix`
