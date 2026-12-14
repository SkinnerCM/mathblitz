import { HINT_PI, HINT_ROOT } from "../generators/format";

export type PadAction = "backspace" | "enter" | "menu" | "keyboard";

export interface PadKey {
  id: string;
  label: string;
  /** Text passed to insertKey. Omitted for enter and menu. */
  insert?: string;
  action?: PadAction;
  /** Spoken name when the visible label is only a letter. */
  ariaLabel?: string;
}

export interface KeysetChoice {
  token: string;
  label: string;
  letter?: string;
}

export interface KeysetInput {
  phase:
    | "welcome"
    | "menu"
    | "ask-level"
    | "ask-digits"
    | "ask-dividend"
    | "ask-divisor"
    | "answer"
    | "feedback"
    | "secret"
    | "confirm-reset"
    | "bye"
    | string;
  tierId?: string;
  formatHint?: string;
  accept?: readonly string[];
  choice?: { options: readonly KeysetChoice[] };
  matrix?: "shape" | "grid";
  /** Set for an arithmetic drill. Only subtraction gets a minus key. */
  arithmeticOp?: "add" | "sub" | "mul" | "div";
  /** Problem figure. Exponent-rule figures use the integer pad. */
  visualKind?: string;
}

export interface Caret {
  value: string;
  caret: number;
}

const DIGITS = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "0"] as const;

function key(id: string, label: string, insert: string, ariaLabel?: string): PadKey {
  return ariaLabel ? { id, label, insert, ariaLabel } : { id, label, insert };
}

function digits(): PadKey[] {
  return DIGITS.map((digit) => key(digit, digit, digit));
}

function backspace(): PadKey {
  return { id: "backspace", label: "⌫", action: "backspace", ariaLabel: "Backspace" };
}

function enter(): PadKey {
  return { id: "enter", label: "enter", action: "enter", ariaLabel: "Enter" };
}

function menuKey(): PadKey {
  return { id: "menu", label: "menu", action: "menu", ariaLabel: "Menu" };
}

function keyboardKey(): PadKey {
  return { id: "keyboard", label: "keyboard", action: "keyboard", ariaLabel: "Keyboard" };
}

/** Free text is the menu, the name prompt, and the typed RESET confirmation. */
export function allowsSystemKeyboard(phase: string): boolean {
  return phase === "menu" || phase === "ask-name" || phase === "confirm-reset";
}

function wantsRoot(input: KeysetInput): boolean {
  if (input.tierId === "arithmetic") return false;
  if (input.tierId === "trigonometry") return true;
  if (input.formatHint === HINT_ROOT) return true;
  return input.accept?.some((form) => /sqrt|√|root/i.test(form)) ?? false;
}

function wantsPi(input: KeysetInput): boolean {
  if (input.tierId === "arithmetic") return false;
  if (input.tierId === "trigonometry") return true;
  if (input.formatHint === HINT_PI) return true;
  return input.accept?.some((form) => /pi|π/i.test(form)) ?? false;
}

function choiceKeys(input: KeysetInput): PadKey[] {
  return (input.choice?.options ?? []).map((option) => {
    const spoken = option.letter ? `${option.label} (${option.letter})` : option.label;
    return key(`choice:${option.token}`, option.token, option.token, spoken);
  });
}

function symbolKeys(input: KeysetInput): PadKey[] {
  const root = wantsRoot(input);
  const pi = wantsPi(input);
  const keys: PadKey[] = [];
  if (root) keys.push(key("sqrt", "√", "sqrt", "Square root"));
  if (pi) keys.push(key("pi", "π", "pi", "Pi"));
  if (root || pi) {
    keys.push(key("lparen", "(", "("));
    keys.push(key("rparen", ")", ")"));
  }
  return keys;
}

/** Digits, backspace, enter, and menu. Minus only when answers can be negative. */
function integerPad(withMinus: boolean): PadKey[] {
  const keys: PadKey[] = [...digits(), backspace(), enter(), menuKey()];
  if (withMinus) keys.push(key("minus", "−", "-", "Minus"));
  return keys;
}

/** Keys for the current phase. Arithmetic never includes √, π, a decimal point, or a slash. */
export function keyset(input: KeysetInput): PadKey[] {
  const phase = input.phase;
  if (phase === "welcome" || phase === "bye") return [enter()];
  if (phase === "menu") {
    return [
      ...digits(),
      backspace(),
      enter(),
      key("q", "Q", "Q", "Quit"),
      keyboardKey(),
    ];
  }
  if (phase === "ask-name") return [keyboardKey(), backspace(), enter()];
  if (phase === "ask-level" || phase === "ask-digits" || phase === "ask-dividend" || phase === "ask-divisor") {
    return integerPad(false);
  }
  if (phase === "feedback") return [enter(), menuKey()];
  if (phase === "secret") return [key("y", "Y", "Y"), key("n", "N", "N"), backspace(), enter(), key("b", "B", "B", "Back to menu")];
  if (phase === "confirm-reset") return [keyboardKey(), backspace(), enter()];
  if (phase !== "answer") return [enter()];

  if (input.choice && input.choice.options.length > 0) {
    return [...choiceKeys(input), backspace(), enter(), menuKey()];
  }
  if (input.matrix === "grid") {
    return [...digits(), key("minus", "−", "-", "Minus"), backspace(), enter(), menuKey()];
  }
  if (input.matrix === "shape") {
    return [...digits(), key("comma", ",", ","), backspace(), enter(), menuKey()];
  }
  if (input.tierId === "arithmetic") {
    return integerPad(input.arithmeticOp === "sub");
  }
  // Exponent rules and Roots & Exponents answers are positive integers.
  // A roots hint that asks for √ still keeps the square-root key.
  if (input.visualKind === "powers" || (input.tierId === "roots" && !wantsRoot(input) && !wantsPi(input))) {
    return integerPad(false);
  }

  const keys: PadKey[] = [
    ...symbolKeys(input),
    ...digits(),
    key("minus", "−", "-", "Minus"),
    key("dot", ".", "."),
    key("slash", "/", "/"),
    key("comma", ",", ","),
    backspace(),
    enter(),
    menuKey(),
  ];
  return keys;
}

/** Insert one pad code at the caret. "sqrt" writes √ and "pi" writes π. */
export function insertKey(value: string, caret: number, code: string): Caret {
  const at = Math.max(0, Math.min(Number.isFinite(caret) ? Math.trunc(caret) : 0, value.length));
  if (code === "backspace") {
    if (at === 0) return { value, caret: 0 };
    return { value: value.slice(0, at - 1) + value.slice(at), caret: at - 1 };
  }
  if (code === "enter" || code === "menu") return { value, caret: at };
  const text = code === "sqrt" ? "√" : code === "pi" ? "π" : code;
  return { value: value.slice(0, at) + text + value.slice(at), caret: at + text.length };
}

export interface PreviewPiece {
  text: string;
  overline: boolean;
}

/**
 * Split an answer so each radicand can sit under a bar.
 * √3/2 overlines 3. √(3/2) overlines 3/2. Text with no √ returns an empty list.
 */
export function radicalPieces(value: string): PreviewPiece[] {
  if (!value.includes("√")) return [];
  const pieces: PreviewPiece[] = [];
  let i = 0;
  while (i < value.length) {
    if (value[i] !== "√") {
      const start = i;
      while (i < value.length && value[i] !== "√") i += 1;
      pieces.push({ text: value.slice(start, i), overline: false });
      continue;
    }
    pieces.push({ text: "√", overline: false });
    i += 1;
    if (value[i] === "(") {
      let depth = 0;
      const start = i;
      while (i < value.length) {
        const ch = value[i] ?? "";
        if (ch === "(") depth += 1;
        if (ch === ")") depth -= 1;
        i += 1;
        if (depth === 0) break;
      }
      const group = value.slice(start, i);
      const inner = group.startsWith("(") && group.endsWith(")") ? group.slice(1, -1) : group;
      if (inner.length > 0) pieces.push({ text: inner, overline: true });
      continue;
    }
    const start = i;
    while (i < value.length && /[0-9.π]/.test(value[i] ?? "")) i += 1;
    if (i > start) pieces.push({ text: value.slice(start, i), overline: true });
  }
  return pieces;
}

/** A finger is the primary pointer, and no fine pointer is attached. */
export function detectCoarsePointer(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(pointer: coarse)").matches && !window.matchMedia("(any-pointer: fine)").matches;
}

let touchInput = false;
let systemKeyboard = false;
let dismissSystemKeyboardImpl = (): void => {};

/** Hide the phone keyboard. A command has been sent, or the menu button row changed. */
export function dismissSystemKeyboard(): void {
  dismissSystemKeyboardImpl();
}

export function isTouchInput(): boolean {
  return touchInput;
}

export function isSystemKeyboardOpen(): boolean {
  return systemKeyboard;
}

function isTypingKey(event: KeyboardEvent): boolean {
  if (!event.isTrusted) return false;
  if (event.metaKey || event.ctrlKey || event.altKey) return false;
  if (event.key === "Enter" || event.key === "Backspace") return true;
  return event.key.length === 1;
}

export interface KeypadMount {
  root: HTMLElement;
  preview: HTMLElement;
  input: HTMLInputElement;
  getQuery: () => KeysetInput;
  getTarget: () => HTMLInputElement;
  onEnter: () => void;
  onMenu: () => void;
  isLocked: () => boolean;
  /** First line of a tap. Used to unlock audio before preventDefault. */
  onGesture?: () => void;
  onMode?: () => void;
}

function paintPreview(preview: HTMLElement, value: string, enabled: boolean): void {
  const pieces = enabled ? radicalPieces(value) : [];
  const show = pieces.some((piece) => piece.overline);
  preview.classList.toggle("is-on", show);
  preview.replaceChildren();
  if (!show) return;
  for (const piece of pieces) {
    const span = document.createElement("span");
    if (piece.overline) span.className = "bar";
    span.textContent = piece.text;
    preview.append(span);
  }
}

function placeCaret(target: HTMLInputElement, caret: number): void {
  try {
    target.setSelectionRange(caret, caret);
  } catch {
    /* Some input types reject a selection range. The value is already updated. */
  }
}

/** Six equal tracks. A digit spans 2. Backspace and menu span 1 and share the column under 1. */
export const NUMERIC_PAD_TEMPLATE = "repeat(6, minmax(0, 1fr))";

export interface KeypadRowPlan {
  cells: PadKey[];
  template: string;
  spans: number[];
}

interface PaintableRow {
  className: string;
  style: { gridTemplateColumns: string; gridAutoFlow: string };
}

interface PaintableButton {
  style: { gridColumn: string };
}

function equalPlan(cells: PadKey[]): KeypadRowPlan | null {
  if (cells.length === 0) return null;
  return {
    cells,
    template: `repeat(${cells.length}, minmax(0, 1fr))`,
    spans: cells.map(() => 1),
  };
}

function spanPlan(cells: PadKey[], spans: number[]): KeypadRowPlan | null {
  if (cells.length === 0) return null;
  return { cells, template: NUMERIC_PAD_TEMPLATE, spans };
}

/**
 * Touch-pad rows. A digit pad always ends with four rows:
 * 7 8 9, 4 5 6, 1 2 3, then backspace, menu, 0, enter.
 * Symbol, operator, and letter rows sit above that block.
 */
function keypadRows(keys: readonly PadKey[]): KeypadRowPlan[] {
  const byId = new Map(keys.map((pad) => [pad.id, pad]));
  const take = (...ids: string[]): PadKey[] => ids.flatMap((id) => {
    const pad = byId.get(id);
    if (!pad) return [];
    byId.delete(id);
    return [pad];
  });
  const plans: KeypadRowPlan[] = [];
  const push = (plan: KeypadRowPlan | null): void => {
    if (plan) plans.push(plan);
  };

  push(equalPlan(take("sqrt", "pi", "lparen", "rparen")));
  const choices = keys.filter((pad) => pad.id.startsWith("choice:") && byId.has(pad.id));
  for (const pad of choices) byId.delete(pad.id);
  push(equalPlan(choices));

  if (byId.has("7")) {
    push(equalPlan(take("minus", "dot", "slash", "comma")));
    push(equalPlan(take("y", "n", "q", "reset", "keyboard", "b")));
    const numericIds = new Set(["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", "backspace", "menu", "enter"]);
    const extra = keys.filter((pad) => byId.has(pad.id) && !numericIds.has(pad.id));
    for (const pad of extra) byId.delete(pad.id);
    push(equalPlan(extra));

    const digitRow = (...ids: string[]): void => {
      const cells = take(...ids);
      push(spanPlan(cells, cells.map(() => 2)));
    };
    digitRow("7", "8", "9");
    digitRow("4", "5", "6");
    digitRow("1", "2", "3");

    const backspaceKey = take("backspace")[0];
    const menu = take("menu")[0];
    const zero = take("0")[0];
    const enterKey = take("enter")[0];
    const bottom: PadKey[] = [];
    const spans: number[] = [];
    if (backspaceKey && menu) {
      bottom.push(backspaceKey, menu);
      spans.push(1, 1);
    } else if (backspaceKey) {
      bottom.push(backspaceKey);
      spans.push(2);
    } else if (menu) {
      bottom.push(menu);
      spans.push(2);
    }
    if (zero) {
      bottom.push(zero);
      spans.push(2);
    }
    if (enterKey) {
      bottom.push(enterKey);
      spans.push(2);
    }
    push(spanPlan(bottom, spans));
  } else {
    push(equalPlan(take("y", "n", "q", "reset", "keyboard")));
    push(equalPlan(take("b", "backspace", "menu", "enter")));
    const rest = keys.filter((pad) => byId.has(pad.id));
    for (const pad of rest) byId.delete(pad.id);
    push(equalPlan(rest));
  }
  return plans;
}

export interface KeypadCellPlan {
  key: PadKey;
  span: number;
}

export interface KeypadGridPlan {
  template: string;
  /** Digit rows share one 6-column grid so their tracks cannot drift apart. */
  shared: boolean;
  cells: KeypadCellPlan[];
}

/** Merge the four digit rows onto one grid. Other rows stay separate and above it. */
export function keypadLayout(keys: readonly PadKey[]): KeypadGridPlan[] {
  const plans = keypadRows(keys);
  const grids: KeypadGridPlan[] = [];
  let index = 0;
  while (index < plans.length) {
    const plan = plans[index];
    if (!plan || plan.template !== NUMERIC_PAD_TEMPLATE) {
      if (plan) {
        grids.push({
          template: plan.template,
          shared: false,
          cells: plan.cells.map((key, cell) => ({ key, span: plan.spans[cell] ?? 1 })),
        });
      }
      index += 1;
      continue;
    }
    const cells: KeypadCellPlan[] = [];
    while (index < plans.length && plans[index]?.template === NUMERIC_PAD_TEMPLATE) {
      const row = plans[index];
      if (!row) break;
      row.cells.forEach((key, cell) => {
        cells.push({ key, span: row.spans[cell] ?? 1 });
      });
      index += 1;
    }
    grids.push({ template: NUMERIC_PAD_TEMPLATE, shared: true, cells });
  }
  return grids;
}

/** Write one grid and the span of every button in it. The dock renderer calls only this. */
export function paintKeypadGrid(
  row: PaintableRow,
  buttons: readonly PaintableButton[],
  plan: KeypadGridPlan,
): void {
  row.className = plan.shared ? "pad-row pad-grid" : "pad-row";
  row.style.gridTemplateColumns = plan.template;
  row.style.gridAutoFlow = "row";
  const stamp = plan.shared || plan.cells.some((cell) => cell.span !== 1);
  if (!stamp) return;
  buttons.forEach((button, index) => {
    button.style.gridColumn = `span ${plan.cells[index]?.span ?? 1}`;
  });
}

/**
 * Build the dock and keep it in touch mode only.
 * Returns refresh(), which rebuilds keys after a phase change.
 */
export function mountKeypad(mount: KeypadMount): { refresh: () => void } {
  const { root, preview, input } = mount;
  root.replaceChildren();

  const setTouch = (next: boolean): void => {
    if (touchInput === next) return;
    touchInput = next;
    root.hidden = !next;
    document.body.classList.toggle("touch-input", next);
    render();
    publishHeight();
    paintPreview(preview, input.value, next);
    mount.onMode?.();
  };

  const sideDock = (): boolean =>
    document.body.classList.contains("is-centered")
    && window.matchMedia("(orientation: landscape) and (max-height: 520px)").matches;

  const publishHeight = (): void => {
    // A side column is not a bottom dock. --keypad-h is only the space under the playfield.
    // The phone keyboard replaces the pad, so that reserved strip goes away with it.
    const height = root.hidden || sideDock() || systemKeyboard ? 0 : root.getBoundingClientRect().height;
    document.documentElement.style.setProperty("--keypad-h", `${Math.ceil(height)}px`);
  };

  const syncKeyboardViewport = (): void => {
    const style = document.documentElement.style;
    if (!systemKeyboard) {
      style.setProperty("--keyboard-viewport", "100dvh");
      style.setProperty("--keyboard-offset", "0px");
      document.body.classList.remove("keyboard-open");
      publishHeight();
      return;
    }
    const viewport = window.visualViewport;
    const height = viewport ? viewport.height : window.innerHeight;
    const offset = viewport ? viewport.offsetTop : 0;
    style.setProperty("--keyboard-viewport", `${Math.round(height)}px`);
    style.setProperty("--keyboard-offset", `${Math.round(offset)}px`);
    document.body.classList.add("keyboard-open");
    publishHeight();
  };

  const closeSystemKeyboard = (): void => {
    if (!systemKeyboard) return;
    systemKeyboard = false;
    if (touchInput) input.inputMode = "none";
    syncKeyboardViewport();
    input.blur();
  };
  dismissSystemKeyboardImpl = closeSystemKeyboard;

  const openSystemKeyboard = (): void => {
    if (mount.isLocked()) return;
    if (!allowsSystemKeyboard(mount.getQuery().phase)) return;
    systemKeyboard = true;
    input.inputMode = "text";
    syncKeyboardViewport();
    input.focus({ preventScroll: true });
  };

  const apply = (pad: PadKey): void => {
    closeSystemKeyboard();
    if (mount.isLocked()) return;
    if (pad.action === "enter") {
      mount.onEnter();
      return;
    }
    if (pad.action === "menu") {
      mount.onMenu();
      return;
    }
    const target = mount.getTarget();
    const start = target.selectionStart ?? target.value.length;
    const end = target.selectionEnd ?? start;
    const selected = start !== end;
    const base = selected ? target.value.slice(0, start) + target.value.slice(end) : target.value;
    const replaces = pad.id.startsWith("choice:") || pad.id === "q" || pad.id === "reset" || pad.id === "y" || pad.id === "n" || pad.id === "b";
    const next = replaces
      ? { value: pad.insert ?? "", caret: (pad.insert ?? "").length }
      : pad.action === "backspace" && selected
        ? { value: base, caret: start }
        : insertKey(base, start, pad.action === "backspace" ? "backspace" : (pad.insert ?? ""));
    target.value = next.value;
    placeCaret(target, next.caret);
    target.dispatchEvent(new Event("input", { bubbles: true }));
  };

  const makeButton = (pad: PadKey): HTMLButtonElement => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pad-key";
    button.dataset.key = pad.id;
    button.textContent = pad.label;
    if (pad.ariaLabel) button.setAttribute("aria-label", pad.ariaLabel);
    if (pad.id.startsWith("choice:")) button.classList.add("is-word");
    if (pad.id === "enter") button.classList.add("is-enter");
    if (pad.id === "menu" || pad.id === "b") button.classList.add("is-quiet");
    if (pad.id === "keyboard") button.classList.add("is-keyboard");
    button.addEventListener("pointerdown", (event) => {
      mount.onGesture?.();
      // Keep the button from taking focus. The keyboard key still opens the
      // field from its click, which is the gesture phones use to show a keyboard.
      event.preventDefault();
      event.stopPropagation();
    });
    button.addEventListener("pointerup", (event) => {
      if (pad.action !== "keyboard") return;
      event.preventDefault();
      event.stopPropagation();
      openSystemKeyboard();
    });
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (pad.action === "keyboard") openSystemKeyboard();
      else apply(pad);
    });
    return button;
  };

  const render = (): void => {
    root.replaceChildren();
    if (!touchInput) return;
    for (const plan of keypadLayout(keyset(mount.getQuery()))) {
      const row = document.createElement("div");
      const buttons = plan.cells.map((cell) => makeButton(cell.key));
      paintKeypadGrid(row, buttons, plan);
      for (const button of buttons) row.append(button);
      root.append(row);
    }
    publishHeight();
  };

  const refresh = (): void => {
    if (!allowsSystemKeyboard(mount.getQuery().phase)) closeSystemKeyboard();
    if (!touchInput) {
      paintPreview(preview, input.value, false);
      return;
    }
    render();
    paintPreview(preview, input.value, true);
  };

  input.addEventListener("input", () => {
    paintPreview(preview, input.value, touchInput);
  });

  input.addEventListener("blur", () => {
    if (!systemKeyboard) return;
    systemKeyboard = false;
    if (touchInput) input.inputMode = "none";
    syncKeyboardViewport();
  });

  document.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType !== "touch") return;
      setTouch(true);
    },
    true,
  );

  document.addEventListener(
    "keydown",
    (event) => {
      if (!isTypingKey(event)) return;
      // Letters from the phone keyboard stay in the touch layout. A hardware
      // keyboard still leaves it, because that keydown happens with the button off.
      if (systemKeyboard) return;
      setTouch(false);
    },
    true,
  );

  const coarse = window.matchMedia("(pointer: coarse)");
  const fine = window.matchMedia("(any-pointer: fine)");
  const onMedia = (): void => {
    setTouch(coarse.matches && !fine.matches);
  };
  coarse.addEventListener("change", onMedia);
  fine.addEventListener("change", onMedia);
  const landscape = window.matchMedia("(orientation: landscape) and (max-height: 520px)");
  landscape.addEventListener("change", () => publishHeight());
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", syncKeyboardViewport);
  viewport?.addEventListener("scroll", syncKeyboardViewport);

  const observer = new ResizeObserver(() => publishHeight());
  observer.observe(root);

  touchInput = detectCoarsePointer();
  root.hidden = !touchInput;
  document.body.classList.toggle("touch-input", touchInput);
  render();
  publishHeight();
  mount.onMode?.();

  return { refresh };
}
