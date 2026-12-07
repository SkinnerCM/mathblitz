import "./style.css";
import { WELCOME_ART } from "./art";
import { gradeAnswer } from "./check";
import {
  ADD_DIGIT_MAX,
  DIVIDEND_MAX,
  MUL_DIGIT_MAX,
  makeProblem,
  validateArithmeticOptions,
  type ArithmeticOptions,
  type Op,
} from "./generators";
import { mulberry32, type Rng } from "./rng";
import { applyResult, highestUnlocked, TIERS, type Progress } from "./state/progression";
import { clearProgress, loadProgress, saveProgress } from "./state/storage";
import type { Problem, TierId } from "./types";
import { renderVisual } from "./ui/visuals";

const rng: Rng = createRng();
let progress: Progress = loadProgress();

const scroll = must<HTMLElement>("#scroll");
const stage = must<HTMLElement>("#stage");
const status = must<HTMLElement>("#status");
const tierLabel = must<HTMLElement>("#tier-label");
const form = must<HTMLFormElement>("#composer");
const input = must<HTMLInputElement>("#cmd");
const choicesHost = must<HTMLElement>("#choices");

interface PlayContext {
  tierId: TierId;
  arithmetic?: ArithmeticOptions;
}

type Phase =
  | { type: "welcome" }
  | { type: "menu" }
  | { type: "ask-digits"; op: Exclude<Op, "div"> }
  | { type: "ask-dividend" }
  | { type: "ask-divisor"; dividendDigits: number }
  | { type: "answer"; problem: Problem; ctx: PlayContext }
  | { type: "feedback"; problem: Problem; ctx: PlayContext; correct: boolean }
  | { type: "confirm-reset" }
  | { type: "bye" };

let phase: Phase = { type: "welcome" };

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

function say(text: string): void {
  const pre = document.createElement("pre");
  pre.className = "log";
  pre.textContent = text;
  scroll.append(pre);
  scroll.scrollTop = scroll.scrollHeight;
}

function sayArt(text: string): void {
  const wrap = document.createElement("div");
  wrap.className = "banner";
  const pre = document.createElement("pre");
  pre.textContent = text;
  wrap.append(pre);
  scroll.append(wrap);
  scroll.scrollTop = scroll.scrollHeight;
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

function renderChrome(): void {
  const tier = highestUnlocked(progress);
  status.textContent = `score ${progress.score}    best ${progress.highWater}    tier ${tier.level} ${tier.title}`;
  tierLabel.textContent = tier.level === 1 ? "terminal" : tier.title.toLowerCase();
  const classes: string[] = [];
  for (let level = 1; level <= tier.level; level += 1) classes.push(`tier-${level}`);
  document.body.className = classes.join(" ");
}

function showWelcome(): void {
  phase = { type: "welcome" };
  renderVisual(stage, undefined);
  sayArt(WELCOME_ART);
  say("             ***Welcome to MathBlitz!!***");
  if (progress.score !== 0 || progress.highWater > 0) {
    const tier = highestUnlocked(progress);
    say(`Score restored: ${progress.score} (best ${progress.highWater}, tier ${tier.level} ${tier.title}).`);
  }
  say("\nPress Enter to continue.");
  setChoices([{ label: "continue", submit: "" }]);
}

function menuText(): string {
  const lines = ["", "Main menu", "---------", "1) Addition", "2) Subtraction", "3) Multiplication", "4) Division"];
  TIERS.slice(1).forEach((tier, index) => {
    const key = String(index + 5);
    if (progress.highWater >= tier.minScore) lines.push(`${key}) ${tier.title}`);
    else lines.push(`   ${tier.title} — unlocks at best ${tier.minScore}`);
  });
  const tier = highestUnlocked(progress);
  lines.push("");
  lines.push(`Score: ${progress.score}    Best: ${progress.highWater}`);
  lines.push(`Tier ${tier.level}: ${tier.title}`);
  lines.push("Tiers stay unlocked once your best score reaches them.");
  lines.push("A wrong answer costs 100 points and does not lock a tier.");
  lines.push("");
  lines.push("Which arithmetic operation would you like to practice?");
  lines.push("Enter a number, Q to quit, or RESET to clear your score.");
  return lines.join("\n");
}

function showMenu(): void {
  phase = { type: "menu" };
  renderVisual(stage, undefined);
  say(menuText());
  const buttons: { label: string; submit: string }[] = [
    { label: "1 add", submit: "1" },
    { label: "2 sub", submit: "2" },
    { label: "3 mul", submit: "3" },
    { label: "4 div", submit: "4" },
  ];
  TIERS.slice(1).forEach((tier, index) => {
    if (progress.highWater >= tier.minScore) {
      buttons.push({ label: `${index + 5} ${tier.title}`, submit: String(index + 5) });
    }
  });
  buttons.push({ label: "quit", submit: "Q" });
  setChoices(buttons);
}

function askDigits(op: Exclude<Op, "div">): void {
  phase = { type: "ask-digits", op };
  renderVisual(stage, undefined);
  const title = op === "add" ? "Addition" : op === "sub" ? "Subtraction" : "Multiplication";
  const verb = op === "add" ? "adding" : op === "sub" ? "subtracting" : "multiplying";
  const max = op === "mul" ? MUL_DIGIT_MAX : ADD_DIGIT_MAX;
  say(
    `\n*** Welcome to MathBlitz: ${title} ***\n\nHow many digits would you like to practice ${verb}?\nEnter an integer from 1 to ${max} (exactly that many digits), or B to return to the menu.`,
  );
  setChoices([{ label: "menu", submit: "B" }]);
}

function askDividend(): void {
  phase = { type: "ask-dividend" };
  renderVisual(stage, undefined);
  say(
    `\n*** Welcome to MathBlitz: Division ***\n\nPlease enter 2 or greater (up to ${DIVIDEND_MAX}) for the number of digits of the dividend, or B to return to the menu.`,
  );
  setChoices([{ label: "menu", submit: "B" }]);
}

function askDivisor(dividendDigits: number): void {
  phase = { type: "ask-divisor", dividendDigits };
  say(`How many digits would you like the divisor to be? Enter an integer from 1 to ${dividendDigits}, or B to return.`);
  setChoices([{ label: "menu", submit: "B" }]);
}

function startPlay(ctx: PlayContext, problem = makeProblem(ctx.tierId, rng, ctx.arithmetic)): void {
  phase = { type: "answer", problem, ctx };
  say(`\n${problem.prompt}`);
  renderVisual(stage, problem.visual);
  say("Answer, then Enter. B returns to the menu.");
  setChoices([{ label: "menu", submit: "B" }]);
}

function award(correct: boolean): void {
  const result = applyResult(progress, correct);
  progress = result.progress;
  saveProgress(progress);
  renderChrome();
  say(`\nScore: ${progress.score}`);
  for (const tier of result.unlocked) {
    say(`>> TIER ${tier.level} UNLOCKED: ${tier.title}`);
  }
}

function handleMenu(raw: string): void {
  const cmd = raw.trim();
  const lower = cmd.toLowerCase();
  if (lower === "q") {
    phase = { type: "bye" };
    const tier = highestUnlocked(progress);
    renderVisual(stage, undefined);
    say(
      `Thanks for playing MathBlitz.\nFinal score: ${progress.score}\nBest: ${progress.highWater}\nYou reached tier ${tier.level}: ${tier.title}.\n\nPress Enter to play again.`,
    );
    setChoices([{ label: "play again", submit: "" }]);
    return;
  }
  if (lower === "reset") {
    phase = { type: "confirm-reset" };
    say("Type RESET again to clear your score and unlocked tiers. Anything else cancels.");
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
  if (!/^\d+$/.test(cmd)) {
    say("Please enter a number, Q to quit, or RESET.");
    return;
  }
  const n = Number(cmd);
  if (n === 1) return askDigits("add");
  if (n === 2) return askDigits("sub");
  if (n === 3) return askDigits("mul");
  if (n === 4) return askDividend();
  const tier = TIERS[n - 4];
  if (!tier || n < 5) {
    say("Please enter a menu number, Q to quit, or RESET.");
    return;
  }
  if (progress.highWater < tier.minScore) {
    say(`${tier.title} is locked. Reach a best score of ${tier.minScore}. Your best is ${progress.highWater}.`);
    return;
  }
  startPlay({ tierId: tier.id });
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
    say("Please enter only a positive integer!");
    return;
  }
  const options: ArithmeticOptions = { op, digits };
  const error = validateArithmeticOptions(options);
  if (error) {
    say(error);
    return;
  }
  startPlay({ tierId: "arithmetic", arithmetic: options });
}

function handleDividend(raw: string): void {
  if (raw.trim().toLowerCase() === "b") return showMenu();
  const digits = readWholeNumber(raw);
  if (digits === null) {
    say("Please enter only a positive integer!");
    return;
  }
  const error = validateArithmeticOptions({ op: "div", dividendDigits: digits, divisorDigits: 1 });
  if (error && (digits < 2 || digits > DIVIDEND_MAX)) {
    say(error);
    return;
  }
  if (digits < 2 || digits > DIVIDEND_MAX) {
    say(`Please enter an integer from 2 to ${DIVIDEND_MAX}.`);
    return;
  }
  askDivisor(digits);
}

function handleDivisor(raw: string, dividendDigits: number): void {
  if (raw.trim().toLowerCase() === "b") return showMenu();
  const digits = readWholeNumber(raw);
  if (digits === null) {
    say("Please enter only a positive integer!");
    return;
  }
  const options: ArithmeticOptions = { op: "div", dividendDigits, divisorDigits: digits };
  const error = validateArithmeticOptions(options);
  if (error) {
    say(error);
    return;
  }
  startPlay({ tierId: "arithmetic", arithmetic: options });
}

function handleAnswer(raw: string, current: Extract<Phase, { type: "answer" }>): void {
  if (raw.trim().toLowerCase() === "b") return showMenu();
  const grade = gradeAnswer(current.problem, raw);
  if (grade === "invalid") {
    say(current.problem.tolerance <= 0 ? "Please enter integer values only!" : current.problem.formatHint);
    return;
  }
  award(grade === "correct");
  phase = { type: "feedback", problem: current.problem, ctx: current.ctx, correct: grade === "correct" };
  if (grade === "correct") {
    say("Congratulations! Enter B to return to the previous menu, or enter any other key to try another problem:");
    setChoices([
      { label: "another", submit: "" },
      { label: "menu", submit: "B" },
    ]);
    return;
  }
  say("Oooof! Not quite. Enter B to return to the previous menu, or enter any other key to try again:");
  setChoices([
    { label: "try again", submit: "" },
    { label: "menu", submit: "B" },
  ]);
}

function handleFeedback(raw: string, current: Extract<Phase, { type: "feedback" }>): void {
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
      showMenu();
      return;
    case "menu":
      handleMenu(raw);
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
    case "confirm-reset":
      if (raw.trim().toLowerCase() === "reset") {
        progress = clearProgress();
        renderChrome();
        say("Score cleared.");
      } else {
        say("Cancelled.");
      }
      showMenu();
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

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const raw = input.value;
  input.value = "";
  say(`> ${raw}`);
  handle(raw);
  input.focus();
});

renderChrome();
showWelcome();
input.focus();
