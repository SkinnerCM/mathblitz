let katex: typeof import("katex").default | null = null;
let loading: Promise<void> | null = null;

/**
 * Load KaTeX in a separate chunk. Tier 1 never calls this.
 * A font failure must not reject this promise. The first problem used to stay
 * blank until the next Enter, because rendering waited on document.fonts.load
 * and that load rejects when a KaTeX file 403s. The CSS import still starts
 * the font download, and watchFit measures again when the faces arrive.
 */
export function loadKatex(): Promise<void> {
  if (katex) return Promise.resolve();
  if (!loading) {
    loading = import("katex")
      .then(async (mod) => {
        await import("katex/dist/katex.min.css");
        katex = mod.default;
      })
      .catch((error: unknown) => {
        loading = null;
        throw error;
      });
  }
  return loading;
}

function formulaOf(row: HTMLElement): HTMLElement | null {
  const formula = row.querySelector(".katex-html");
  return formula instanceof HTMLElement ? formula : null;
}

/**
 * Width of the painted formula. KaTeX splits one line into several `.base`
 * chunks, and `.katex-html` is a block, so its scrollWidth can stay at the column
 * while the chunks still stick out the side. After a wrap, the base box is the
 * column and only a child can stick out, so measure those children.
 */
function inkWidth(formula: HTMLElement): number {
  const bases = [...formula.querySelectorAll<HTMLElement>(".base")];
  const pieces = bases.length > 0
    ? bases.flatMap((base) => {
        const kids = [...base.querySelectorAll<HTMLElement>(":scope > *")];
        return kids.length > 0 ? kids : [base];
      })
    : [];
  let left = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  for (const piece of pieces) {
    const box = piece.getBoundingClientRect();
    if (box.width <= 0) continue;
    left = Math.min(left, box.left);
    right = Math.max(right, box.right);
  }
  const span = Number.isFinite(left) && Number.isFinite(right) ? Math.ceil(right - left) : 0;
  return Math.max(formula.scrollWidth, span);
}

/** Scale that puts `needed` pixels of ink into `available` pixels. 1 means it already fits. */
export function fitScale(needed: number, available: number): number {
  if (!(available > 8) || needed <= available + 1) return 1;
  return (available - 2) / needed;
}

function columnWidth(row: HTMLElement): number {
  const screen = Math.max(8, document.documentElement.clientWidth - 20);
  const box = row.clientWidth;
  if (box < 8) return screen;
  return Math.min(box, screen);
}

function katexNode(formula: HTMLElement): HTMLElement | null {
  const node = formula.closest(".katex");
  return node instanceof HTMLElement ? node : null;
}

function resetFit(row: HTMLElement, formula: HTMLElement): void {
  row.classList.remove("is-wrap");
  const node = katexNode(formula);
  const display = formula.closest(".katex-display");
  if (display instanceof HTMLElement) {
    display.style.textAlign = "";
    display.style.overflow = "";
  }
  if (!node) return;
  node.style.transform = "";
  node.style.transformOrigin = "";
  node.style.display = "";
  node.style.width = "";
  node.style.maxWidth = "";
}

/** Last resort when a formula is still wider than the screen at the type floor. */
function paintFit(formula: HTMLElement, available: number): void {
  const node = katexNode(formula);
  if (!node) return;
  const needed = inkWidth(formula);
  const scale = fitScale(needed, available);
  if (scale === 1) return;
  const display = formula.closest(".katex-display");
  if (display instanceof HTMLElement) {
    display.style.textAlign = "left";
    display.style.overflow = "visible";
  }
  node.style.display = "inline-block";
  node.style.width = `${needed}px`;
  node.style.maxWidth = "none";
  node.style.transformOrigin = "top left";
  node.style.transform = `scale(${scale})`;
}

/** Phone type stays readable. Desktop may still step down to fit a long line. */
export function typeFloorPx(touch: boolean): number {
  return touch ? 24 : 10;
}

export function touchType(): boolean {
  return document.body.classList.contains("touch-input")
    || (window.matchMedia("(pointer: coarse)").matches && !window.matchMedia("(any-pointer: fine)").matches);
}

/**
 * Scale a question that actually starts in the top band.
 * A line parked beside the figure is already below that band, and squeezing it
 * toward the band is what made phone type tiny.
 */
export function questionScale(
  boxTop: number,
  boxBottom: number,
  boxHeight: number,
  limit: number,
  touch: boolean,
): number {
  const inBand = boxTop < limit - 8;
  if (!(inBand && boxBottom > limit && boxHeight > 8)) return 1;
  const fit = (limit - boxTop) / boxHeight;
  return Math.max(touch ? 0.85 : 0.42, fit);
}

/** Shrink one row until its formula fits the column. Problems never scroll sideways. */
function shrinkToWidth(row: HTMLElement): void {
  const formula = formulaOf(row);
  if (!formula) return;
  resetFit(row, formula);
  const available = columnWidth(row);
  if (available < 8) return;
  let size = parseFloat(getComputedStyle(row).fontSize);
  if (!Number.isFinite(size) || size <= 0) return;
  const floor = typeFloorPx(touchType());
  for (let pass = 0; pass < 8; pass += 1) {
    const needed = inkWidth(formula);
    if (needed <= available + 1) return;
    const scaled = size * ((available - 1) / needed);
    // A stale layout read repeats the same width. Step down anyway.
    size = scaled < size - 0.25 ? scaled : size * 0.92;
    if (size < floor) {
      row.style.fontSize = `${floor}px`;
      break;
    }
    row.style.fontSize = `${size}px`;
    void row.offsetWidth;
  }
  void row.offsetWidth;
  if (inkWidth(formula) <= available + 1) return;
  // Wrap at the readable floor before scaling. Every topic uses this path.
  row.classList.add("is-wrap");
  void row.offsetWidth;
  if (inkWidth(formula) <= available + 1) return;
  paintFit(formula, available);
}

function fitMath(host: HTMLElement): void {
  host.style.fontSize = "";
  shrinkToWidth(host);
  // The question-mark gap is applied after the first measure, so check once more.
  openEqualsQuestion(host);
  shrinkToWidth(host);
  openEqualsQuestion(host);
}

/**
 * `= ?` loses its space in math mode, and the question glow eats a thin kern.
 * Keep at least 14 CSS pixels of ink-to-ink gap before a following question mark.
 */
function openEqualsQuestion(host: HTMLElement): void {
  const root = host.closest(".log") ?? host;
  const equals = [...root.querySelectorAll<HTMLElement>(".katex-html .mrel")].filter(
    (node) => node.childElementCount === 0 && node.textContent === "=",
  );
  for (const eq of equals) {
    const formula = eq.closest(".katex-html");
    if (!formula) continue;
    const eqBox = eq.getBoundingClientRect();
    const mark = [...formula.querySelectorAll<HTMLElement>(".mclose, .mord")].find((node) => {
      if (node.childElementCount !== 0 || node.textContent !== "?") return false;
      return node.getBoundingClientRect().left >= eqBox.left - 1;
    });
    if (!mark) continue;
    mark.style.marginLeft = "";
    const gap = mark.getBoundingClientRect().left - eq.getBoundingClientRect().right;
    if (gap >= 14) continue;
    mark.style.marginLeft = `${14 - gap}px`;
  }
}

/** Keep a multi-line question in the top band so it does not cover the figure. */
function fitBlock(host: HTMLElement): void {
  const block = host.closest(".log");
  if (!(block instanceof HTMLElement) || !document.querySelector("canvas.live-canvas")) {
    fitMath(host);
    return;
  }
  const rows = [...block.querySelectorAll<HTMLElement>(".math")];
  for (const row of rows) row.style.fontSize = "";
  const box = block.getBoundingClientRect();
  const limit = window.innerHeight * 0.23;
  const touch = touchType();
  const scale = questionScale(box.top, box.bottom, box.height, limit, touch);
  const floor = typeFloorPx(touch);
  for (const row of rows) {
    const size = Math.max(floor, parseFloat(getComputedStyle(row).fontSize) * scale);
    row.style.fontSize = `${size}px`;
    shrinkToWidth(row);
  }
  openEqualsQuestion(host);
  for (const row of rows) shrinkToWidth(row);
  openEqualsQuestion(host);
}

function refitVisible(): void {
  const rows = [...document.querySelectorAll<HTMLElement>(".log .math")];
  const first = rows[0];
  if (!first) return;
  if (document.querySelector("canvas.live-canvas")) {
    fitBlock(first);
    return;
  }
  for (const row of rows) fitMath(row);
}

let watching = false;
function watchFit(): void {
  if (watching) return;
  watching = true;
  window.addEventListener("resize", refitVisible);
  // The first measure often runs on fallback metrics. Real KaTeX fonts load
  // afterward and the line grows past the clip. Measure again when they arrive.
  document.fonts.addEventListener("loadingdone", () => {
    requestAnimationFrame(refitVisible);
  });
}

/** Render one display-math formula into host. A later call for the same host wins. */
export function mountMath(host: HTMLElement, latex: string): void {
  const token = `${Date.now()}-${Math.random()}`;
  host.dataset.tex = token;
  void loadKatex().then(() => {
    if (!host.isConnected || host.dataset.tex !== token || !katex) return;
    host.replaceChildren();
    // `?` is a close atom, so a typed space in `= ?` vanishes. `\,{?}` keeps a real gap.
    const spaced = latex.replace(/(=)\s*\?/g, "$1\\,{?}");
    katex.render(spaced, host, {
      displayMode: true,
      throwOnError: false,
      output: "htmlAndMathml",
      strict: "ignore",
    });
    watchFit();
    fitBlock(host);
    void document.fonts.ready.then(() => {
      if (!host.isConnected || host.dataset.tex !== token) return;
      requestAnimationFrame(() => {
        if (!host.isConnected || host.dataset.tex !== token) return;
        if (document.querySelector("canvas.live-canvas")) fitBlock(host);
        else fitMath(host);
      });
    });
  });
}
