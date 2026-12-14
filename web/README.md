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
| `?streak=200` | Dev server only. Jump the streak counter to that count so a phase can be previewed. Add `&gen=3` to force a later visual generation. Nothing is saved. |
| `?steady=300` | Dev server only. Jump momentum, not the streak, so later rings can be previewed. Nothing is saved. |

## Rules

- Arithmetic scores +100. Each later topic is worth double the one before it, and a wrong answer costs the same amount on that topic. Input that isn't an answer (empty, a malformed number, an unlisted choice, or an incomplete matrix) does not change the score.
- A topic stays locked until two things are true: your best score has reached its bar, and you have enough correct answers on the topic just before it. Fifty correct arithmetic answers open Roots & Exponents. The music can start on the third. Six correct roots answers open Pre-algebra, and each topic after that asks for two more than the one before it. Topics stay unlocked if the current score drops. The first time one opens, a chime plays and you're asked whether to jump straight into it (Y or N). Grinding arithmetic cannot open Algebra 1 or anything after it.
- At the menu, 1–4 are the four operations. 5–17 are the later topics once they unlock. Q quits. RESET twice clears the saved score.
- Arithmetic (topics 1–4) explains Enter and B after the first two correct answers. After that, Enter grades the answer and moves straight to the next problem. A wrong answer stays on that problem, shakes it, and shows "try again" for a moment. B on an answer returns to the menu. An unlock asks for Y or N; Enter alone does not choose.
- From topic 5 up there is no feedback text. A right answer glows green, plays a soft tone, and moves to the next problem. A wrong answer glows red and you try the same problem again. B or Esc on an empty answer returns to the menu. M on an empty answer mutes the sounds.
- On the 35th correct answer since you last left the menu (or loaded the page), the music fades and the whole screen, score and corners included, falls into a single point at the centre over 4 s, like flat space sinking into a gravity well. It does not spin. Content is pulled in on gently curved paths and stretched toward the centre as it goes, and the fall speeds up until the last moment. Safari gets a plain smooth shrink without the warp. A card then reads "Congrats, you did 35 problems." "I'm done" returns to the menu. "What are you doing? Don't take it away" plays the fall in reverse in 2 s and play continues where it was, with the same music. Pick with the mouse, arrow keys and Enter, or 1 and 2. It happens once per browser: after it has played, a normal visit never shows it again. `?new=1` and `?test=1` start with it ready to play, without changing the saved record. Going back to the menu starts the count of 35 again. If that answer also unlocks a topic, the unlock question comes first. With reduced motion turned on, the screen fades instead of collapsing. The pause does not count as a stall, so your steady run, the rings and the music's pace carry on exactly where they were.
- Arithmetic problems use a larger terminal font (about 22-26 px, depending on screen width), and the answer you type, the prompt and the cursor are the same size (`--problem-size` in `style.css`). Steady right answers at a good pace light up rings behind the problem. Two rings appear first, a third after 42 steady answers on medium, a fourth after 84 and a fifth after 126 (easy needs 20% fewer, hard 10% more). Rings 4 and 5 each spin opposite to the ring inside them. The fifth is a plain circle with small branching marks on its edge. The rings squeeze closer together as new ones arrive, so all five stay on screen. A miss steps the run back about one stage. After about two seconds without an answer the run eases backward, fast at first and then tapering, and one pause cannot unwind it back to the start. In test mode the run climbs faster and does not go backward.
- Choice questions list their options as words with a short letter, for example "converges (C) or diverges (D)". You can type either the letter or the word.
- Vector and matrix answers ask for the shape first (`2,1`, `2x1`, or `2 1`, each side 1–4) and then open a bracketed grid. Arrow keys, Tab, and Backspace move between cells. Enter grades the grid. A wrong shape is a wrong answer.
- Exact answers accept `√` or `sqrt` (also `root`) and `π` or `pi`. A root applies to the next factor, so `√3/2` is √3 ÷ 2 and `√(3/2)` is the root of 3/2. Parentheses that only wrap a number, such as `sqrt(3)/2` or `(3)`, change nothing.
- Division problems divide evenly.

## Touch keypad

On a phone or tablet the game docks a keypad at the bottom of the screen instead of opening the system keyboard. Touch mode starts when the main pointer is coarse and no fine pointer (mouse or trackpad) is attached. A key press on a hardware keyboard switches back to plain typing, and the next touch brings the keypad back. Both modes write into the same answer line, so a tapped answer is graded exactly like a typed one.

- The keys follow the screen. The menu has digits, Q and RESET. Arithmetic has only digits, backspace, a wide Enter and a small menu key, plus − on subtraction because its answers can be negative. It never shows ., /, √ or π. Exponent-rule problems and Roots & Exponents use the same plain pad (√ appears only when the answer is typed as a root). Trigonometry adds √, π, and parentheses. Other topics add √ or π when the problem's answer can use them. Choice questions get one key per option, vectors and matrices get the shape and cell keys, and answer screens have a menu key in place of B or Esc.
- √ writes only the root sign, so √, 3, /, 2 gives √3/2. Use the ( key for a longer radicand: √, (, 3, /, 2, ) gives √(3/2). π writes π, so 2, 0, π gives 20π. While a root is typed, a preview above the answer draws a bar over its radicand.
- On a phone the music plays even with the ringer switch on silent. The first key tap starts it. Phones get their own quieter mix with the low end cut at 180 Hz, because small speakers and earbuds rattle on the low drone. Desktop audio is unchanged.
- On a phone the canvases paint at 1x with no shadow blur, and the background evolutions use the same 24-second fade-in and the same answer counts as on a computer. Ring streaks are timed for tapping, which is slower than a keyboard. The background animation follows the device's Reduce Motion setting: with it on (iPhone: Settings > Accessibility > Motion), the rings, gyroscope and bubbles hold still on every device.
- The answer line, the preview, and the choice buttons always sit above the keypad. The keypad's height is published as `--keypad-h` in `style.css`. On a phone turned sideways (short landscape), the keypad moves to a column on the right so the problem and figure keep the full height. Wide Pre-algebra pan labels shrink to fit, and the problem area never scrolls sideways. Arithmetic operands have exactly the number of digits you asked for (1–8, or 1–7 for multiplication).

## Topics

| Best score | Correct on the previous topic | Points | Topic | What you practice |
| --- | --- | --- | --- | --- |
| 0 | — | 100 | Arithmetic | Add, subtract, multiply, divide |
| 5,000 | 50 arithmetic | 200 | Roots & Exponents | Roots and integer powers |
| 6,200 | 6 roots | 400 | Pre-algebra | Evaluate, combine, one-step equations |
| 9,400 | 8 pre-algebra | 800 | Algebra 1 | Linear equations, slope, functions |
| 17,400 | 10 algebra 1 | 1,600 | Algebra 2 | Quadratics, logs, exponent rules |
| 36,600 | 12 algebra 2 | 3,200 | Geometry | Area, circles, right triangles |
| 81,400 | 14 geometry | 6,400 | Trigonometry | Special angles and ratios |
| 183,800 | 16 trigonometry | 12,800 | Pre-calculus | Sequences, composition, rates |
| 414,200 | 18 pre-calculus | 25,600 | Calculus | Derivatives, integrals, limits, and series |
| 926,200 | 20 calculus | 51,200 | Linear Algebra | Determinants, dot products, matrices |
| 2,052,600 | 22 linear algebra | 102,400 | Multivariable Calculus | Partials, gradients, limits, multiple integrals |
| 4,510,200 | 24 multivariable | 204,800 | Vector Calculus | Normals, divergence, curl, line integrals |
| 9,835,000 | 26 vector calculus | 409,600 | Differential Equations | First-order ODEs, roots, slope fields |
| 21,303,800 | 28 differential equations | 819,200 | Probability | Counting, conditional probability, expectation |

From topic 5 up, questions are typeset with KaTeX and each one has a figure that animates once and then holds still. The figures include plots, shapes, a unit circle, 3D vectors and matrices (three.js, loaded only when needed), surfaces, vector fields, slope fields, and distributions.

Score, best score, and correct answers per topic are stored in `localStorage` under `mathblitz.v1`. An older save keeps its score and starts the solve counts at zero, so skipped topics lock again until the topic before them is solved.

## Scoreboard

The game stays a static GitHub Pages site. Scores go to Supabase only when `web/src/config/supabase.ts` has a project URL and anon key. Leave either one empty and play continues with no board. A hung or failed request gives up after four seconds and the board says "Scoreboard is quiet right now."

The name is kept in this browser under `mathblitz.player` (RESET does not clear it). The first visit asks once; Enter skips. `NAME` on the menu changes it. `BOARD` prints the top 10 as rank, name, score, and streak. A correct answer that raises your best score, or a run that raises your highest streak, is inserted. Test mode and a fresh unsaved run (`?new=1`) do not post.

Paste `web/supabase/schema.sql` into the Supabase SQL editor once. Re-run it when the board gains a column. It creates `public.scores` (username, score, streak, created_at) and a `leaderboard` view of each name's best score and highest streak. Row level security:

- `anon` and `authenticated` may `SELECT` every row.
- They may `INSERT` a row whose name is 1–24 characters (letters, numbers, spaces, `.`, `_`, `-`), whose score is between 0 and 1e12, and whose streak is between 0 and 1e6.
- They cannot `UPDATE` or `DELETE`. There is no policy for those, and the grants do not include them.
- `leaderboard` is `security_invoker`, so the select policy still applies.

The anon key is public in the page. The policies above are what keep the table to reads and new scores. There is no account, so anyone with that key can insert a score up to the cap, including one under another name. That is the tradeoff for play without sign-in. Updates and deletes stay closed. Swap the URL and key in `web/src/config/supabase.ts` only.

Nothing about a streak is on screen before 15 correct answers in a row. Then a large black count fades in under the score line and grows as the run continues. The digits stay black and show by a glow that heats in one continuous gradient: dark red, bright red, orange, yellow, yellowish-white, exact white at 100, then bluish-white at 120. Smoke curls around the number in soft wisps and gets wilder as the run climbs. At 100 the lightning is gone and tiny particles loop away from the digits and fade. Past 100 the smoke thins into a plasma of arcs and a soft corona. From 150 the field flares and throws off a wave. From 175 it slows, spins faster, and falls inward. Around 200 a dark core, a tilted disk, a thin ring, and the occasional jet take over. Toward 300 the disk tightens and the field warps, then it flashes and a new seeded look begins. The streak count does not reset. Later cycles keep changing shape, color, and motion, and each one leaves a star beside the number, up to eight. The word streak is ordinary text under the number, with no glow, and fades away after about five seconds. A miss dims the number, then it fades away. The score line and the sound control fade in over three seconds once two answers are right. The first momentum ring starts faint and gray, brightens, grows a slow pulse, then a sawtooth, then a glow, and only then does the second ring begin the same path. The third and fourth rings use a sine wave instead of the sawtooth. The fifth is a plain circle with small branches on the edge.

## Music

The Gleam track fades in after a few correct answers (see Rules). It is bright, major-key ambient trance at 80 BPM, split into six looping sections called evolutions. The first three are in C major and the last three in G major, so the later stages lift up a fifth. Each loop is 8 bars (24 s), has a soft synth pulse in 8th notes with an accent on each beat, and rises and falls inside itself, so it can repeat for as long as you stay at that stage. When your highest unlocked topic crosses the next threshold, the current loop plays to the end of its bar. Then a two-bar bridge leads into the next evolution. The bridge into glow carries the key change from C to G.

| Evolution | Key | Opens at topic level |
| --- | --- | --- |
| gleam | C major | 1 (Arithmetic) |
| lift | C major | 3 (Pre-algebra) |
| spire | C major | 6 (Geometry) |
| glow | G major | 8 (Pre-calculus) |
| crest | G major | 10 (Linear Algebra) |
| aurora | G major | 12 (Vector Calculus) |

If you jump several stages at once, only the bridge into the target plays. A score drop keeps the music where it is, and RESET returns it to gleam. Mute, a hidden tab, and the fade-in control the music the same way they control the sounds. Answering faster opens a filter on the loops and lifts them a little. If a file cannot load, the game falls back to the original synthesized bells and pad.

The tracks are `web/public/audio/evolutions/major/{gleam,lift,spire,glow,crest,aurora}.wav` and `major/bridge-1.wav` to `major/bridge-5.wav` (bridge *n* leads into evolution *n*). All are mono, 22050 Hz, 16-bit WAV. They are rendered from code, not recorded. The renderer checks that every note stays in its key. To change them, edit `tools/render_evolutions.py` and run it from the repository root. It needs Python 3 and numpy, and it rewrites only the `major/` files.

An earlier set in D dorian (drift, wake, current, depth, horizon and four bridges) is kept in `web/public/audio/evolutions/dorian/` and exported as `DORIAN_EVOLUTIONS`. The game does not play it yet. It is parked as a possible later evolution or a soundtrack choice.

```
python tools/render_evolutions.py
```

The renderer and `web/src/ui/evolutions.ts` must agree on BPM, loop length, and file names. The thresholds and scheduling live in `evolutions.ts`. `soundscape.ts` only loads and plays the files. Only the current loop and the next one are fetched. Streaming the tracks from a remote service (Mantice, issue #303) is a possible later step, and the evolution catalog is the place to swap in remote URLs.

### Music credits

The Gleam music was composed under Colin Skinner's direction (keys, mood, structure and feedback) and generated in code by `tools/render_evolutions.py`, which was written with AI assistance (Grok). The CC tracks **Skywave** and **Light the Lantern** were produced and written by **Colin Cartwright**; both are copyright-free. Colin Cartwright is not credited for Gleam. Gleam and the renderer are covered by this repository's MIT license, like the rest of the project. Skywave and Light the Lantern remain Colin Cartwright's copyright-free tracks. Please credit "Music from Math Blitz by Colin Skinner" for Gleam and Colin Cartwright as producer and writer for Skywave and Light the Lantern.

## Tests

From this folder, `npm test` runs Vitest against `tests/` at the repository root. `npm run typecheck` runs `tsc --noEmit`. The tests cover generators across seeds, grading (including choice and matrix answers), progression, keeping answers out of the figures, and a scan of every topic's TeX for formatting mistakes.

Pure modules, safe to import from those tests:

- `web/src/rng` — `mulberry32`
- `web/src/state/progression` — `TIERS`, `freshProgress`, `applyResult`, `unlockedTiers`, `highestUnlocked`
- `web/src/generators` — `makeProblem`, `validateArithmeticOptions`
- `web/src/check` — `gradeAnswer`, `normalize`, `parseShape`, `gradeMatrix`
- `web/src/ui/singularity` — `TEASE_AT`, `createTease`, `resetTease`, `noteCorrect`, `teaseKeepsPlaying`
- `web/src/ui/keypad` — `keyset`, `insertKey`, `radicalPieces` (`mountKeypad` needs a DOM)
- `web/src/ui/evolutions` — `EVOLUTIONS`, `DORIAN_EVOLUTIONS`, `evolutionIndexForLevel`, `scheduleEvolution`, `nextLoopBoundary`, `bridgeFile`, `evolutionAssetUrl`
