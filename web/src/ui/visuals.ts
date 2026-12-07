import type { LabeledPt, Pt, VisualSpec } from "../types";

const NS = "http://www.w3.org/2000/svg";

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

function drawTangent(curve: readonly Pt[], tangent: readonly Pt[], at: Pt): SVGSVGElement {
  const { svg, g } = frame();
  const scale = makeScale([...curve, ...tangent, at]);
  drawAxes(g, scale);
  const curveLine = polyline(curve, scale, "curve");
  const tangentLine = polyline(tangent, scale, "tangent");
  if (curveLine) g.append(curveLine);
  if (tangentLine) g.append(tangentLine);
  const tip = scale.map(at);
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

function drawUnitCircle(degrees: number): SVGSVGElement {
  const { svg, g } = frame();
  const cx = 180;
  const cy = 112;
  const radius = 78;
  g.append(svgEl("line", { x1: "36", y1: String(cy), x2: "324", y2: String(cy), class: "axis" }));
  g.append(svgEl("line", { x1: String(cx), y1: "22", x2: String(cx), y2: "202", class: "axis" }));
  g.append(svgEl("circle", { cx: String(cx), cy: String(cy), r: String(radius), class: "curve" }));
  const radians = (degrees * Math.PI) / 180;
  const x = cx + radius * Math.cos(radians);
  const y = cy - radius * Math.sin(radians);
  g.append(svgEl("line", { x1: String(cx), y1: String(cy), x2: String(x), y2: String(y), class: "tangent" }));
  g.append(svgEl("circle", { cx: String(x), cy: String(y), r: "4.5", class: "mark" }));
  addText(g, String(x + (x >= cx ? 18 : -18)), String(y - 12), `${degrees}°`);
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

function drawCard(lines: readonly string[]): HTMLElement {
  const card = document.createElement("div");
  card.className = "expr-card";
  for (const line of lines) {
    const row = document.createElement("p");
    row.textContent = line;
    card.append(row);
  }
  return card;
}

function drawMatrix(matrix: readonly (readonly number[])[], vector?: readonly number[]): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "matrix-wrap";
  const table = document.createElement("table");
  table.className = "matrix";
  for (const row of matrix) {
    const tr = document.createElement("tr");
    for (const cell of row) {
      const td = document.createElement("td");
      td.textContent = String(cell);
      tr.append(td);
    }
    table.append(tr);
  }
  wrap.append(table);
  if (vector) {
    const times = document.createElement("span");
    times.className = "matrix-op";
    times.textContent = "×";
    const column = document.createElement("table");
    column.className = "matrix";
    for (const cell of vector) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.textContent = String(cell);
      tr.append(td);
      column.append(tr);
    }
    wrap.append(times, column);
  }
  return wrap;
}

function draw(spec: VisualSpec): HTMLElement | SVGElement {
  switch (spec.kind) {
    case "card":
      return drawCard(spec.lines);
    case "plot":
      return drawPlot(spec.points, spec.marks ?? []);
    case "tangent":
      return drawTangent(spec.curve, spec.tangent, spec.at);
    case "plane":
      return drawPlane(spec.points, spec.segment);
    case "shape":
      return drawShape(spec.shape, spec.labels);
    case "unit-circle":
      return drawUnitCircle(spec.degrees);
    case "matrix":
      return drawMatrix(spec.matrix, spec.vector);
    case "vectors":
      return drawVectors(spec.vectors);
    default: {
      const unknown: never = spec;
      throw new Error(`Unknown visual ${String(unknown)}`);
    }
  }
}

export function renderVisual(host: HTMLElement, spec: VisualSpec | undefined): void {
  host.replaceChildren();
  if (!spec) {
    host.hidden = true;
    return;
  }
  host.hidden = false;
  const graphic = draw(spec);
  if (spec.caption) {
    const figure = document.createElement("figure");
    figure.className = "figure";
    const caption = document.createElement("figcaption");
    caption.textContent = spec.caption;
    figure.append(graphic, caption);
    host.append(figure);
    return;
  }
  host.append(graphic);
}
