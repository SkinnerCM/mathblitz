let katex: typeof import("katex").default | null = null;
let loading: Promise<void> | null = null;

/** Load KaTeX and its fonts in a separate chunk. Tier 1 never calls this. */
export function loadKatex(): Promise<void> {
  if (katex) return Promise.resolve();
  if (!loading) {
    loading = import("katex").then(async (mod) => {
      await import("katex/dist/katex.min.css");
      katex = mod.default;
      await document.fonts.load("16px KaTeX_Main");
    });
  }
  return loading;
}

function fitMath(host: HTMLElement): void {
  const inner = host.querySelector(".katex-html");
  if (!(inner instanceof HTMLElement)) return;
  const available = Math.max(48, window.innerWidth * 0.9);
  const needed = inner.scrollWidth;
  if (needed > available) host.style.fontSize = `${available / needed}em`;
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
    openEqualsQuestion(host);
    return;
  }
  const rows = [...block.querySelectorAll<HTMLElement>(".math")];
  for (const row of rows) row.style.fontSize = "";
  const box = block.getBoundingClientRect();
  const limit = window.innerHeight * 0.23;
  const scale = box.bottom > limit && box.height > 8
    ? Math.max(0.42, (limit - box.top) / box.height)
    : 1;
  const widthCap = window.innerWidth * 0.9;
  for (const row of rows) {
    const size = parseFloat(getComputedStyle(row).fontSize) * scale;
    row.style.fontSize = `${size}px`;
    const inner = row.querySelector(".katex-html");
    if (inner instanceof HTMLElement && inner.scrollWidth > widthCap) {
      row.style.fontSize = `${size * (widthCap / inner.scrollWidth)}px`;
    }
  }
  openEqualsQuestion(host);
}

let watching = false;
function watchFit(): void {
  if (watching) return;
  watching = true;
  window.addEventListener("resize", () => {
    const first = document.querySelector(".log .math");
    if (first instanceof HTMLElement) fitBlock(first);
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
  });
}
