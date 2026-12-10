import type { LabeledPt, Pt, VisualSpec } from "../types";
import { bmatrix, columnTex, exprTex } from "../generators/format";
import { curveY, mountTierScene, rayDegrees, stopGraphics } from "./motion";
import { mountMath } from "./tex";

const NS = "http://www.w3.org/2000/svg";

/** Desktop draws the yellow balance. Touch pre-algebra shows the equation as text instead. */
export function showsBalance(touch: boolean, kind: string | undefined): boolean {
  if (kind !== "balance") return true;
  return !touch;
}

/** Lines to typeset when the balance is hidden. Null means keep the normal question. */
export function phoneBalanceLines(touch: boolean, visual: VisualSpec | undefined): string[] | null {
  if (!visual || visual.kind !== "balance" || showsBalance(touch, visual.kind)) return null;
  if (visual.caption === "evaluate") return [exprTex(visual.left), `${exprTex(visual.right)} = ?`];
  if (visual.caption === "order of operations") return [`${exprTex(visual.left)} = ?`];
  if (visual.caption === "one-step equation") return [exprTex(`${visual.left} = ${visual.right}`), "x = ?"];
  return [exprTex(`${visual.left} = ${visual.right}`)];
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  name: K,
  attrs: Record<string, string>,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

function frame(): { svg: SVGSVGElement; g: SVGGElement } {
  const svg = svgEl("svg", { viewBox: "0 0 360 220", class: "fig" });
  svg.setAttribute("aria-hidden", "true");
  const g = svgEl("g", {});
  svg.append(g);
  return { svg, g };
}

function addText(g: SVGGElement, x: string, y: string, text: string): void {
  if (!text) return;
  const node = svgEl("text", { x, y, class: "label", "text-anchor": "middle" });
  node.textContent = text;
  g.append(node);
}

interface Scale {
  map: (point: Pt) => { x: number; y: number };
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function makeScale(points: readonly Pt[]): Scale {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  if (!Number.isFinite(minX)) {
    minX = -1;
    maxX = 1;
    minY = -1;
    maxY = 1;
  }
  const padX = (maxX - minX) * 0.12 || 1;
  const padY = (maxY - minY) * 0.12 || 1;
  minX -= padX;
  maxX += padX;
  minY -= padY;
  maxY += padY;
  const left = 28;
  const top = 18;
  const width = 304;
  const height = 184;
  return {
    minX,
    maxX,
    minY,
    maxY,
    map(point: Pt) {
      return {
        x: left + ((point.x - minX) / (maxX - minX)) * width,
        y: top + ((maxY - point.y) / (maxY - minY)) * height,
      };
    },
  };
}

function drawAxes(g: SVGGElement, scale: Scale): void {
  if (scale.minX <= 0 && scale.maxX >= 0) {
    const x = scale.map({ x: 0, y: 0 }).x;
    g.append(svgEl("line", { x1: String(x), y1: "12", x2: String(x), y2: "208", class: "axis" }));
  }
  if (scale.minY <= 0 && scale.maxY >= 0) {
    const y = scale.map({ x: 0, y: 0 }).y;
    g.append(svgEl("line", { x1: "16", y1: String(y), x2: "344", y2: String(y), class: "axis" }));
  }
}

function polyline(points: readonly Pt[], scale: Scale, className: string): SVGPolylineElement | null {
  if (points.length < 2) return null;
  const encoded = points
    .map((point) => {
      const mapped = scale.map(point);
      return `${mapped.x.toFixed(1)},${mapped.y.toFixed(1)}`;
    })
    .join(" ");
  return svgEl("polyline", { points: encoded, class: className });
}

function drawMarks(g: SVGGElement, marks: readonly LabeledPt[], scale: Scale): void {
  for (const mark of marks) {
    const mapped = scale.map(mark);
    g.append(svgEl("circle", { cx: String(mapped.x), cy: String(mapped.y), r: "4", class: "mark" }));
    if (mark.label) addText(g, String(mapped.x), String(mapped.y - 10), mark.label);
  }
}

function drawPlot(points: readonly Pt[], marks: readonly LabeledPt[] = []): SVGSVGElement {
  const { svg, g } = frame();
  const scale = makeScale([...points, ...marks]);
  drawAxes(g, scale);
  const curve = polyline(points, scale, "curve");
  if (curve) g.append(curve);
  drawMarks(g, marks, scale);
  return svg;
}

function drawTangent(curve: readonly Pt[], tangent: readonly Pt[], at: { x: number; y?: number }): SVGSVGElement {
  const tipAt = { x: at.x, y: at.y ?? curveY(curve, at.x) ?? 0 };
  const { svg, g } = frame();
  const scale = makeScale([...curve, ...tangent, tipAt]);
  drawAxes(g, scale);
  const curveLine = polyline(curve, scale, "curve");
  const tangentLine = polyline(tangent, scale, "tangent");
  if (curveLine) g.append(curveLine);
  if (tangentLine) g.append(tangentLine);
  const tip = scale.map(tipAt);
  g.append(svgEl("circle", { cx: String(tip.x), cy: String(tip.y), r: "4.5", class: "mark" }));
  return svg;
}

function drawPlane(points: readonly LabeledPt[], segment?: readonly [Pt, Pt]): SVGSVGElement {
  const { svg, g } = frame();
  const scale = makeScale(segment ? [...points, segment[0], segment[1]] : points);
  drawAxes(g, scale);
  if (segment) {
    const line = polyline(segment, scale, "curve");
    if (line) g.append(line);
  }
  drawMarks(g, points, scale);
  return svg;
}

function drawShape(shape: "rectangle" | "triangle" | "circle" | "right-triangle", labels: Record<string, string>): SVGSVGElement {
  const { svg, g } = frame();
  if (shape === "rectangle") {
    g.append(svgEl("rect", { x: "70", y: "48", width: "210", height: "120", class: "fill" }));
    addText(g, "175", "40", labels.length ?? "");
    addText(g, "300", "112", labels.width ?? "");
  } else if (shape === "circle") {
    g.append(svgEl("circle", { cx: "168", cy: "112", r: "72", class: "fill" }));
    g.append(svgEl("line", { x1: "168", y1: "112", x2: "240", y2: "112", class: "tangent" }));
    addText(g, "204", "104", labels.radius ? `r = ${labels.radius}` : "");
  } else if (shape === "right-triangle") {
    g.append(svgEl("polygon", { points: "64,176 264,176 64,52", class: "fill" }));
    g.append(svgEl("polyline", { points: "64,156 84,156 84,176", class: "axis" }));
    addText(g, "42", "118", labels.a ?? "");
    addText(g, "164", "198", labels.b ?? "");
    addText(g, "180", "100", labels.c ?? "");
  } else {
    g.append(svgEl("polygon", { points: "48,176 300,176 174,46", class: "fill" }));
    addText(g, "174", "198", labels.base ?? "");
    addText(g, "214", "110", labels.height ?? "");
  }
  return svg;
}

function drawUnitCircle(degrees: number | undefined, rayLabel?: string): SVGSVGElement {
  const aim = rayDegrees(rayLabel, degrees);
  const { svg, g } = frame();
  const cx = 180;
  const cy = 112;
  const radius = 78;
  g.append(svgEl("line", { x1: "36", y1: String(cy), x2: "324", y2: String(cy), class: "axis" }));
  g.append(svgEl("line", { x1: String(cx), y1: "22", x2: String(cx), y2: "202", class: "axis" }));
  g.append(svgEl("circle", { cx: String(cx), cy: String(cy), r: String(radius), class: "curve" }));
  const radians = (aim * Math.PI) / 180;
  const x = cx + radius * Math.cos(radians);
  const y = cy - radius * Math.sin(radians);
  g.append(svgEl("line", { x1: String(cx), y1: String(cy), x2: String(x), y2: String(y), class: "tangent" }));
  g.append(svgEl("circle", { cx: String(x), cy: String(y), r: "4.5", class: "mark" }));
  return svg;
}

function drawVectors(vectors: readonly { x: number; y: number; label: string }[]): SVGSVGElement {
  const { svg, g } = frame();
  const scale = makeScale([{ x: 0, y: 0 }, ...vectors]);
  drawAxes(g, scale);
  const origin = scale.map({ x: 0, y: 0 });
  vectors.forEach((vector, index) => {
    const tip = scale.map(vector);
    const className = index % 3 === 0 ? "curve" : index % 3 === 1 ? "tangent" : "ghost";
    g.append(
      svgEl("line", {
        x1: String(origin.x),
        y1: String(origin.y),
        x2: String(tip.x),
        y2: String(tip.y),
        class: className,
      }),
    );
    g.append(svgEl("circle", { cx: String(tip.x), cy: String(tip.y), r: "3.5", class: "mark" }));
    addText(g, String(tip.x), String(tip.y - 10), vector.label);
  });
  return svg;
}

function drawCard(lines: readonly string[], tier: string): HTMLElement {
  const card = document.createElement("div");
  card.className = "expr-card";
  card.setAttribute("role", "group");
  card.setAttribute("aria-label", lines.join(", "));
  if (tier === "roots" || lines.some((line) => line.includes("?"))) card.classList.add("roots");
  if (tier === "pre-algebra") card.classList.add("balance");
  if (tier === "algebra-2" || tier === "precalculus" || tier === "linear-algebra") card.classList.add("glow-card");
  for (const line of lines) {
    const row = document.createElement("div");
    row.className = "math";
    if (line.startsWith("f(x)")) row.classList.add("fn-f");
    else if (line.startsWith("g(x)")) row.classList.add("fn-g");
    card.append(row);
    mountMath(row, exprTex(line));
  }
  return card;
}

function formulaHost(latex: string): HTMLElement {
  const host = document.createElement("div");
  host.className = "math";
  mountMath(host, latex);
  return host;
}

function drawVectorReadout(
  vectors: readonly { x: number; y: number; z?: number; label: string }[],
  join = "·",
): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "matrix-wrap";
  wrap.setAttribute("role", "group");
  const op = join === "·" ? "\\cdot" : join === "×" ? "\\times" : "+";
  const parts = vectors.map((vector) =>
    columnTex(vector.z === undefined ? [vector.x, vector.y] : [vector.x, vector.y, vector.z]),
  );
  wrap.append(formulaHost(`${parts.join(` ${op} `)} = ?`));
  return wrap;
}

function drawMatrix(matrix: readonly (readonly number[])[], vector?: readonly number[]): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "matrix-wrap";
  wrap.setAttribute("role", "group");
  const formula = vector
    ? `${bmatrix(matrix)} ${columnTex(vector)} = ?`
    : `\\det ${bmatrix(matrix)} = ?`;
  wrap.append(formulaHost(formula));
  return wrap;
}

function draw(spec: VisualSpec, tier = ""): HTMLElement | SVGElement {
  switch (spec.kind) {
    case "card":
      return drawCard(spec.lines, tier);
    case "plot":
      return drawPlot(spec.points, spec.marks ?? []);
    case "tangent":
      return drawTangent(spec.curve, spec.tangent, spec.at);
    case "plane":
      return drawPlane(spec.points, spec.segment);
    case "shape":
      return drawShape(spec.shape, spec.labels);
    case "unit-circle":
      return drawUnitCircle(spec.degrees, spec.rayLabel);
    case "matrix":
      return drawMatrix(spec.matrix, spec.vector);
    case "vectors":
      return drawVectors(spec.vectors);
    case "balance":
      return drawCard([spec.left, spec.right], tier);
    case "powers":
      return drawCard([`${spec.base}^${spec.left}`, `${spec.base}^${spec.right}`], tier);
    case "levels":
    case "field":
    case "slope-field":
    case "bars":
    case "surface":
      return document.createElement("div");
    default: {
      const unknown: never = spec;
      throw new Error(`Unknown visual ${String(unknown)}`);
    }
  }
}

let space: { dispose: () => void } | null = null;

export function renderVisual(host: HTMLElement, spec: VisualSpec | undefined): void {
  stopGraphics();
  space?.dispose();
  space = null;
  host.replaceChildren();
  if (!spec) {
    delete host.dataset.tier;
    host.hidden = true;
    return;
  }
  host.hidden = false;
  const tier = host.dataset.tier ?? "";
  if (spec.kind === "matrix" || spec.kind === "vectors") {
    const stack = document.createElement("div");
    stack.className = "space-stack";
    const mount = document.createElement("div");
    mount.className = "space";
    const readout = document.createElement("div");
    readout.className = "space-readout";
    if (spec.kind === "matrix") readout.append(drawMatrix(spec.matrix, spec.vector));
    if (spec.kind === "vectors") readout.append(drawVectorReadout(spec.vectors, spec.join ?? "·"));
    stack.append(mount, readout);
    host.append(stack);
    const captured = spec;
    void import("./space").then((mod) => {
      if (!mount.isConnected) return;
      space = mod.mountSpace(mount, captured);
    });
    return;
  }
  if (mountTierScene(host, spec, tier)) return;
  host.append(draw(spec, tier));
}
