import "./style.css";
import { mountWelcomeArt } from "./art";
import { ARITHMETIC_GREETING, HINT_PI, HINT_ROOT } from "./generators/format";
import { gradeAnswer, gradeMatrix, parseShape } from "./check";
import {
  ADD_DIGIT_MAX,
  DIVIDEND_MAX,
  MUL_DIGIT_MAX,
  avoidRepeat,
  makeProblem,
  validateArithmeticOptions,
  type ArithmeticOptions,
  type Op,
} from "./generators";
import { mulberry32, type Rng } from "./rng";
import { evolutionIndexForLevel } from "./ui/evolutions";
import { applyResult, freshProgress, highestUnlocked, tierById, tierIsOpen, TIERS, unlockedTiers, withFullUnlock, type Progress, type Tier } from "./state/progression";
import { clearProgress, keepSavedProgress, loadProgress, loadSingularitySeen, markSingularitySeen, progressIsPersisted, saveProgress } from "./state/storage";
import type { Problem, TierId } from "./types";
import { isMuted, playUnlockChime, toggleMute } from "./ui/chime";
import { pauseAmbient, pinSteadyPreview, resumeAmbient, setAmbientSuckProgress, setMomentumLevel, syncAmbient, type MomentumLevel } from "./ui/motion";
import { freezePace, noteAnswer, paceNow, readMomentumClock, seekSteady, setPaceLoad, setPaceTesting, setPaceTouch, thawPace, tickPace, writeMomentumClock, type MomentumClock } from "./ui/pace";
import {
  createTease,
  noteCorrect,
  resetTease,
  makeSuckClock,
  suckBoxFit,
  SINGULARITY_SPIT_MS,
  SINGULARITY_SUCK_MS,
  teaseKeepsPlaying,
  type TeaseChoice,
  type TeaseState,
} from "./ui/singularity";
import {
  cutToSong,
  resumeSound,
  setBedSuspended,
  setMusicTrack,
  setSongProgress,
  setSound,
  setSoundMuted,
  warmSong,
} from "./ui/soundscape";
import {
  SONGS,
  audibleSongId,
  confirmSong,
  dismissPicker,
  initialPicker,
  musicUnlocked,
  openPicker,
  migrateSongId,
  previewSong,
  songById,
  type PickerState,
} from "./ui/music";
import { bindMusicCloud } from "./ui/music-cloud";
import { loadKatex, mountMath } from "./ui/tex";
import { dismissSystemKeyboard, isSystemKeyboardOpen, isTouchInput, mountKeypad, type KeysetInput } from "./ui/keypad";
import { phoneBalanceLines, renderVisual, showsBalance } from "./ui/visuals";
import { fetchTop, formatLeaderboard, loadPlayerName, normalizeName, rankScores, savePlayerName, shouldPostScore, submitHighScore } from "./scoreboard/client";
import { bestStreak, noteBestStreak } from "./scoreboard/username";
import { COSMOS_PATTERNS, COSMOS_STRUCTURES, cosmosAt, cosmosUnit } from "./ui/streak-cosmos";
import { bindStreakLens, lensBreath, lensSpin } from "./ui/streak-lens";
import { bindStreakSmoke } from "./ui/streak-smoke";
import {
  currentStreak,
  noteStreak,
  seekStreak,
  STREAK_SHOW_AT,
  STREAK_WORD_FADE_MS,
  STREAK_WORD_HOLD_MS,
  channelLuminance,
  lightWashCovers,
  resetStreak,
  streakHeat,
} from "./ui/streak";

const rng: Rng = createRng();
let progress: Progress = loadProgress();
let testMode = false;
/** ?new=1 is an unsaved run. It may show the suck again, and it must not write the saved latch. */
let freshRun = false;

const scroll = must<HTMLElement>("#scroll");
const stage = must<HTMLElement>("#stage");
const status = must<HTMLElement>("#status");
const streakEl = must<HTMLElement>("#streak");
const streakFx = must<HTMLElement>(".streak-fx");
const streakCountEl = must<HTMLElement>("#streak-count");
const streakWordEl = must<HTMLElement>("#streak-word");
const streakSmoke = bindStreakSmoke(must<HTMLCanvasElement>(".streak-smoke"));
const streakLensField = bindStreakLens(must<HTMLCanvasElement>(".streak-lens-field"));
const streakStars = [...streakEl.querySelectorAll<HTMLElement>(".streak-sky i")];
const streakPetals = [...streakEl.querySelectorAll<HTMLElement>(".streak-petals i")];
const streakMotes = [...streakEl.querySelectorAll<HTMLElement>(".streak-plasma span")];
const tierLabel = must<HTMLElement>("#tier-label");
const form = must<HTMLFormElement>("#composer");
const input = must<HTMLInputElement>("#cmd");
const shapeAsk = must<HTMLElement>("#shape-ask");
const answerGrid = must<HTMLElement>("#answer-grid");
const choicesHost = must<HTMLElement>("#choices");
const muteButton = must<HTMLButtonElement>("#mute");
const musicNote = must<HTMLButtonElement>("#music-note");
const musicModal = must<HTMLElement>("#music-modal");
const musicForm = must<HTMLFormElement>("#music-picker");
const musicSelect = must<HTMLSelectElement>("#music-song");
const musicCredit = must<HTMLElement>("#music-credit");
const musicCloud = bindMusicCloud(must<HTMLCanvasElement>(".music-cloud"));

/* Opacity is already 0. Arm the fade only after that first paint, so the
   sound control does not spend three seconds fading out on the welcome screen. */
requestAnimationFrame(() => {
  document.documentElement.classList.add("hud-live");
});

interface PlayContext {
  tierId: TierId;
  arithmetic?: ArithmeticOptions;
}

type LevelNext =
  | { kind: "digits"; op: Exclude<Op, "div"> }
  | { kind: "dividend" }
  | { kind: "play"; tierId: TierId };

type Phase =
  | { type: "welcome" }
  | { type: "menu" }
  | { type: "ask-level"; title: string; next: LevelNext }
  | { type: "ask-digits"; op: Exclude<Op, "div"> }
  | { type: "ask-dividend" }
  | { type: "ask-divisor"; dividendDigits: number }
  | { type: "answer"; problem: Problem; ctx: PlayContext }
  | { type: "feedback"; problem: Problem; ctx: PlayContext; correct: boolean }
  | { type: "secret"; tier: Tier; ctx: PlayContext }
  | { type: "confirm-reset" }
  | { type: "ask-name"; editing: boolean }
  | { type: "board" }
  | { type: "bye" };
type AnswerPhase = Extract<Phase, { type: "answer" }>;

const MUSIC_UNLOCK_KEY = "mathblitz.musicUnlock";
const SONG_KEY = "mathblitz.song";
const COACHED_KEY = "mathblitz.coached";

let phase: Phase = { type: "welcome" };
let picker: PickerState = initialPicker();
let momentumSnap: MomentumClock | null = null;
/** True until the browse buffer has been applied for the latest graded answer. */
let momentumBufferArmed = false;
let musicUnlockedSession = false;
/**
 * Correct answers counted for the song only.
 * Test mode climbs the rings four answers at a time, and `?steady=` can start
 * the rings late. Neither of those moves the song. One correct answer is one step.
 */
let songAnswers = 0;
/** Song id last sent to the speakers, so a demo is not restarted on every tick. */
let heardId = "gleam";
/** Enter on the first name prompt counts as an answer, so later menus do not ask again. */
let nameDecided = loadPlayerName() !== "";
let streakDimTimer = 0;
let streakLeaveTimer = 0;
let streakWordTimer = 0;
let streakVisible = false;
let streakGenPreview: number | undefined;
let hudText = "";
let glowLock = false;
let glowTimer = 0;
let tease: TeaseState = createTease(loadSingularitySeen());
/** The 35th correct is in hand. Secret Y/N, when it opened on that answer, runs first. */
let teaseDue = false;
let teaseAfterSecret = false;
let singularityLock = false;
let teaseChosen = false;
let teaseTimer = 0;
let teaseCard: HTMLElement | null = null;
let teaseResume: (() => void) | null = null;
let missTimer = 0;
let tipTimer = 0;
const TYPE_TIP_MS = 3200;
/** Correct arithmetic answers that still showed the Enter / B note. Saved so a later session never shows it again. */
let arithmeticCoached = readStore(COACHED_KEY) === "1" ? 2 : 0;
/** Arithmetic problems dealt this session. The greeting leaves on the fourth. */
let arithmeticShown = 0;
let shownPrompt = "";
type MatrixStep = { kind: "shape" } | { kind: "grid"; rows: number; cols: number };
let matrixStep: MatrixStep | null = null;
let refreshKeypad = (): void => {};

function clearGlow(): void {
  glowLock = false;
  window.clearTimeout(glowTimer);
  document.body.classList.remove("is-right", "is-wrong");
}

function must<T extends Element>(selector: string): T {
  const node = document.querySelector(selector);
  if (!node) throw new Error(`Missing ${selector}`);
  return node as T;
}

function createRng(): Rng {
  const param = new URLSearchParams(window.location.search).get("seed");
  if (param !== null && param !== "" && Number.isFinite(Number(param))) {
    return mulberry32(Number(param));
  }
  return mulberry32(Math.floor(Math.random() * 0x7fffffff));
}

/** Wrap a bare negative that sits on the right of a minus, so `1 − -2` reads `1 − (-2)`. */
function polishMath(text: string): string {
  return text.replace(/([−-])\s+-(\d+(?:\.\d+)?)/g, "$1 (-$2)");
}

function appendMathLine(parent: HTMLElement, line: string): void {
  let node: HTMLElement = parent;
  if (line.startsWith("f(x) =")) {
    const span = document.createElement("span");
    span.className = "fn-f";
    parent.append(span);
    node = span;
  } else if (line.startsWith("g(x) =")) {
    const span = document.createElement("span");
    span.className = "fn-g";
    parent.append(span);
    node = span;
  }
  const parts = line.split("^?");
  parts.forEach((part, index) => {
    node.append(document.createTextNode(part));
    if (index < parts.length - 1) {
      const sup = document.createElement("sup");
      sup.textContent = "?";
      node.append(sup);
    }
  });
}

/** Same thin cloud as the main menu. Problems leave it off. */
function markInkCloud(on: boolean): void {
  if (on) scroll.dataset.cloud = "1";
  else delete scroll.dataset.cloud;
}

function showFrame(text: string, mode: "welcome" | "prompt" | "menu" = "prompt", cloud = false): void {
  form.classList.remove("is-under-stack");
  clearProseLayout();
  scroll.dataset.mode = mode;
  markInkCloud(cloud || mode === "menu");
  scroll.replaceChildren();
  const body = text.replace(/^\n+/, "");
  if (mode === "welcome") {
    const banner = document.createElement("div");
    banner.className = "banner";
    const pre = document.createElement("pre");
    pre.textContent = body;
    banner.append(pre);
    scroll.append(banner);
    return;
  }
  const pre = document.createElement("pre");
  pre.className = "log";
  const lines = body.split("\n");
  lines.forEach((line, index) => {
    if (index > 0) pre.append(document.createTextNode("\n"));
    appendMathLine(pre, line);
  });
  scroll.append(pre);
  if (mode === "menu") scroll.scrollTop = 0;
  refreshKeypad();
}

function setPresentation(mode: TierId | "breakout" | null): void {
  if (!mode || mode === "arithmetic") {
    document.body.classList.remove("is-centered");
    delete document.body.dataset.play;
    closeMatrixEntry();
    return;
  }
  document.body.classList.add("is-centered");
  document.body.dataset.play = mode;
  void loadKatex();
}

function presentPrompt(problem: Problem, withHint: boolean): string {
  let text = problem.prompt;
  if (problem.tierId === "linear-algebra" || problem.visual?.kind === "matrix" || problem.visual?.kind === "vectors") {
    text = text
      .split("\n")
      .filter((line) => !/^\|.*\|$/.test(line.trim()))
      .join("\n");
    if (problem.tierId === "linear-algebra") {
      text = text
        .replace(/by the vector\s*<[^>\n]+>/g, "by this vector")
        .replace(/dot product of\s*<[^>\n]+>\s*and\s*<[^>\n]+>/g, "dot product of these vectors")
        .replace(/Add the vectors\s*<[^>\n]+>\s*and\s*<[^>\n]+>/g, "Add these vectors");
    }
    text = text.replace(/\n{3,}/g, "\n\n").trim();
  }
  const hint = problem.formatHint.trim();
  if (hint) {
    const trimmed = text.trimEnd();
    text = trimmed.endsWith(hint) ? trimmed.slice(0, -hint.length).trimEnd() : trimmed;
    const first = text.indexOf(hint);
    const last = text.lastIndexOf(hint);
    if (first >= 0 && last > first) text = text.slice(0, last).trimEnd();
  }
  const showHint = withHint && problem.tierId !== "arithmetic" && hint !== HINT_PI && hint !== HINT_ROOT;
  if (showHint && hint) text = `${text}\n\n${hint}`;
  return text;
}

function subscript(raw: string): string {
  return raw.replace("-", "₋").replace(/\d/g, (digit) => "₀₁₂₃₄₅₆₇₈₉"[Number(digit)] ?? digit);
}

function superscript(raw: string): string {
  return raw.replace("-", "⁻").replace(/\d/g, (digit) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(digit)] ?? digit);
}

/** A short line to show instead of the stored prompt. Empty means the figure is the question. */
function barePrompt(problem: Problem): string {
  const hint = problem.formatHint.trim();
  let text = problem.prompt.trim();
  if (hint && text.endsWith(hint)) text = text.slice(0, -hint.length).trim();
  return text;
}

function shownQuestion(problem: Problem): string | null {
  const visual = problem.visual;
  const prompt = barePrompt(problem);
  if (problem.tierId === "roots" && visual?.kind === "card") return "";
  if (visual?.kind === "card" && visual.lines.some((line) => line.includes("?"))) return "";
  if (visual?.kind === "balance" && (visual.caption === "evaluate" || visual.caption === "order of operations")) return "";
  if (visual?.kind === "balance" && visual.caption === "one-step equation") return "x = ?";
  if (visual?.caption === "like terms") return "coefficient of x = ?";
  if (visual?.kind === "shape" && visual.shape === "triangle" && (visual.labels.base ?? "").includes("°")) return "";
  if (visual?.kind === "shape" && visual.shape === "right-triangle") {
    const ratio = /^(sin|cos|tan)\(A\)$/.exec(visual.caption ?? "");
    if (ratio?.[1]) return `${ratio[1]}(A) = ?`;
    return "";
  }
  if (visual?.kind === "shape" && (visual.caption === "area" || visual.caption === "triangle area")) return "A = ?";
  if (visual?.kind === "shape" && visual.caption === "perimeter") return "P = ?";
  if (visual?.kind === "shape" && visual.caption === "circumference") return "C = ?";
  if (visual?.kind === "matrix" || visual?.kind === "vectors") return "";
  if (visual?.kind === "unit-circle" && visual.rayLabel) return `${visual.rayLabel} = ?°`;
  if (visual?.kind === "plane" && visual.caption === "two points") return "slope = ?";
  const trig = /What is (sin|cos|tan)\(A\)\?$/.exec(prompt);
  if (trig?.[1]) return `${trig[1]}(A) = ?`;
  const special = /^What is (sin|cos|tan)\((\d+)°\)\?$/.exec(prompt);
  if (special?.[1] && special[2]) return `${special[1]}(${special[2]}°) = ?`;
  const rate = /^For f\(x\) = (.+), what is the average rate of change from x = (-?\d+) to x = (-?\d+)\?$/.exec(prompt);
  if (rate?.[1] && rate[2] && rate[3]) {
    return polishMath(
      `f(x) = ${rate[1]}\n[f(${rate[3]}) − f(${rate[2]})] / (${rate[3]} − ${rate[2]}) = ?`,
    );
  }
  const integral = /^Evaluate the definite integral from (-?\d+) to (-?\d+) of (.+) dx\.$/.exec(prompt);
  if (integral?.[1] && integral[2] && integral[3]) {
    return `∫${subscript(integral[1])}${superscript(integral[2])} ${integral[3]} dx = ?`;
  }
  const exponent = /^(.+) = (\d+) raised to what exponent\?$/.exec(prompt);
  if (exponent?.[1] && exponent[2]) return `${exponent[1]} = ${exponent[2]}^?`;
  const arithmetic = /^An arithmetic sequence starts at (-?\d+) and has common difference (-?\d+)\. What is term (\d+)\?$/.exec(prompt);
  if (arithmetic?.[1] && arithmetic[2] && arithmetic[3]) {
    return `a₁ = ${arithmetic[1]}\nd = ${arithmetic[2]}\na${subscript(arithmetic[3])} = ?`;
  }
  const geometric = /^A geometric sequence starts at (-?\d+) with common ratio (-?\d+)\. What is term (\d+)\?$/.exec(prompt);
  if (geometric?.[1] && geometric[2] && geometric[3]) {
    return `a₁ = ${geometric[1]}\nr = ${geometric[2]}\na${subscript(geometric[3])} = ?`;
  }
  const composition = /^f\(x\) = (.+) and g\(x\) = (.+)\. What is f\(g\((-?\d+)\)\)\?$/.exec(prompt);
  if (composition?.[1] && composition[2] && composition[3]) {
    return `f(x) = ${composition[1]}\ng(x) = ${composition[2]}\nf(g(${composition[3]})) = ?`;
  }
  const derivative = /^Let f\(x\) = (.+)\. What is f'\((-?\d+)\)\?$/.exec(prompt);
  if (derivative?.[1] && derivative[2]) return `f(x) = ${derivative[1]}\nf'(${derivative[2]}) = ?`;
  const limit = /^Compute the limit as x approaches (-?\d+) of \((.+)\) \/ \((.+)\)\.$/.exec(prompt);
  if (limit?.[1] && limit[2] && limit[3]) return `lim (x→${limit[1]}) (${limit[2]}) / (${limit[3]}) = ?`;
  const bothRoots = /^Solve (.+) = 0\. Give both roots, smaller first\.$/.exec(prompt);
  if (bothRoots?.[1]) return `${bothRoots[1]} = 0`;
  const rootSum = /^For (.+) = 0, what is the sum of the roots\?$/.exec(prompt);
  if (rootSum?.[1]) return `${rootSum[1]} = 0\nsum of roots = ?`;
  const rootProduct = /^For (.+) = 0, what is the product of the roots\?$/.exec(prompt);
  if (rootProduct?.[1]) return `${rootProduct[1]} = 0\nproduct of roots = ?`;
  const largerRoot = /^For (.+) = 0, what is the larger root\?$/.exec(prompt);
  if (largerRoot?.[1]) return `${largerRoot[1]} = 0\nlarger root = ?`;
  const intercept = /^The line y = (.+) crosses the y-axis at what y-value\?$/.exec(prompt);
  if (intercept?.[1]) return `y = ${intercept[1]}\ny-intercept = ?`;
  return null;
}

function playVisual(problem: Problem): Problem["visual"] {
  const spec = problem.visual;
  if (spec && !showsBalance(isTouchInput(), spec.kind)) return undefined;
  return spec;
}

function showTexQuestion(problem: Problem): boolean {
  const phone = phoneBalanceLines(isTouchInput(), problem.visual);
  const tex = problem.tex ?? "";
  if (!phone) {
    if (!tex || !document.body.classList.contains("is-centered")) return false;
    if (shownQuestion(problem) === "") return false;
  }
  const lines = phone ?? tex.split("\n");
  clearProseLayout();
  scroll.dataset.mode = "prompt";
  markInkCloud(false);
  scroll.replaceChildren();
  const block = document.createElement("div");
  block.className = "log";
  block.setAttribute("role", "group");
  block.setAttribute("aria-label", barePrompt(problem));
  for (const line of lines) {
    if (!line.trim()) continue;
    const row = document.createElement("div");
    row.className = "math";
    if (line.startsWith("f(x)")) row.classList.add("fn-f");
    else if (line.startsWith("g(x)")) row.classList.add("fn-g");
    block.append(row);
    mountMath(row, line);
  }
  scroll.append(block);
  return true;
}

function showArithmetic(stack: string): void {
  clearProseLayout();
  scroll.dataset.mode = "prompt";
  markInkCloud(false);
  scroll.replaceChildren();
  const log = document.createElement("div");
  log.className = "log stack-problem";
  if (arithmeticShown <= 4) {
    const greet = document.createElement("p");
    greet.className = "greet";
    greet.textContent = ARITHMETIC_GREETING;
    if (arithmeticShown === 4) {
      greet.classList.add("is-leaving");
      greet.setAttribute("aria-hidden", "true");
    }
    log.append(greet);
  }
  const figure = document.createElement("pre");
  figure.className = "stack";
  figure.textContent = stack;
  log.append(figure);
  scroll.append(log);
  form.classList.add("is-under-stack");
}

function clearProseLayout(): void {
  delete scroll.dataset.prose;
  scroll.style.top = "";
  scroll.style.bottom = "";
  scroll.style.height = "";
  scroll.style.maxHeight = "";
  scroll.style.overflowY = "";
  scroll.style.justifyContent = "";
  scroll.style.pointerEvents = "";
}

function showProblem(problem: Problem, withHint = false): void {
  if (!showTexQuestion(problem)) {
    const prompt = presentPrompt(problem, withHint);
    const lead = `${ARITHMETIC_GREETING}\n\n`;
    if (problem.tierId === "arithmetic" && prompt.startsWith(lead)) {
      showArithmetic(prompt.slice(lead.length));
    } else {
      const replacement = shownQuestion(problem);
      if (replacement === null) {
        showFrame(presentPrompt(problem, withHint));
      } else {
        const hint = withHint ? problem.formatHint.trim() : "";
        const sticky = hint === HINT_PI || hint === HINT_ROOT ? "" : hint;
        const text = [replacement, sticky].filter(Boolean).join("\n\n");
        if (text) showFrame(text);
        else {
          form.classList.remove("is-under-stack");
          scroll.dataset.mode = "prompt";
          markInkCloud(false);
          scroll.replaceChildren();
        }
      }
    }
  }
  flashTypeTip(problem);
}

/** A short typing note under the question. It leaves on its own. */
function flashTypeTip(problem: Problem): void {
  window.clearTimeout(tipTimer);
  const hint = problem.formatHint.trim();
  if (hint !== HINT_PI && hint !== HINT_ROOT) return;
  const note = document.createElement("p");
  note.className = "type-tip";
  note.setAttribute("role", "status");
  note.textContent = hint;
  scroll.append(note);
  tipTimer = window.setTimeout(() => note.remove(), TYPE_TIP_MS);
}

function setChoices(choices: { label: string; submit: string }[]): void {
  choicesHost.replaceChildren();
  for (const choice of choices) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = choice.label;
    button.addEventListener("click", () => {
      input.value = choice.submit;
      form.requestSubmit();
    });
    choicesHost.append(button);
  }
}

function secretsRevealed(): boolean {
  return unlockedTiers(progress).length > 1;
}

function rgbChannels(color: string): string {
  const value = Number.parseInt(color.slice(1), 16);
  if (!Number.isFinite(value)) return "0 0 0";
  return `${(value >> 16) & 255} ${(value >> 8) & 255} ${value & 255}`;
}

function paintedScale(el: HTMLElement): number {
  const transform = getComputedStyle(el).transform;
  if (!transform || transform === "none") return 1;
  const match = /matrix\(([^,)]+)/.exec(transform);
  const scale = match ? Number(match[1]) : 1;
  return Number.isFinite(scale) && scale > 0 ? scale : 1;
}

/** Phone only. Black answer ink while a near-white streak wash covers the field. */
function syncAnswerInk(n: number): void {
  const touch = isTouchInput();
  const heat = streakHeat(n);
  const bright = touch && n >= 80 && channelLuminance(rgbChannels(heat.color)) >= 0.85;
  document.body.classList.toggle("streak-bright", bright);
  if (!touch) {
    document.body.classList.remove("answer-on-light");
    return;
  }
  const scale = paintedScale(streakEl);
  const count = streakCountEl.getBoundingClientRect();
  const bloom = heat.glow * scale * 5.5 + 28;
  const answer = form.getBoundingClientRect();
  const regions = [
    {
      left: count.left - bloom * 0.9,
      top: count.top - bloom * 0.45,
      right: count.right + bloom * 0.9,
      bottom: count.bottom + bloom,
    },
  ];
  for (const node of [streakEl.querySelector(".streak-disk"), streakEl.querySelector(".streak-corona")]) {
    if (!(node instanceof HTMLElement) || Number(getComputedStyle(node).opacity) < 0.25) continue;
    const rect = node.getBoundingClientRect();
    regions.push({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });
  }
  document.body.classList.toggle(
    "answer-on-light",
    lightWashCovers(
      channelLuminance(rgbChannels(heat.color)),
      regions,
      { left: answer.left, top: answer.top, right: answer.right, bottom: answer.bottom },
      0,
    ),
  );
}

function clearStreakTimers(): void {
  window.clearTimeout(streakDimTimer);
  window.clearTimeout(streakLeaveTimer);
  window.clearTimeout(streakWordTimer);
}

function settleStreakHidden(): void {
  streakVisible = false;
  clearStreakTimers();
  syncAnswerInk(0);
  streakEl.classList.remove(
    "is-on",
    "is-dim",
    "is-leaving",
    "is-word-gone",
    "is-arc",
    "is-star",
    "is-hole",
    "is-inflow",
    "is-expand",
    "is-rebirth",
    "is-gen",
    ...COSMOS_PATTERNS.map((pattern) => `is-pattern-${pattern}`),
  );
  streakEl.classList.add("is-quiet");
  streakCountEl.textContent = "";
  streakWordEl.textContent = "";
  streakCountEl.style.removeProperty("font-size");
  streakEl.style.removeProperty("font-size");
  streakEl.style.removeProperty("--streak-fx-scale");
  streakFx.style.removeProperty("transform");
  streakFx.style.removeProperty("transform-origin");
  streakEl.style.removeProperty("filter");
  streakEl.style.removeProperty("--streak-smoke");
  streakEl.style.removeProperty("--streak-wind");
  streakEl.style.removeProperty("--lens-breath");
  streakEl.style.removeProperty("--lens-rate");
  streakLensField.sync({ on: false, lens: 0, generation: 0, hue: 0, streak: 0 });
  driveStreakSmoke(0, false);
  streakEl.setAttribute("aria-hidden", "true");
  streakEl.removeAttribute("aria-label");
}

/** Dim, then fade. The run is back under 15. */
function fadeStreakOut(): void {
  window.clearTimeout(streakDimTimer);
  window.clearTimeout(streakLeaveTimer);
  streakEl.classList.remove("is-dim");
  streakEl.classList.add("is-leaving");
  streakLeaveTimer = window.setTimeout(settleStreakHidden, 720);
}

/** Effect scale around a fixed digit size. The glyphs stay at this streak. */
const STREAK_DIGIT_AT = 45;

/** How large the cloud and the rings are. The digits do not use this. */
function streakSize(n: number): string {
  const shown = Math.max(STREAK_SHOW_AT, n);
  const toWhite = Math.min(1, (Math.min(shown, 100) - STREAK_SHOW_AT) / (100 - STREAK_SHOW_AT));
  const swell = shown <= 120 ? 0 : Math.min(1, (Math.min(shown, 170) - 120) / 50);
  const tighten = shown <= 175 ? 0 : Math.min(0.4, (Math.min(shown, 240) - 175) / 160);
  const rem = (5.2 + toWhite * 2.6 + swell * 0.85 - tighten * 0.7) * 0.9;
  return `${rem.toFixed(2)}rem`;
}

/** Digits stay at the streak-45 size. The effects behind them keep the old growth. */
function applyStreakSize(n: number): void {
  const digits = streakSize(STREAK_DIGIT_AT);
  const grown = Number.parseFloat(streakSize(n));
  const base = Number.parseFloat(digits);
  const scale = Number.isFinite(grown) && base > 0 ? grown / base : 1;
  streakCountEl.style.fontSize = digits;
  streakEl.style.fontSize = digits;
  streakEl.style.setProperty("--streak-fx-scale", scale.toFixed(4));
  streakFx.style.transform = `scale(${scale.toFixed(4)})`;
  if (streakCountEl.offsetWidth < 2) return;
  const x = streakCountEl.offsetLeft - streakFx.offsetLeft + streakCountEl.offsetWidth * 0.5;
  const y = streakCountEl.offsetTop - streakFx.offsetTop + streakCountEl.offsetHeight * 0.42;
  streakFx.style.transformOrigin = `${x}px ${y}px`;
}

function syncStreakLens(n: number): void {
  const cosmos = cosmosAt(n, streakGenPreview);
  const breath = lensBreath(n);
  streakEl.style.setProperty("--lens-breath", breath.toFixed(3));
  streakEl.style.setProperty("--lens-rate", lensSpin(n, breath).toFixed(3));
  streakLensField.sync({
    on: n >= STREAK_SHOW_AT,
    lens: cosmos.lens,
    generation: cosmos.generation,
    hue: cosmos.hue,
    streak: n,
  });
}

function paintCosmos(n: number): void {
  const cosmos = cosmosAt(n, streakGenPreview);
  const set = (name: string, value: number) => streakEl.style.setProperty(name, value.toFixed(3));
  set("--cosmos-plasma", cosmos.plasma);
  set("--cosmos-corona", cosmos.corona);
  set("--cosmos-expand", cosmos.expand);
  set("--cosmos-collapse", cosmos.collapse);
  set("--cosmos-hole", cosmos.hole);
  set("--cosmos-disk", cosmos.disk);
  set("--cosmos-jets", cosmos.jets);
  set("--cosmos-warp", cosmos.warp);
  set("--cosmos-rebirth", cosmos.rebirth);
  set("--cosmos-lens", cosmos.lens);
  set("--cosmos-spin", cosmos.spin);
  set("--cosmos-hue", cosmos.hue);
  set("--cosmos-symmetry", cosmos.symmetry);
  set("--streak-smoke", cosmos.smoke);
  set("--streak-wind", Math.max(0, cosmos.flow));
  streakEl.classList.toggle("is-star", cosmos.expand > 0.2 || (n >= 150 && n < 200));
  streakEl.classList.toggle("is-hole", cosmos.hole > 0.18);
  streakEl.classList.toggle("is-inflow", cosmos.flow < -0.08);
  streakEl.classList.toggle("is-expand", cosmos.expand > 0.22 || cosmos.rebirth > 0.2);
  streakEl.classList.toggle("is-rebirth", cosmos.rebirth > 0.2);
  streakEl.classList.toggle("is-gen", cosmos.generation > 0);
  streakStars.forEach((star, index) => {
    star.classList.toggle("is-lit", cosmos.generation > index);
    star.style.removeProperty("opacity");
  });
  for (const kind of COSMOS_STRUCTURES) {
    streakEl.classList.toggle(`is-kind-${kind}`, cosmos.structures.includes(kind));
  }
  for (const pattern of COSMOS_PATTERNS) {
    streakEl.classList.toggle(`is-pattern-${pattern}`, cosmos.generation > 0 && cosmos.particlePattern === pattern);
  }
  const fold = Math.max(1, cosmos.symmetry);
  streakPetals.forEach((petal, index) => {
    const on = cosmos.generation > 0 && index < fold;
    petal.style.opacity = on ? "0.9" : "0";
    const arm = 0.55 + (index % 3) * 0.18 * cosmos.spread;
    petal.style.setProperty("--arm", arm.toFixed(3));
    petal.style.transform = `rotate(${(360 / fold) * index}deg)`;
  });
  streakMotes.forEach((mote, index) => {
    if (cosmos.generation === 0) {
      mote.style.removeProperty("--a0");
      mote.style.removeProperty("--turn");
      return;
    }
    const step = 360 / fold;
    const jitter = (cosmosUnit(cosmos.seed, 20 + index) - 0.5) * 18 * cosmos.spread;
    mote.style.setProperty("--a0", `${cosmos.phase * 360 + step * (index % fold) + jitter}deg`);
    mote.style.setProperty("--turn", String(cosmos.orbit));
  });
  streakFx.style.removeProperty("filter");
  streakEl.style.removeProperty("filter");
}

/** Smoke thickness grows through the first hot colors, then stays while the wind changes. */
function driveStreakSmoke(n: number, on: boolean): void {
  if (!on) {
    streakSmoke.sync({ on: false, density: 0, flow: 0, turbulence: 0, r: 0, g: 0, b: 0 });
    return;
  }
  const heat = streakHeat(n);
  const cosmos = cosmosAt(n, streakGenPreview);
  const [r, g, b] = rgbChannels(heat.color).split(" ").map((channel) => Number(channel) || 0);
  const density = Math.min(1, Math.max(0.38, (n - STREAK_SHOW_AT) / 28));
  const turbulence = Math.min(
    1,
    0.42 + density * 0.28 + Math.min(cosmos.spin, 5) * 0.07 + Math.min(cosmos.generation, 12) * 0.03,
  );
  streakSmoke.sync({ on: true, density, flow: cosmos.flow, turbulence, r, g, b });
}

/**
 * Nothing is on screen before 15, not even the word.
 * At 15 a large black number fades in under the score, seen by its heat glow.
 * The word streak is ordinary text under the number, holds about 5s, then fades.
 * The number stays and grows. A miss dims, then fades out.
 */
function paintStreak(n: number, broke: boolean): void {
  const heat = streakHeat(n);
  streakCountEl.style.setProperty("--streak-rgb", rgbChannels(heat.color));
  streakCountEl.style.setProperty("--streak-glow", `${heat.glow}px`);
  streakEl.style.setProperty("--streak-rgb", rgbChannels(heat.color));
  streakEl.classList.toggle("is-arc", n >= 100 && heat.lightning);
  paintCosmos(n);
  if (n >= STREAK_SHOW_AT) driveStreakSmoke(n, true);

  if (n < STREAK_SHOW_AT) {
    if (!streakVisible) {
      settleStreakHidden();
      return;
    }
    streakVisible = false;
    window.clearTimeout(streakWordTimer);
    if (broke) {
      window.clearTimeout(streakDimTimer);
      window.clearTimeout(streakLeaveTimer);
      streakEl.classList.remove("is-quiet", "is-leaving");
      void streakEl.offsetWidth;
      streakEl.classList.add("is-dim");
      streakDimTimer = window.setTimeout(fadeStreakOut, 380);
      syncAnswerInk(n);
      return;
    }
    fadeStreakOut();
    syncAnswerInk(n);
    return;
  }

  streakCountEl.textContent = String(n);
  streakEl.setAttribute("aria-hidden", "false");
  streakEl.setAttribute("aria-label", `streak ${n}`);
  if (!streakVisible) {
    clearStreakTimers();
    streakVisible = true;
    streakWordEl.textContent = "streak";
    streakEl.classList.remove("is-quiet", "is-dim", "is-leaving", "is-word-gone", "is-on");
    void streakEl.offsetWidth;
    streakEl.classList.add("is-on");
    applyStreakSize(n);
    syncStreakLens(n);
    streakWordTimer = window.setTimeout(() => {
      streakEl.classList.add("is-word-gone");
      window.setTimeout(() => {
        if (streakEl.classList.contains("is-word-gone")) streakWordEl.textContent = "";
      }, STREAK_WORD_FADE_MS + 200);
    }, STREAK_WORD_HOLD_MS);
    syncAnswerInk(n);
    return;
  }

  window.clearTimeout(streakDimTimer);
  window.clearTimeout(streakLeaveTimer);
  streakEl.classList.remove("is-quiet", "is-dim", "is-leaving");
  streakEl.classList.add("is-on");
  applyStreakSize(n);
  syncStreakLens(n);
  syncAnswerInk(n);
}

function showPlain(text: string): void {
  form.classList.remove("is-under-stack");
  scroll.dataset.mode = "prompt";
  markInkCloud(true);
  scroll.replaceChildren();
  setChoices([]);
  const pre = document.createElement("pre");
  pre.className = "log";
  pre.textContent = text;
  scroll.append(pre);
  refreshKeypad();
}

function askName(editing: boolean, note = ""): void {
  phase = { type: "ask-name", editing };
  const current = loadPlayerName();
  const prompt = editing
    ? `Name is ${current || "(none)"}. Type a new one, or Enter to keep it.`
    : "Name for the scoreboard? Enter to skip.";
  showSetup(note ? `${note}\n\n${prompt}` : prompt);
}

/** White setup text before a problem: level, digits, name, and the same family. */
function showSetup(text: string): void {
  showFrame(text, "prompt", true);
}

function handleName(raw: string, editing: boolean): void {
  nameDecided = true;
  const trimmed = raw.trim();
  if (!trimmed) {
    showMenu(editing ? "Name kept." : "");
    return;
  }
  const name = normalizeName(trimmed);
  if (!name) {
    askName(editing, "Letters, digits, spaces, dots, underscores, or hyphens only, up to 24.");
    return;
  }
  savePlayerName(name);
  maybePostHigh();
  showMenu(`Name set to ${name}.`);
}

/** Post a new best score or a new best streak. Test runs and fresh runs never do. */
function maybePostHigh(): void {
  const name = loadPlayerName();
  if (!name || !progressIsPersisted() || testMode || progress.highWater <= 0) return;
  const streak = bestStreak(name);
  const scoreIsNew = shouldPostScore(name, progress.highWater);
  if (!scoreIsNew && streak <= 0) return;
  void submitHighScore(name, progress.highWater, streak);
}

function enterMenu(note = ""): void {
  if (!nameDecided) {
    askName(false, note);
    return;
  }
  showMenu(note);
}

function openBoard(): void {
  phase = { type: "board" };
  showPlain("Leaderboard\n-----------\n\nLooking...");
  void fetchTop(10).then((rows) => {
    if (phase.type !== "board") return;
    const ranked = rankScores(rows).slice(0, 10);
    showPlain(`${formatLeaderboard(ranked)}\n\nEnter to return.`);
  });
}

function renderChrome(): void {
  const tier = highestUnlocked(progress);
  const nextHud = `score ${progress.score}   best ${progress.highWater}`;
  const hudChanged = hudText !== "" && hudText !== nextHud;
  status.textContent = nextHud;
  hudText = nextHud;
  if (hudChanged) {
    status.classList.remove("is-tick");
    void status.offsetWidth;
    status.classList.add("is-tick");
  }
  tierLabel.textContent = secretsRevealed() ? tier.title.toLowerCase() : "";
  const classes: string[] = [];
  for (let level = 1; level <= tier.level; level += 1) classes.push(`tier-${level}`);
  if (document.body.classList.contains("breakout")) classes.push("breakout");
  if (document.body.classList.contains("is-revealing")) classes.push("is-revealing");
  if (document.body.classList.contains("is-centered")) classes.push("is-centered");
  if (document.body.classList.contains("is-secret")) classes.push("is-secret");
  if (document.body.classList.contains("is-right")) classes.push("is-right");
  if (document.body.classList.contains("is-wrong")) classes.push("is-wrong");
  if (document.body.classList.contains("is-singularity")) classes.push("is-singularity");
  if (document.body.classList.contains("is-sucked")) classes.push("is-sucked");
  if (document.body.classList.contains("is-returning")) classes.push("is-returning");
  if (document.body.classList.contains("pinch-ok")) classes.push("pinch-ok");
  if (paceNow().awake) classes.push("is-awake");
  if (isTouchInput()) classes.push("touch-input");
  if (document.body.classList.contains("streak-bright")) classes.push("streak-bright");
  if (document.body.classList.contains("answer-on-light")) classes.push("answer-on-light");
  document.body.className = classes.join(" ");
  followPace();
  syncAnswerInk(currentStreak());
}

function playingTierId(): Tier["id"] {
  if (phase.type === "answer" || phase.type === "feedback") return phase.problem.tierId;
  if (phase.type === "secret") return phase.tier.id;
  return highestUnlocked(progress).id;
}

function playingLevel(): number {
  return tierById(playingTierId()).level;
}

/**
 * Gleam follows the subject in front of the player.
 * The menu, welcome, and Arithmetic setup stay on Arithmetic, even when a
 * higher topic is already unlocked. A bridge plays only after a higher subject
 * is the one being played.
 */
function musicTierId(): Tier["id"] {
  if (phase.type === "answer" || phase.type === "feedback") return phase.problem.tierId;
  if (phase.type === "secret") return phase.tier.id;
  if (phase.type === "ask-level" && phase.next.kind === "play") return phase.next.tierId;
  return "arithmetic";
}

function musicLevel(): number {
  return tierById(musicTierId()).level;
}

function syncPaceLoad(): void {
  if (phase.type !== "answer" && phase.type !== "feedback") return;
  const options = phase.ctx.arithmetic;
  setPaceLoad({
    tierId: phase.problem.tierId,
    op: options?.op,
    digits: options?.digits,
    dividendDigits: options?.dividendDigits,
    divisorDigits: options?.divisorDigits,
  });
}

/** Correct answers since this song was confirmed. A preview of a different song reports zero. */
function answersForBed(): number {
  const demoing = picker.open && audibleSongId(picker) !== picker.committedId;
  if (demoing) return 0;
  return Math.max(0, songAnswers - picker.baseline);
}

function followPace(): void {
  syncPaceLoad();
  setPaceTouch(isTouchInput());
  const state = tickPace(performance.now());
  document.body.classList.toggle("is-awake", state.awake);
  const level = playingLevel();
  syncAmbient(level, state.energy, state.bloom, state.steady);
  // The bed reads this before a cut, so a demo does not inherit the previous song's answers.
  setSongProgress(answersForBed());
  pushMusicTrack();
  setSound(state.energy, state.bloom, musicLevel(), state.tempo, highestUnlocked(progress).level, answersForBed());
  syncMuteButton();
  syncMusicNote();
}

function syncMuteButton(): void {
  const quiet = isMuted();
  muteButton.textContent = quiet ? "quiet" : "sound";
  muteButton.setAttribute("aria-pressed", quiet ? "true" : "false");
}

function readStore(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStore(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode */
  }
}

function musicIsOpen(): boolean {
  // ?new=1 is a different player. The saved unlock and the saved best streak
  // belong to whoever was here before, so they stay shut until this run hits 50.
  if (freshRun) return musicUnlockedSession || musicUnlocked(currentStreak(), 0);
  return (
    musicUnlockedSession ||
    (!freshRun && readStore(MUSIC_UNLOCK_KEY) === "1") ||
    musicUnlocked(currentStreak(), bestStreak(loadPlayerName()))
  );
}

function rememberMusicUnlock(): void {
  musicUnlockedSession = true;
  if (progressIsPersisted() && !testMode && !freshRun) writeStore(MUSIC_UNLOCK_KEY, "1");
}

let musicNoteFade = 0;

function syncMusicNote(): void {
  const open = musicIsOpen();
  const awake = document.body.classList.contains("is-awake");
  musicNote.hidden = !open;
  musicNote.classList.toggle("is-on", open);
  musicCloud.setOn(open && awake);
  if (!open || !awake) {
    musicNoteFade += 1;
    musicNote.classList.remove("is-shown");
    return;
  }
  if (musicNote.classList.contains("is-shown")) return;
  const token = ++musicNoteFade;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (token !== musicNoteFade) return;
      if (!musicIsOpen() || !document.body.classList.contains("is-awake")) return;
      musicNote.classList.add("is-shown");
    });
  });
}

function liveEvoIndex(): number {
  // Gleam follows the subject being played. Arithmetic stays on the first loop.
  // Skywave and Lantern are one looped file, so they stay on that file.
  if (picker.committedId !== "gleam") return 0;
  return evolutionIndexForLevel(musicLevel());
}

function pushMusicTrack(): void {
  const id = audibleSongId(picker);
  const demoing = picker.open && id !== picker.committedId;
  setSongProgress(demoing ? 0 : Math.max(0, songAnswers - picker.baseline));
  const stage = demoing ? 0 : liveEvoIndex();
  if (id !== heardId) {
    heardId = id;
    cutToSong(id, stage);
    return;
  }
  if (picker.open) return;
  setMusicTrack(id, stage);
}

function renderMusicModal(): void {
  musicModal.hidden = !picker.open;
  if (!picker.open) return;
  const id = audibleSongId(picker);
  musicSelect.value = id;
  const credit = songById(id).credit;
  musicCredit.textContent = credit;
  musicCredit.hidden = credit.length === 0;
}

function openMusicPicker(): void {
  if (!musicIsOpen() || singularityLock || picker.open) return;
  resumeSound();
  const now = performance.now();
  if (momentumSnap && momentumBufferArmed) {
    writeMomentumClock(momentumSnap, now);
    momentumBufferArmed = false;
  }
  freezePace(now);
  picker = openPicker(picker);
  for (const song of SONGS) warmSong(song.id);
  renderMusicModal();
  musicSelect.focus();
}

function closeMusicPicker(confirm: boolean): void {
  if (!picker.open) return;
  const before = picker.committedId;
  picker = confirm ? confirmSong(picker, songAnswers) : dismissPicker(picker);
  thawPace(performance.now());
  // The browse buffer applies once per graded answer. A later open must not
  // replay the pre-browse snapshot and refund idle time after this close.
  momentumSnap = readMomentumClock();
  momentumBufferArmed = false;
  if (!freshRun && picker.committedId !== before) writeStore(SONG_KEY, picker.committedId);
  renderMusicModal();
  pushMusicTrack();
  if (phase.type === "answer") input.focus({ preventScroll: true });
}

function bootSong(): void {
  for (const song of SONGS) {
    const option = document.createElement("option");
    option.value = song.id;
    option.textContent = song.title;
    musicSelect.append(option);
  }
  if (!musicIsOpen()) return;
  const stored = readStore(SONG_KEY);
  const id = migrateSongId(stored);
  if (!stored || id === "gleam") return;
  picker = { ...initialPicker(), committedId: id };
}

function bindMusicPicker(): void {
  musicNote.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    openMusicPicker();
  });
  musicForm.addEventListener("submit", (event) => {
    event.preventDefault();
    event.stopPropagation();
    closeMusicPicker(true);
  });
  musicSelect.addEventListener("change", () => {
    picker = previewSong(picker, musicSelect.value);
    warmSong(audibleSongId(picker));
    pushMusicTrack();
    renderMusicModal();
  });
  musicModal.querySelector(".music-backdrop")?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    closeMusicPicker(false);
  });
}

function openAsNewPlayer(): void {
  keepSavedProgress();
  progress = freshProgress();
  tease = createTease(false);
  freshRun = true;
  musicUnlockedSession = false;
  arithmeticCoached = 0;
  // A fresh player always starts on Gleam. Do not carry a returning player's
  // saved picker selection into ?new=1, and switch the active bed immediately.
  picker = initialPicker();
  pushMusicTrack();
  renderChrome();
  syncMusicNote();
}

function replaceQuery(mutate: (params: URLSearchParams) => void): void {
  const url = new URL(window.location.href);
  mutate(url.searchParams);
  const query = url.searchParams.toString();
  history.replaceState(null, "", `${url.pathname}${query ? `?${query}` : ""}${url.hash}`);
}

function setTestTag(on: boolean): void {
  const existing = document.getElementById("test-tag");
  if (!on) {
    existing?.remove();
    return;
  }
  if (existing) return;
  const tag = document.createElement("div");
  tag.id = "test-tag";
  tag.className = "test-tag";
  tag.textContent = "TEST";
  document.body.append(tag);
}

/** Every topic, in memory only. The saved score is left alone, and unlock reveals stay off. */
function enterTestMode(): void {
  testMode = true;
  // Test mode is a fully unlocked run, past the first-session orientation
  // and past the one-time 35-answer swirl. A new player (?new=1) still sees both.
  arithmeticCoached = 2;
  tease = createTease(true);
  setPaceTesting(true);
  keepSavedProgress();
  progress = withFullUnlock(progress);
  renderChrome();
  setTestTag(true);
  replaceQuery((params) => {
    params.delete("new");
    params.set("test", "1");
  });
}

/** Fresh unsaved run. Reload of the plain URL brings the saved score back. */
function leaveTestForFresh(): void {
  testMode = false;
  setPaceTesting(false);
  setTestTag(false);
  openAsNewPlayer();
  replaceQuery((params) => {
    params.delete("test");
    params.delete("new");
  });
}

function toggleTestMode(): void {
  if (testMode) leaveTestForFresh();
  else enterTestMode();
}

function consumeSteadyPreview(): void {
  if (!import.meta.env.DEV && !testMode) return;
  const raw = new URL(window.location.href).searchParams.get("steady");
  if (raw === null || raw === "" || !Number.isFinite(Number(raw))) return;
  seekSteady(Number(raw));
  pinSteadyPreview();
}

function consumeStreakPreview(): void {
  if (!import.meta.env.DEV && !testMode) return;
  const url = new URL(window.location.href);
  const rawGen = url.searchParams.get("gen");
  if (rawGen !== null && rawGen !== "" && Number.isFinite(Number(rawGen))) {
    streakGenPreview = Math.max(0, Math.min(1_000_000, Math.floor(Number(rawGen))));
  }
  const raw = url.searchParams.get("streak");
  if (raw === null || raw === "" || !Number.isFinite(Number(raw))) return;
  seekStreak(Number(raw));
}

function consumeSessionQuery(): void {
  const url = new URL(window.location.href);
  if (url.searchParams.get("test") === "1") {
    enterTestMode();
    consumeStreakPreview();
    consumeSteadyPreview();
    return;
  }
  if (url.searchParams.get("new") === "1") {
    openAsNewPlayer();
    replaceQuery((params) => params.delete("new"));
    consumeStreakPreview();
    consumeSteadyPreview();
    return;
  }
  consumeUnlockQuery();
  consumeStreakPreview();
  consumeSteadyPreview();
}

function applyFullUnlock(): void {
  progress = withFullUnlock(progress);
  saveProgress(progress);
  renderChrome();
}

function consumeUnlockQuery(): void {
  const url = new URL(window.location.href);
  if (url.searchParams.get("unlock") !== "all") return;
  applyFullUnlock();
  url.searchParams.delete("unlock");
  const query = url.searchParams.toString();
  history.replaceState(null, "", `${url.pathname}${query ? `?${query}` : ""}${url.hash}`);
}

function showWelcome(): void {
  clearGlow();
  phase = { type: "welcome" };
  setPresentation(null);
  renderVisual(stage, undefined);
  form.classList.remove("is-under-stack");
  scroll.dataset.mode = "welcome";
  markInkCloud(false);
  scroll.replaceChildren();
  const banner = document.createElement("div");
  banner.className = "banner";
  mountWelcomeArt(banner);
  const title = document.createElement("p");
  title.className = "welcome-title";
  title.textContent = "***Welcome to MathBlitz!!***";
  const credit = document.createElement("p");
  credit.className = "welcome-credit";
  credit.textContent = "© 2026 Colin Skinner";
  scroll.append(banner, title, credit);
  setChoices([]);
  refreshKeypad();
}

function menuChoices(): { label: string; submit: string }[] {
  const choices = [
    { label: "Addition", submit: "1" },
    { label: "Subtraction", submit: "2" },
    { label: "Multiplication", submit: "3" },
    { label: "Division", submit: "4" },
  ];
  TIERS.slice(1).forEach((tier, index) => {
    if (tierIsOpen(progress, tier)) choices.push({ label: tier.title, submit: String(index + 5) });
  });
  return choices;
}

function menuText(): string {
  const lines = ["", "Main menu", "---------"];
  for (const choice of menuChoices()) lines.push(`${choice.submit}) ${choice.label}`);
  lines.push("");
  if (secretsRevealed()) {
    const tier = highestUnlocked(progress);
    lines.push(`Tier ${tier.level}: ${tier.title}`);
  }
  lines.push("A wrong answer costs the same as a correct one. Arithmetic is 100, and each later topic doubles that.");
  lines.push("The next topic opens only after you have solved enough of the one before it.");
  lines.push("");
  lines.push("Enter a number, Q to quit, RESET to clear your score, NAME to rename, or BOARD for the top 10.");
  return lines.join("\n");
}

function showMenu(note = ""): void {
  clearGlow();
  dismissSingularity();
  tease = resetTease(tease);
  teaseDue = false;
  teaseAfterSecret = false;
  phase = { type: "menu" };
  setPresentation(null);
  renderVisual(stage, undefined);
  showFrame(note ? `${menuText()}\n\n${note}` : menuText(), "menu");
  setChoices([]);
}

/** A phone already has a menu button. A computer still leaves with B. */
function orBForMenu(lead: string): string {
  return isTouchInput() ? `${lead}.` : `${lead}, or B for the menu.`;
}

function askLevel(title: string, next: LevelNext, note = ""): void {
  phase = { type: "ask-level", title, next };
  setPresentation(null);
  renderVisual(stage, undefined);
  const summary = next.kind === "play" ? tierById(next.tierId).summary : "";
  const body = [
    title,
    ...(summary ? [summary] : []),
    "",
    "What level do you want?",
    "1) Easy",
    "2) Medium",
    "3) Hard",
    "",
    orBForMenu("Enter 1, 2, or 3"),
  ].join("\n");
  showSetup(note ? `${note}\n\n${body}` : body);
  setChoices([]);
}

function askDigits(op: Exclude<Op, "div">): void {
  phase = { type: "ask-digits", op };
  setPresentation(null);
  renderVisual(stage, undefined);
  const title = op === "add" ? "Addition" : op === "sub" ? "Subtraction" : "Multiplication";
  const max = op === "mul" ? MUL_DIGIT_MAX : ADD_DIGIT_MAX;
  showSetup(
    `${title}\n\nHow many digits? ${orBForMenu(`Enter 1 to ${max}`)}`,
  );
  setChoices([]);
}

function askDividend(): void {
  phase = { type: "ask-dividend" };
  setPresentation(null);
  renderVisual(stage, undefined);
  showSetup(
    `Division\n\n${orBForMenu(`Digits in the dividend: 2 to ${DIVIDEND_MAX}`)}`,
  );
  setChoices([]);
}

function askDivisor(dividendDigits: number): void {
  phase = { type: "ask-divisor", dividendDigits };
  showSetup(orBForMenu(`Digits in the divisor: 1 to ${dividendDigits}`));
  setChoices([]);
}

function parkReadout(): void {
  const readout = stage.querySelector(".space-readout");
  if (readout) scroll.append(readout);
}

/** Give every question a name screen readers can reach, plus MathML where KaTeX drew it. */
function exposeQuestion(problem: Problem): void {
  const name = barePrompt(problem);
  const log = scroll.querySelector(".log");
  if (log instanceof HTMLElement) {
    log.setAttribute("role", "group");
    log.setAttribute("aria-label", name);
  }
  const readout = scroll.querySelector(".space-readout");
  if (readout instanceof HTMLElement) {
    readout.setAttribute("role", "group");
    readout.setAttribute("aria-label", name);
  }
  const card = stage.querySelector(".expr-card");
  if (card instanceof HTMLElement) {
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", name);
  }
  const inStage = card instanceof HTMLElement
    || (shownQuestion(problem) === "" && !(log instanceof HTMLElement) && !(readout instanceof HTMLElement));
  if (inStage) {
    stage.removeAttribute("aria-hidden");
    if (card instanceof HTMLElement) {
      stage.removeAttribute("role");
      stage.removeAttribute("aria-label");
    } else {
      stage.setAttribute("role", "img");
      stage.setAttribute("aria-label", name);
      for (const canvas of stage.querySelectorAll("canvas")) canvas.setAttribute("aria-hidden", "true");
    }
  } else {
    stage.setAttribute("aria-hidden", "true");
    stage.removeAttribute("role");
    stage.removeAttribute("aria-label");
  }
}

function closeMatrixEntry(): void {
  matrixStep = null;
  form.classList.remove("is-shape", "is-grid");
  shapeAsk.hidden = true;
  shapeAsk.replaceChildren();
  answerGrid.hidden = true;
  answerGrid.replaceChildren();
}

function showShapeStep(): void {
  matrixStep = { kind: "shape" };
  form.classList.add("is-shape");
  form.classList.remove("is-grid");
  answerGrid.hidden = true;
  answerGrid.replaceChildren();
  shapeAsk.hidden = false;
  if (!shapeAsk.querySelector(".katex")) mountMath(shapeAsk, "\\text{shape: rows} \\times \\text{cols}");
  input.value = "";
  syncAnswerCaret();
  input.focus();
  refreshKeypad();
}

function gridInputs(): HTMLInputElement[] {
  return [...answerGrid.querySelectorAll("input")];
}

function showGrid(rows: number, cols: number): void {
  matrixStep = { kind: "grid", rows, cols };
  form.classList.remove("is-shape");
  form.classList.add("is-grid");
  shapeAsk.hidden = true;
  answerGrid.hidden = false;
  answerGrid.replaceChildren();
  const left = document.createElement("span");
  left.className = "wing";
  left.setAttribute("aria-hidden", "true");
  const right = document.createElement("span");
  right.className = "wing right";
  right.setAttribute("aria-hidden", "true");
  const cells = document.createElement("div");
  cells.className = "cells";
  cells.style.gridTemplateColumns = `repeat(${cols}, max-content)`;
  const count = rows * cols;
  for (let index = 0; index < count; index += 1) {
    const cell = document.createElement("input");
    cell.type = "text";
    cell.inputMode = isTouchInput() ? "none" : "text";
    cell.enterKeyHint = index === count - 1 ? "done" : "next";
    cell.autocomplete = "off";
    cell.spellcheck = false;
    cell.autocapitalize = "off";
    cell.placeholder = "\u00b7";
    cell.setAttribute("aria-label", `Row ${Math.floor(index / cols) + 1}, column ${(index % cols) + 1}`);
    cell.addEventListener("focus", () => cell.classList.add("is-on"));
    cell.addEventListener("blur", () => cell.classList.remove("is-on"));
    cell.addEventListener("input", () => {
      const negative = cell.value.includes("-");
      const digits = cell.value.replace(/\D/g, "");
      const next = `${negative ? "-" : ""}${digits}`;
      if (cell.value !== next) cell.value = next;
      cell.classList.remove("is-empty");
    });
    cells.append(cell);
  }
  answerGrid.append(left, cells, right);
  const firstCell = gridInputs()[0];
  firstCell?.classList.add("is-on");
  firstCell?.focus();
  refreshKeypad();
}

function submitGrid(): void {
  if (glowLock || matrixStep?.kind !== "grid" || phase.type !== "answer") return;
  const expected = phase.problem.matrix;
  if (!expected) return;
  const current = phase;
  const shape = matrixStep;
  const inputs = gridInputs();
  const entries: (number | null)[] = [];
  let firstBlank: HTMLInputElement | null = null;
  for (const cell of inputs) {
    const ok = /^-?\d+$/.test(cell.value.trim());
    cell.classList.toggle("is-empty", !ok);
    if (!ok) {
      if (!firstBlank) firstBlank = cell;
      entries.push(null);
    } else {
      entries.push(Number(cell.value));
    }
  }
  if (firstBlank) {
    firstBlank.focus();
    return;
  }
  const grade = gradeMatrix(expected, shape, entries, current.problem.upTo);
  if (grade === "incomplete") return;
  settleGrade(grade === "correct", current);
}

function startPlay(ctx: PlayContext, problem?: Problem): void {
  const solved = progress.solved?.[ctx.tierId] ?? 0;
  const next = problem ?? avoidRepeat(() => makeProblem(ctx.tierId, rng, { ...ctx.arithmetic, solved }), shownPrompt);
  if (!problem && ctx.tierId === "arithmetic") arithmeticShown += 1;
  shownPrompt = next.prompt;
  clearGlow();
  closeMatrixEntry();
  phase = { type: "answer", problem: next, ctx };
  setPresentation(ctx.tierId);
  showProblem(next);
  stage.dataset.tier = ctx.tierId;
  // A placeholder card would draw an unrelated scene. Matrix and vector figures stay.
  renderVisual(stage, playVisual(next));
  parkReadout();
  exposeQuestion(next);
  setChoices([]);
  if (next.matrix) showShapeStep();
  else input.focus({ preventScroll: true });
  refreshKeypad();
}

function award(correct: boolean): ReturnType<typeof applyResult>["unlocked"] {
  syncPaceLoad();
  noteAnswer(correct, playingLevel(), performance.now());
  if (correct) songAnswers += 1;
  momentumSnap = readMomentumClock();
  momentumBufferArmed = true;
  const previousHigh = progress.highWater;
  if (correct) {
    const counted = noteCorrect(tease);
    tease = counted.state;
    if (counted.fire) {
      teaseDue = true;
      if (!testMode && !freshRun) markSingularitySeen();
    }
  }
  const result = applyResult(progress, correct, playingTierId());
  progress = result.progress;
  saveProgress(progress);
  const streakNow = noteStreak(correct);
  paintStreak(streakNow, !correct);
  const streakRecord = progressIsPersisted() && !testMode && !freshRun && noteBestStreak(loadPlayerName(), streakNow);
  if (musicUnlocked(streakNow, freshRun ? 0 : bestStreak(loadPlayerName()))) rememberMusicUnlock();
  syncMusicNote();
  if (progress.highWater > previousHigh || streakRecord) maybePostHigh();
  renderChrome();
  if (result.unlocked.length > 0) {
    document.body.classList.remove("is-revealing");
    void document.body.offsetWidth;
    document.body.classList.add("is-revealing");
    window.setTimeout(() => document.body.classList.remove("is-revealing"), 700);
  }
  return result.unlocked;
}

function handleMenu(raw: string): void {
  const cmd = raw.trim();
  const lower = cmd.toLowerCase();
  if (lower === "test") {
    toggleTestMode();
    showMenu(
      testMode
        ? "Test mode. Every topic is open, and your saved score stays put."
        : "Fresh player. Your saved score is still in this browser. Reload to return to it.",
    );
    return;
  }
  if (lower === "unlockall") {
    applyFullUnlock();
    showMenu();
    return;
  }
  if (lower === "new") {
    leaveTestForFresh();
    showMenu("New player screen. Your saved score is still in this browser. Reload to return to it.");
    return;
  }
  if (lower === "q") {
    phase = { type: "bye" };
    renderVisual(stage, undefined);
    const tierLine = secretsRevealed()
      ? `\nYou reached tier ${highestUnlocked(progress).level}: ${highestUnlocked(progress).title}.`
      : "";
    showSetup(`Thanks for playing MathBlitz.${tierLine}\n\nPress Enter to play again.`);
    setChoices([{ label: "play again", submit: "" }]);
    return;
  }
  if (lower === "reset") {
    phase = { type: "confirm-reset" };
    showSetup(
      secretsRevealed()
        ? "Type RESET again to clear your score and unlocked tiers. Anything else cancels."
        : "Type RESET again to clear your score. Anything else cancels.",
    );
    setChoices([
      { label: "confirm reset", submit: "RESET" },
      { label: "cancel", submit: "cancel" },
    ]);
    return;
  }
  if (lower === "help" || cmd === "?") {
    showMenu();
    return;
  }
  if (lower === "name") {
    askName(true);
    return;
  }
  if (lower === "board") {
    openBoard();
    return;
  }
  if (!/^\d+$/.test(cmd)) {
    showMenu("Please enter a number, Q to quit, RESET, NAME, or BOARD.");
    return;
  }
  const n = Number(cmd);
  if (n === 1) return askLevel("Addition", { kind: "digits", op: "add" });
  if (n === 2) return askLevel("Subtraction", { kind: "digits", op: "sub" });
  if (n === 3) return askLevel("Multiplication", { kind: "digits", op: "mul" });
  if (n === 4) return askLevel("Division", { kind: "dividend" });
  const tier = TIERS[n - 4];
  if (!tier || n < 5 || !tierIsOpen(progress, tier)) {
    showMenu("Please enter a menu number, Q to quit, RESET, NAME, or BOARD.");
    return;
  }
  askLevel(tier.title, { kind: "play", tierId: tier.id });
}

function momentumChoice(raw: string): MomentumLevel | null {
  const n = readWholeNumber(raw);
  if (n === 1) return "easy";
  if (n === 2) return "medium";
  if (n === 3) return "hard";
  return null;
}

function handleLevel(raw: string, current: Extract<Phase, { type: "ask-level" }>): void {
  if (raw.trim().toLowerCase() === "b") return showMenu();
  const level = momentumChoice(raw);
  if (!level) {
    askLevel(current.title, current.next, orBForMenu("Enter 1, 2, or 3"));
    return;
  }
  setMomentumLevel(level);
  if (current.next.kind === "digits") return askDigits(current.next.op);
  if (current.next.kind === "dividend") return askDividend();
  startPlay({ tierId: current.next.tierId });
}

function readWholeNumber(raw: string): number | null {
  const cmd = raw.trim();
  if (!/^[+]?\d+$/.test(cmd)) return null;
  return Number(cmd);
}

function handleDigits(raw: string, op: Exclude<Op, "div">): void {
  if (raw.trim().toLowerCase() === "b") return showMenu();
  const digits = readWholeNumber(raw);
  if (digits === null) {
    askDigits(op);
    showSetup(orBForMenu("Enter a whole number of digits"));
    return;
  }
  const options: ArithmeticOptions = { op, digits };
  const error = validateArithmeticOptions(options);
  if (error) {
    askDigits(op);
    showSetup(error);
    return;
  }
  startPlay({ tierId: "arithmetic", arithmetic: options });
}

function handleDividend(raw: string): void {
  if (raw.trim().toLowerCase() === "b") return showMenu();
  const digits = readWholeNumber(raw);
  if (digits === null || digits < 2 || digits > DIVIDEND_MAX) {
    askDividend();
    showSetup(`Enter an integer from 2 to ${DIVIDEND_MAX}.`);
    return;
  }
  askDivisor(digits);
}

function handleDivisor(raw: string, dividendDigits: number): void {
  if (raw.trim().toLowerCase() === "b") return showMenu();
  const digits = readWholeNumber(raw);
  if (digits === null) {
    askDivisor(dividendDigits);
    showSetup(orBForMenu("Enter a whole number of digits"));
    return;
  }
  const options: ArithmeticOptions = { op: "div", dividendDigits, divisorDigits: digits };
  const error = validateArithmeticOptions(options);
  if (error) {
    askDivisor(dividendDigits);
    showSetup(error);
    return;
  }
  startPlay({ tierId: "arithmetic", arithmetic: options });
}

function upperTier(id: TierId): boolean {
  return id !== "arithmetic";
}

/** Red glow with no score change, used when a shape is not a grid size yet. */
function flashWrong(after: () => void): void {
  glowLock = true;
  document.body.classList.remove("is-right", "is-wrong");
  void document.body.offsetWidth;
  document.body.classList.add("is-wrong");
  glowTimer = window.setTimeout(() => {
    clearGlow();
    after();
  }, 500);
}

/** Green or red glow. A correct answer moves on by itself. A wrong one stays put. */
function cueAnswer(correct: boolean, current: Extract<Phase, { type: "answer" }>): void {
  glowLock = true;
  document.body.classList.remove("is-right", "is-wrong");
  void document.body.offsetWidth;
  document.body.classList.add(correct ? "is-right" : "is-wrong");
  glowTimer = window.setTimeout(() => {
    const sameProblem = phase.type === "answer" && phase.problem === current.problem;
    const shape = matrixStep?.kind === "grid" ? matrixStep : null;
    clearGlow();
    if (!sameProblem) return;
    if (correct) {
      startPlay(current.ctx);
      return;
    }
    // A wrong matrix stays on the grid when the shape already matches, so the
    // red glow is on the numbers they typed. A wrong shape goes back to rows × cols.
    if (current.problem.matrix && shape) {
      const rows = current.problem.matrix.length;
      const cols = current.problem.matrix[0]?.length ?? 0;
      if (shape.rows === rows && shape.cols === cols) {
        gridInputs()[0]?.focus();
        return;
      }
    }
    if (current.problem.matrix) {
      showShapeStep();
      return;
    }
    input.focus();
  }, 500);
}

function settleGrade(correct: boolean, current: Extract<Phase, { type: "answer" }>): void {
  const unlocked = award(correct);
  offerSecretOrTease(unlocked, current.ctx, () => cueAnswer(correct, current));
}

function handleAnswer(raw: string, current: Extract<Phase, { type: "answer" }>): void {
  if (glowLock) return;
  if (current.problem.matrix && matrixStep?.kind === "shape") {
    if (raw.trim().toLowerCase() === "b") return showMenu();
    if (!raw.trim()) return;
    const shape = parseShape(raw);
    if (!shape) {
      flashWrong(() => {
        input.value = "";
        syncAnswerCaret();
        input.focus();
      });
      return;
    }
    showGrid(shape.rows, shape.cols);
    return;
  }
  if (current.problem.matrix) return;
  if (raw.trim().toLowerCase() === "b") return showMenu();
  const grade = gradeAnswer(current.problem, raw);
  if (grade === "invalid") {
    showProblem(current.problem, true);
    return;
  }
  const unlocked = award(grade === "correct");
  offerSecretOrTease(unlocked, current.ctx, () => finishAnswer(grade === "correct", current));
}

function finishAnswer(correct: boolean, current: AnswerPhase): void {
  if (upperTier(current.problem.tierId)) {
    cueAnswer(correct, current);
    return;
  }
  if (correct && !testMode && arithmeticCoached < 2) {
    arithmeticCoached += 1;
    if (progressIsPersisted() && !testMode && !freshRun) writeStore(COACHED_KEY, "1");
    freezePace(performance.now());
    phase = { type: "feedback", problem: current.problem, ctx: current.ctx, correct: true };
    const again = isTouchInput()
      ? "Hit enter for another problem."
      : "Hit enter for another problem or B for the main menu.";
    showFrame(`Correct!\n\n${again}`);
    setChoices([]);
    renderVisual(stage, undefined);
    return;
  }
  if (correct) {
    startPlay(current.ctx);
    return;
  }
  nudgeMiss();
}

/** A wrong arithmetic answer stays on the same problem. Typing is not blocked. */
function nudgeMiss(): void {
  const log = scroll.querySelector(".log");
  if (log instanceof HTMLElement) {
    log.classList.remove("is-shaking");
    void log.offsetWidth;
    log.classList.add("is-shaking");
  }
  let note = scroll.querySelector(".miss-note");
  if (!(note instanceof HTMLElement)) {
    note = document.createElement("p");
    note.className = "miss-note";
    note.textContent = "try again";
    scroll.prepend(note);
  }
  window.clearTimeout(missTimer);
  missTimer = window.setTimeout(() => {
    scroll.querySelector(".miss-note")?.remove();
    scroll.querySelector(".log")?.classList.remove("is-shaking");
  }, 900);
}

function showSecret(tier: Tier, repeat: boolean): void {
  clearGlow();
  document.body.classList.add("is-secret");
  setPresentation(null);
  renderVisual(stage, undefined);
  const ask = repeat ? "Type Y or N, then Enter." : "Check it out? Type Y or N, then Enter.";
  showFrame(["Correct.", "", `You unlocked a secret: ${tier.title}`, "", ask].join("\n"));
  setChoices([]);
}

function clearSecret(): void {
  document.body.classList.remove("is-secret");
}

function handleSecret(raw: string, current: Extract<Phase, { type: "secret" }>): void {
  const cmd = raw.trim().toLowerCase();
  if (!cmd) return;
  if (cmd === "b") {
    clearSecret();
    showMenu();
    return;
  }
  if (cmd === "y" || cmd === "yes") {
    clearSecret();
    resumeAfterSecret(() => startPlay({ tierId: current.tier.id }));
    return;
  }
  if (cmd === "n" || cmd === "no") {
    clearSecret();
    resumeAfterSecret(() => startPlay(current.ctx));
    return;
  }
  showSecret(current.tier, true);
}

function offerSecretOrTease(
  unlocked: ReturnType<typeof applyResult>["unlocked"],
  ctx: PlayContext,
  next: () => void,
): void {
  const tier = unlocked[0];
  if (tier && !testMode) {
    phase = { type: "secret", tier, ctx };
    if (teaseDue) teaseAfterSecret = true;
    showSecret(tier, false);
    playUnlockChime();
    return;
  }
  if (teaseDue) {
    beginTease(next);
    return;
  }
  next();
}

function resumeAfterSecret(next: () => void): void {
  if (teaseAfterSecret) {
    beginTease(next);
    return;
  }
  next();
}

let suckFrameId = 0;
let pinpoint: HTMLDivElement | null = null;
let suckAnchors: { el: HTMLElement; left: number; top: number; width: number; height: number }[] = [];
let diskOrigin: { x: number; y: number; left: number; top: number; width: number; height: number } | null = null;

function prefersStillMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const RING_SELECTOR = ".streak-disk-face, .streak-plasma, .streak-petals, .streak-corona, .streak-wave, .streak-jets";

/**
 * Page pieces that translate toward the center.
 * canvas.ambient is not one of them: CSS-scaling that bitmap crops the rings.
 */
function pageSuckTargets(): HTMLElement[] {
  const nodes: HTMLElement[] = [];
  const app = document.getElementById("app");
  const streak = document.getElementById("streak");
  if (app) {
    for (const child of app.children) {
      if (child instanceof HTMLElement && child !== streak && !child.classList.contains("ambient") && child.tagName !== "CANVAS") {
        nodes.push(child);
      }
    }
  }
  const tag = document.getElementById("test-tag");
  if (tag && !(app && app.contains(tag)) && !tag.classList.contains("ambient") && tag.tagName !== "CANVAS") nodes.push(tag);
  return nodes;
}

function clearAmbientCanvasChrome(): void {
  for (const node of document.querySelectorAll("canvas.ambient")) {
    if (!(node instanceof HTMLElement)) continue;
    node.style.transform = "";
    node.style.filter = "";
    node.style.opacity = "";
  }
}

function streakRings(): HTMLElement[] {
  const streak = document.getElementById("streak");
  if (!streak) return [];
  return [...streak.querySelectorAll(RING_SELECTOR)].filter((node): node is HTMLElement => node instanceof HTMLElement);
}

/** Digits, the word, and the corner canvases. #streak itself stays untransformed. */
function streakPieces(): HTMLElement[] {
  const streak = document.getElementById("streak");
  if (!streak) return [];
  return [...streak.querySelectorAll("#streak-count, #streak-word, canvas.streak-smoke, canvas.streak-lens-field")].filter(
    (node): node is HTMLElement => node instanceof HTMLElement,
  );
}

function clearSuckStyles(): void {
  const streak = document.getElementById("streak");
  for (const el of [...pageSuckTargets(), ...(streak ? [streak] : []), ...streakRings(), ...streakPieces()]) {
    el.style.transform = "";
    el.style.transformOrigin = "";
    el.style.opacity = "";
    el.style.filter = "";
    el.style.willChange = "";
  }
  const disk = document.querySelector(".streak-disk");
  if (disk instanceof HTMLElement) {
    disk.style.translate = "";
    disk.style.scale = "";
  }
  clearAmbientCanvasChrome();
  suckAnchors = [];
  diskOrigin = null;
  pinpoint?.remove();
  pinpoint = null;
}

/** Remember each sibling's untransformed center before any translate. */
function armSuckOrigins(): void {
  suckAnchors = [];
  diskOrigin = null;
  clearAmbientCanvasChrome();
  for (const el of [...pageSuckTargets(), ...streakPieces()]) {
    el.style.transform = "";
    el.style.filter = "";
    el.style.opacity = "";
    const rect = el.getBoundingClientRect();
    suckAnchors.push({ el, left: rect.left, top: rect.top, width: rect.width, height: rect.height });
  }
  const disk = document.querySelector(".streak-disk");
  if (disk instanceof HTMLElement) {
    disk.style.translate = "";
    disk.style.scale = "";
    const rect = disk.getBoundingClientRect();
    diskOrigin = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
  }
}

/** `.streak-fx` is already scaled around the digits. A screen delta has to be divided by that scale. */
function fxScreenScale(): { x: number; y: number } {
  const raw = getComputedStyle(streakFx).transform;
  if (!raw || raw === "none") return { x: 1, y: 1 };
  const m = new DOMMatrix(raw);
  const x = Math.hypot(m.a, m.b);
  const y = Math.hypot(m.c, m.d);
  return { x: x > 1e-6 ? x : 1, y: y > 1e-6 ? y : 1 };
}

function ensurePinpoint(): HTMLDivElement {
  if (pinpoint) return pinpoint;
  const dot = document.createElement("div");
  dot.className = "singularity-point";
  dot.setAttribute("aria-hidden", "true");
  document.body.append(dot);
  pinpoint = dot;
  return dot;
}

function applySuck(amount: number, reduced: boolean): void {
  const t = Math.min(1, Math.max(0, amount));
  setAmbientSuckProgress(reduced ? 0 : t);
  clearAmbientCanvasChrome();
  const streak = document.getElementById("streak");
  const rings = streakRings();
  const disk = document.querySelector(".streak-disk");
  if (streak) {
    streak.style.willChange = "";
    streak.style.transform = "";
    streak.style.filter = "";
    streak.style.opacity = "";
  }
  for (const ring of rings) ring.style.filter = "";
  if (disk instanceof HTMLElement) disk.style.translate = "";
  if (reduced) {
    const opacity = String(1 - t);
    for (const el of [...pageSuckTargets(), ...streakPieces()]) {
      el.style.willChange = "opacity";
      el.style.transform = "";
      el.style.filter = "";
      el.style.opacity = opacity;
    }
    if (pinpoint) pinpoint.style.opacity = "0";
    return;
  }
  if (t <= 0) {
    for (const anchor of suckAnchors) {
      anchor.el.style.transform = "";
      anchor.el.style.transformOrigin = "";
      anchor.el.style.filter = "";
      anchor.el.style.opacity = "";
    }
    if (disk instanceof HTMLElement) disk.style.scale = "";
    if (pinpoint) pinpoint.style.opacity = "0";
    return;
  }
  const clock = makeSuckClock(window.innerWidth, window.innerHeight);
  // The ring canvas is not in this list and is not scaled. Each page box is
  // sampled on the same swirl as the rings and scaled by how far those
  // samples have fallen. The last 3% fades so only the glimmer remains.
  const fade = t < 0.97 ? "" : String((1 - t) / 0.03);
  for (const anchor of suckAnchors) {
    const fit = suckBoxFit(t, {
      left: anchor.left,
      top: anchor.top,
      width: anchor.width,
      height: anchor.height,
    }, clock);
    const deg = (fit.angleRad * 180) / Math.PI;
    anchor.el.style.willChange = "transform";
    anchor.el.style.filter = "";
    anchor.el.style.opacity = fade;
    anchor.el.style.transformOrigin = "center";
    anchor.el.style.transform = `translate(${fit.dx.toFixed(2)}px, ${fit.dy.toFixed(2)}px) rotate(${deg.toFixed(2)}deg) scale(${fit.scaleX.toFixed(4)}, ${fit.scaleY.toFixed(4)}) rotate(${(-deg).toFixed(2)}deg)`;
  }
  if (disk instanceof HTMLElement && diskOrigin) {
    const fit = suckBoxFit(t, {
      left: diskOrigin.left,
      top: diskOrigin.top,
      width: diskOrigin.width,
      height: diskOrigin.height,
    }, clock);
    const screen = fxScreenScale();
    const dx = fit.dx / screen.x;
    const dy = fit.dy / screen.y;
    disk.style.translate = `${dx.toFixed(2)}px ${dy.toFixed(2)}px`;
    disk.style.scale = `${fit.scaleX.toFixed(4)} ${fit.scaleY.toFixed(4)}`;
  }
  const dot = ensurePinpoint();
  dot.style.opacity = String(t * t);
}

function stopSuck(): void {
  window.cancelAnimationFrame(suckFrameId);
  suckFrameId = 0;
  setAmbientSuckProgress(null);
  clearSuckStyles();
}

function playSuck(inbound: boolean, done: () => void): void {
  window.cancelAnimationFrame(suckFrameId);
  const reduced = prefersStillMotion();
  const ms = inbound ? SINGULARITY_SUCK_MS : SINGULARITY_SPIT_MS;
  const started = performance.now();
  const step = (now: number) => {
    if (!singularityLock) return;
    const t = ms <= 0 ? 1 : Math.min(1, (now - started) / ms);
    applySuck(inbound ? t : 1 - t, reduced);
    if (t < 1) {
      suckFrameId = window.requestAnimationFrame(step);
      return;
    }
    suckFrameId = 0;
    const streak = document.getElementById("streak");
    for (const el of [...pageSuckTargets(), ...(streak ? [streak] : [])]) el.style.willChange = "";
    done();
  };
  applySuck(inbound ? 0 : 1, reduced);
  suckFrameId = window.requestAnimationFrame(step);
}

function dismissSingularity(): void {
  window.clearTimeout(teaseTimer);
  teaseTimer = 0;
  singularityLock = false;
  stopSuck();
  resumeAmbient();
  thawPace(performance.now());
  teaseChosen = false;
  teaseResume = null;
  teaseCard?.remove();
  teaseCard = null;
  document.body.classList.remove("is-singularity", "is-sucked", "is-returning", "pinch-ok");
  setBedSuspended(false);
}

function beginTease(next: () => void): void {
  if (singularityLock) return;
  teaseDue = false;
  teaseAfterSecret = false;
  singularityLock = true;
  teaseChosen = false;
  teaseResume = next;
  input.value = "";
  syncAnswerCaret();
  freezePace(performance.now());
  setBedSuspended(true);
  pauseAmbient();
  document.body.classList.add("is-singularity");
  armSuckOrigins();
  window.clearTimeout(teaseTimer);
  teaseTimer = 0;
  playSuck(true, () => {
    if (!singularityLock || teaseChosen) return;
    if (pinpoint) pinpoint.style.opacity = "0";
    showTeaseCard();
  });
}

function showTeaseCard(): void {
  if (!singularityLock || teaseChosen) return;
  const card = document.createElement("div");
  card.className = "singularity-card";
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  const copy = document.createElement("p");
  copy.id = "singularity-copy";
  copy.textContent = "Congrats, you did 35 problems.";
  card.setAttribute("aria-labelledby", "singularity-copy");
  const done = document.createElement("button");
  done.type = "button";
  done.dataset.choice = "done";
  done.textContent = "I'm done";
  done.addEventListener("click", () => chooseTease("done"));
  const stay = document.createElement("button");
  stay.type = "button";
  stay.dataset.choice = "stay";
  stay.textContent = "What are you doing? Don't take it away";
  stay.addEventListener("click", () => chooseTease("stay"));
  card.append(copy, done, stay);
  document.body.append(card);
  teaseCard = card;
  done.focus();
}

function chooseTease(choice: TeaseChoice): void {
  if (!singularityLock || teaseChosen) return;
  teaseChosen = true;
  teaseCard?.remove();
  teaseCard = null;
  window.clearTimeout(teaseTimer);
  if (!teaseKeepsPlaying(choice)) {
    teaseResume = null;
    showMenu();
    input.focus();
    return;
  }
  const next = teaseResume;
  teaseResume = null;
  playSuck(false, () => {
    stopSuck();
    resumeAmbient();
    thawPace(performance.now());
    document.body.classList.remove("is-singularity", "is-sucked", "is-returning", "pinch-ok");
    singularityLock = false;
    teaseChosen = false;
    next?.();
    input.focus();
  });
  setBedSuspended(false);
}

function onSingularityKey(event: KeyboardEvent): void {
  if (!teaseCard) return;
  const buttons = [...teaseCard.querySelectorAll("button")];
  const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (event.key === "ArrowDown" || event.key === "ArrowRight") {
    const next = buttons[Math.min(buttons.length - 1, (index < 0 ? -1 : index) + 1)];
    next?.focus();
    return;
  }
  if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
    const next = buttons[Math.max(0, (index < 0 ? 1 : index) - 1)];
    next?.focus();
    return;
  }
  if (event.key === "1") {
    chooseTease("done");
    return;
  }
  if (event.key === "2") {
    chooseTease("stay");
    return;
  }
  if (event.key === "Enter") {
    const choice = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.choice : undefined;
    if (choice === "done" || choice === "stay") chooseTease(choice);
    else chooseTease("done");
  }
}

function handleFeedback(raw: string, current: Extract<Phase, { type: "feedback" }>): void {
  thawPace(performance.now());
  if (raw.trim().toLowerCase() === "b") return showMenu();
  if (current.correct) {
    startPlay(current.ctx);
    return;
  }
  startPlay(current.ctx, current.problem);
}

function handle(raw: string): void {
  switch (phase.type) {
    case "welcome":
      if (raw.trim().toLowerCase() === "test") {
        toggleTestMode();
        enterMenu(
          testMode
            ? "Test mode. Every topic is open, and your saved score stays put."
            : "Fresh player. Your saved score is still in this browser. Reload to return to it.",
        );
        return;
      }
      if (raw.trim().toLowerCase() === "new") {
        leaveTestForFresh();
        enterMenu("New player screen. Your saved score is still in this browser. Reload to return to it.");
        return;
      }
      if (raw.trim().toLowerCase() === "unlockall") applyFullUnlock();
      enterMenu();
      return;
    case "menu":
      handleMenu(raw);
      return;
    case "ask-level":
      handleLevel(raw, phase);
      return;
    case "ask-digits":
      handleDigits(raw, phase.op);
      return;
    case "ask-dividend":
      handleDividend(raw);
      return;
    case "ask-divisor":
      handleDivisor(raw, phase.dividendDigits);
      return;
    case "answer":
      handleAnswer(raw, phase);
      return;
    case "feedback":
      handleFeedback(raw, phase);
      return;
    case "secret":
      handleSecret(raw, phase);
      return;
    case "ask-name":
      handleName(raw, phase.editing);
      return;
    case "board":
      showMenu();
      return;
    case "confirm-reset":
      if (raw.trim().toLowerCase() === "reset") {
        if (testMode) {
          enterTestMode();
          showMenu("Test mode leaves your saved score alone.");
        } else {
          progress = clearProgress();
          resetStreak();
          paintStreak(0, false);
          renderChrome();
          showMenu("Score cleared.");
        }
      } else {
        showMenu("Cancelled.");
      }
      return;
    case "bye":
      showMenu();
      return;
    default: {
      const unknown: never = phase;
      throw new Error(`Unknown phase ${String(unknown)}`);
    }
  }
}

function syncAnswerCaret(): void {
  form.classList.toggle("has-answer", input.value.length > 0);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  resumeSound();
  if (picker.open) return;
  if (singularityLock || glowLock) {
    input.value = "";
    syncAnswerCaret();
    return;
  }
  if (matrixStep?.kind === "grid") {
    submitGrid();
    return;
  }
  const raw = input.value;
  input.value = "";
  syncAnswerCaret();
  handle(raw);
  dismissSystemKeyboard();
  if (!answerGrid.querySelector("input")) input.focus();
});

answerGrid.addEventListener("keydown", (event) => {
  if (matrixStep?.kind !== "grid") return;
  const inputs = gridInputs();
  const index = inputs.indexOf(event.target as HTMLInputElement);
  if (index < 0) return;
  const { rows, cols } = matrixStep;
  const row = Math.floor(index / cols);
  const col = index % cols;
  let next = index;
  if (event.key === "ArrowRight") next = col + 1 < cols ? index + 1 : index;
  else if (event.key === "ArrowLeft") next = col > 0 ? index - 1 : index;
  else if (event.key === "ArrowDown") next = row + 1 < rows ? index + cols : index;
  else if (event.key === "ArrowUp") next = row > 0 ? index - cols : index;
  else if (event.key === "Tab") next = event.shiftKey ? Math.max(0, index - 1) : Math.min(inputs.length - 1, index + 1);
  else if (event.key === "Backspace" && inputs[index]?.value === "" && index > 0) next = index - 1;
  else return;
  if (event.key !== "Tab" && event.key !== "Backspace" && next === index) return;
  event.preventDefault();
  if (next !== index) inputs[next]?.focus();
});

input.addEventListener("input", syncAnswerCaret);

function refocusCommand(event: Event): void {
  if (singularityLock) {
    const cardTarget = event.target;
    if (cardTarget instanceof Element && cardTarget.closest(".singularity-card")) return;
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
    return;
  }
  const target = event.target;
  if (target instanceof Element && target.closest("#cmd, .answer-grid, .keypad, #mute, #music-note, #music-modal")) return;
  const touch = event instanceof PointerEvent && event.pointerType === "touch";
  if (!touch && event.type !== "click" && event.cancelable) event.preventDefault();
  input.focus({ preventScroll: true });
}

document.addEventListener("pointerdown", refocusCommand, true);
document.addEventListener("mousedown", refocusCommand, true);
document.addEventListener("click", refocusCommand, true);
document.addEventListener("focusin", (event) => {
  if (phase.type !== "answer" || singularityLock) return;
  const target = event.target;
  if (target === input) return;
  if (target instanceof Element && target.closest("#cmd, .answer-grid, .keypad, #mute, #music-note, #music-modal, .singularity-card")) return;
  input.focus({ preventScroll: true });
});
document.addEventListener("click", (event) => {
  if (phase.type !== "welcome") return;
  // Enter already clicks the submit button. Ignore that click so it does not submit twice.
  if (event.target instanceof Element && event.target.closest("#composer, .keypad, #music-note, #music-modal")) return;
  form.requestSubmit();
});

document.addEventListener("keydown", (event) => {
  if (picker.open) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeMusicPicker(false);
    }
    return;
  }
  if (singularityLock) {
    event.preventDefault();
    event.stopPropagation();
    input.value = "";
    syncAnswerCaret();
    onSingularityKey(event);
    return;
  }
  if (glowLock) {
    event.preventDefault();
    input.value = "";
    syncAnswerCaret();
    return;
  }
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (matrixStep?.kind === "grid") {
    if (event.key === "Escape") {
      event.preventDefault();
      showShapeStep();
    }
    return;
  }
  const empty = input.value.length === 0;
  if (empty && phase.type === "answer" && upperTier(phase.problem.tierId)) {
    if (event.key === "Escape" || event.key === "b" || event.key === "B") {
      event.preventDefault();
      showMenu();
      return;
    }
  }
  if (event.key !== "m" && event.key !== "M") return;
  if (!empty) return;
  event.preventDefault();
  toggleMute();
  setSoundMuted();
  syncMuteButton();
}, true);

muteButton.addEventListener("click", (event) => {
  if (singularityLock) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  resumeSound();
  toggleMute();
  setSoundMuted();
  syncMuteButton();
});

bootSong();
bindMusicPicker();
syncMusicNote();
window.setInterval(followPace, 250);

function keypadQuery(): KeysetInput {
  if (phase.type !== "answer") return { phase: phase.type };
  const problem = phase.problem;
  return {
    phase: "answer",
    tierId: problem.tierId,
    formatHint: problem.formatHint,
    accept: problem.accept,
    choice: problem.choice
      ? {
          options: problem.choice.options.map((option) => ({
            token: option.token,
            label: option.label,
            letter: option.letter,
          })),
        }
      : undefined,
    matrix: matrixStep?.kind,
    arithmeticOp: problem.tierId === "arithmetic" ? phase.ctx.arithmetic?.op : undefined,
    visualKind: problem.visual?.kind,
  };
}

function syncInputMode(): void {
  const mode = !isTouchInput() || isSystemKeyboardOpen() ? "text" : "none";
  input.inputMode = mode;
  for (const cell of gridInputs()) cell.inputMode = isTouchInput() ? "none" : "text";
}

function activeField(): HTMLInputElement {
  const active = document.activeElement;
  if (active instanceof HTMLInputElement && answerGrid.contains(active)) return active;
  return input;
}

refreshKeypad = mountKeypad({
  root: must<HTMLElement>("#keypad"),
  preview: must<HTMLElement>("#radical-preview"),
  input,
  getQuery: keypadQuery,
  getTarget: activeField,
  onEnter: () => form.requestSubmit(),
  onGesture: () => resumeSound(),
  onMenu: () => {
    input.value = "";
    syncAnswerCaret();
    showMenu();
  },
  isLocked: () => singularityLock || glowLock,
  onMode: () => {
    syncInputMode();
    renderChrome();
    if (phase.type === "answer") {
      showProblem(phase.problem);
      renderVisual(stage, playVisual(phase.problem));
      refreshKeypad();
    }
    syncAnswerInk(currentStreak());
  },
}).refresh;

consumeSessionQuery();
renderChrome();
paintStreak(0, false);
window.addEventListener("resize", () => syncAnswerInk(currentStreak()));
new ResizeObserver(() => syncAnswerInk(currentStreak())).observe(form);
const streakPreview = currentStreak();
if (streakPreview >= STREAK_SHOW_AT) paintStreak(streakPreview, false);
maybePostHigh();
showWelcome();
input.focus();
