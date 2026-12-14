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
 * Width of the painted formula. KaTeX splits one line into several `.katex-base`
 * chunks, and `.katex-html` is a block, so its scrollWidth can stay at the column
 * while the chunks still stick out the side.
 */
function inkWidth(formula: HTMLElement): number {
  const bases = [...formula.querySelectorAll<HTMLElement>(".katex-base")];
  let sum = 0;
  for (const base of bases) sum += base.getBoundingClientRect().width;
  return Math.max(formula.scrollWidth, Math.ceil(sum));
}

/** Shrink one row until its formula fits the column. Problems never scroll sideways. */
function shrinkToWidth(row: HTMLElement): void {
  const formula = formulaOf(row);
  if (!formula) return;
  const available = row.clientWidth;
  if (available < 8) return;
  let size = parseFloat(getComputedStyle(row).fontSize);
  if (!Number.isFinite(size) || size <= 0) return;
  for (let pass = 0; pass < 8; pass += 1) {
    const needed = inkWidth(formula);
    if (needed <= available + 1) return;
    const scaled = size * ((available - 1) / needed);
    // A stale layout read repeats the same width. Step down anyway.
    size = scaled < size - 0.25 ? scaled : size * 0.92;
    if (size < 10) {
      row.style.fontSize = "10px";
      return;
    }
    row.style.fontSize = `${size}px`;
    void row.offsetWidth;
  }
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
  const scale = box.bottom > limit && box.height > 8
    ? Math.max(0.42, (limit - box.top) / box.height)
    : 1;
  for (const row of rows) {
    const size = parseFloat(getComputedStyle(row).fontSize) * scale;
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
