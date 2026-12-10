import * as THREE from "three";
import type { VisualSpec } from "../types";

type SpaceSpec = Extract<VisualSpec, { kind: "matrix" | "vectors" }>;

const worldUp = new THREE.Vector3(0, 1, 0);

const SHAFT_RADIUS = 0.028;
const HEAD_RADIUS = SHAFT_RADIUS * 2.5;
const HEAD_SHARE = 0.14;

function makeArrow(color: number): { group: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh } {
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.9,
    roughness: 0.92,
    metalness: 0,
  });
  const shaftGeo = new THREE.CylinderGeometry(SHAFT_RADIUS, SHAFT_RADIUS, 1, 12);
  shaftGeo.translate(0, 0.5, 0);
  const shaft = new THREE.Mesh(shaftGeo, material);
  const headGeo = new THREE.ConeGeometry(HEAD_RADIUS, HEAD_SHARE, 14);
  headGeo.translate(0, HEAD_SHARE / 2, 0);
  const head = new THREE.Mesh(headGeo, material.clone());
  const group = new THREE.Group();
  group.add(shaft, head);
  return { group, shaft, head };
}

function aimArrow(
  group: THREE.Group,
  shaft: THREE.Mesh,
  head: THREE.Mesh,
  dir: THREE.Vector3,
  length: number,
): void {
  const len = Math.max(length, 0.2);
  const headLength = len * HEAD_SHARE;
  const shaftLen = len - headLength;
  if (dir.y < -0.999) group.quaternion.set(1, 0, 0, 0);
  else group.quaternion.setFromUnitVectors(worldUp, dir);
  shaft.scale.set(1, shaftLen, 1);
  head.scale.set(1, headLength / HEAD_SHARE, 1);
  head.position.set(0, shaftLen - headLength * 0.08, 0);
}

/** Paint arrows and the dashed outline after the fill so the slab cannot cover them. */
function keepVisible(object: THREE.Object3D, order: number): void {
  object.renderOrder = order;
  object.traverse((child) => {
    child.renderOrder = order;
    const material = (child as THREE.Mesh).material;
    const list = Array.isArray(material) ? material : material ? [material] : [];
    for (const item of list) {
      item.depthTest = false;
      item.depthWrite = false;
      item.transparent = true;
    }
  });
}

function placeTag(
  el: HTMLSpanElement,
  tipXndc: number,
  tipYndc: number,
  originXndc: number,
  originYndc: number,
  fontPx: number,
  reach: number,
  width: number,
  height: number,
): void {
  const sx = tipXndc - originXndc;
  const sy = tipYndc - originYndc;
  const slen = Math.hypot(sx, sy) || 1;
  const ux = sx / slen;
  const uy = -sy / slen;
  const tipX = (tipXndc * 0.5 + 0.5) * width;
  const tipY = (-tipYndc * 0.5 + 0.5) * height;
  const side = reach * 0.7;
  const maxX = Math.max(4, width - 4 - fontPx);
  const maxY = Math.max(4, height - 4 - fontPx);
  const spots: [number, number][] = [
    [tipX + ux * reach - uy * side, tipY + uy * reach + ux * side],
    [tipX + ux * reach + uy * side, tipY + uy * reach - ux * side],
  ];
  const inside = (x: number, y: number) => x >= 4 && y >= 4 && x <= maxX && y <= maxY;
  const spot = spots.find(([x, y]) => inside(x, y)) ?? spots[0];
  el.style.fontSize = `${fontPx}px`;
  el.style.left = `${Math.min(maxX, Math.max(4, spot[0]))}px`;
  el.style.top = `${Math.min(maxY, Math.max(4, spot[1]))}px`;
}

function rendererRatio(): number {
  const native = window.devicePixelRatio || 1;
  const phone = window.matchMedia("(pointer: coarse)").matches && !window.matchMedia("(any-pointer: fine)").matches;
  return phone ? 1 : Math.min(native, 2);
}

export function mountSpace(host: HTMLElement, spec: SpaceSpec): { dispose: () => void } {
  const phone = rendererRatio() === 1;
  const renderer = new THREE.WebGLRenderer({ antialias: !phone, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(rendererRatio());
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 800);
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(4, 8, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x8ec8ff, 0.45);
  fill.position.set(-6, 2, -3);
  scene.add(fill);
  const warm = new THREE.DirectionalLight(0xffe2b0, 0.7);
  warm.position.set(-2, 3, 10);
  scene.add(warm);
  const root = new THREE.Group();
  root.rotation.x = -Math.PI / 2;
  scene.add(root);

  const colors = [0x3ddc84, 0xff5a6a, 0x4aa8ff];
  const names = ["i", "j", "k"];
  const labelColors = ["#3ddc84", "#ff5a6a", "#4aa8ff"];
  const basis = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
  const labelLayer = document.createElement("div");
  labelLayer.className = "basis-labels";
  labelLayer.style.cssText = "position:absolute;inset:0;z-index:4;overflow:hidden;pointer-events:none;";
  host.append(labelLayer);
  const hats: {
    group: THREE.Group;
    shaft: THREE.Mesh;
    head: THREE.Mesh;
    tag: HTMLSpanElement;
    home: THREE.Vector3;
    image: THREE.Vector3;
  }[] = [];
  const vectorTags: { el: HTMLSpanElement; local: THREE.Vector3 }[] = [];

  const matrix = new THREE.Matrix4();
  if (spec.kind === "matrix") {
    const rows = spec.matrix;
    if (rows.length >= 3 && rows[0].length >= 3) {
      matrix.set(
        rows[0][0], rows[0][1], rows[0][2], 0,
        rows[1][0], rows[1][1], rows[1][2], 0,
        rows[2][0], rows[2][1], rows[2][2], 0,
        0, 0, 0, 1,
      );
    } else if (rows.length >= 2 && rows[0].length >= 2) {
      matrix.set(
        rows[0][0], rows[0][1], 0, 0,
        rows[1][0], rows[1][1], 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
      );
    }
  }

  const volume = spec.kind === "matrix" && spec.matrix.length >= 3 && (spec.matrix[0]?.length ?? 0) >= 3;

  const extras: THREE.Vector3[] = [];
  if (spec.kind === "vectors") {
    for (const vector of spec.vectors) extras.push(new THREE.Vector3(vector.x, vector.y, vector.z ?? 0));
  }
  const fitExtras: THREE.Vector3[] = [];
  for (const tip of extras) {
    const copy = tip.clone();
    fitExtras.push(copy);
    const len = copy.length();
    if (len < 0.001) continue;
    fitExtras.push(copy.clone().multiplyScalar((len + len * HEAD_SHARE) / len));
  }
  let morph: THREE.Group | null = null;
  if (spec.kind === "matrix") {
    const slabGeo = new THREE.PlaneGeometry(1, 1);
    slabGeo.translate(0.5, 0.5, 0.02);
    const slab = new THREE.Mesh(
      slabGeo,
      new THREE.MeshStandardMaterial({
        color: 0x9fd4ff,
        emissive: 0x9fd4ff,
        emissiveIntensity: 0.18,
        side: THREE.DoubleSide,
        metalness: 0,
        roughness: 0.6,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      }),
    );
    slab.renderOrder = 0;
    const group = new THREE.Group();
    group.add(slab);
    if (!volume) {
      const dashGeo = new THREE.BufferGeometry();
      dashGeo.setAttribute(
        "position",
        new THREE.Float32BufferAttribute([0, 0, 0.05, 1, 0, 0.05, 1, 1, 0.05, 0, 1, 0.05, 0, 0, 0.05], 3),
      );
      const dash = new THREE.Line(
        dashGeo,
        new THREE.LineDashedMaterial({
          color: 0xe8eef6,
          transparent: true,
          opacity: 0.8,
          dashSize: 0.08,
          gapSize: 0.06,
        }),
      );
      dash.computeLineDistances();
      keepVisible(dash, 2);
      group.add(dash);
    } else {
      const geometry = new THREE.BoxGeometry(1, 1, 1);
      geometry.translate(0.5, 0.5, 0.5);
      group.add(
        new THREE.Mesh(
          geometry,
          new THREE.MeshStandardMaterial({
            color: 0x9fd4ff,
            transparent: true,
            opacity: 0.28,
            depthWrite: false,
          }),
        ),
        new THREE.LineSegments(
          new THREE.EdgesGeometry(geometry),
          new THREE.LineBasicMaterial({ color: 0xf7fbff }),
        ),
      );
    }
    group.matrixAutoUpdate = false;
    morph = group;
    root.add(group);
  }

  const axisCount = spec.kind === "matrix" && !volume ? 2 : basis.length;
  if (spec.kind === "matrix") for (let i = 0; i < axisCount; i += 1) {
    const image = new THREE.Vector3();
    if (spec.kind === "matrix") image.setFromMatrixColumn(matrix, i);
    else image.copy(basis[i]);
    if (image.lengthSq() < 1e-8) image.copy(basis[i]);
    const arrow = makeArrow(colors[i]);
    if (!volume) keepVisible(arrow.group, 3);
    root.add(arrow.group);
    const tag = document.createElement("span");
    tag.className = "basis-label";
    tag.textContent = names[i];
    tag.style.cssText = "position:absolute;left:0;top:0;margin:0;font:700 28px system-ui,sans-serif;line-height:1;text-shadow:0 0 2px #000,0 0 6px #000,1px 1px 0 #000,-1px -1px 0 #000;";
    tag.style.color = labelColors[i];
    labelLayer.append(tag);
    hats.push({ ...arrow, tag, home: basis[i].clone(), image });
  }

  if (spec.kind === "vectors") {
    spec.vectors.forEach((vector, index) => {
      const direction = new THREE.Vector3(vector.x, vector.y, vector.z ?? 0);
      const length = direction.length();
      if (length < 0.001) return;
      const palette = [0x3ddc84, 0xff5a6a, 0x4aa8ff];
      const arrow = makeArrow(palette[index % palette.length]);
      aimArrow(arrow.group, arrow.shaft, arrow.head, direction.clone().normalize(), length);
      root.add(arrow.group);
      const tag = document.createElement("span");
      tag.textContent = vector.label;
      tag.style.cssText = "position:absolute;left:0;top:0;margin:0;font:700 26px system-ui,sans-serif;line-height:1;text-shadow:0 0 2px #000,0 0 6px #000,1px 1px 0 #000,-1px -1px 0 #000;";
      tag.style.color = index % 3 === 0 ? "#3ddc84" : index % 3 === 1 ? "#ff5a6a" : "#4aa8ff";
      labelLayer.append(tag);
      vectorTags.push({ el: tag, local: direction.clone() });
    });
  }

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const target = matrix.clone();
  const morphed = new THREE.Matrix4();
  const shown = new THREE.Vector3();
  const corner = new THREE.Vector3();
  const look = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const probe = new THREE.Vector3();
  const viewDir = new THREE.Vector3();
  const ndc = new THREE.Vector3();
  const originNdc = new THREE.Vector3();
  const planar = !volume && (spec.kind === "matrix" || extras.every((tip) => Math.abs(tip.z) < 1e-6));
  const points = Array.from({ length: 64 }, () => new THREE.Vector3());
  const started = performance.now();
  let frame = 0;
  let stopped = false;
  let viewW = 0;
  let viewH = 0;
  let yaw = Math.PI / 2;
  let count = 0;
  const fit = () => {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    if (width === viewW && height === viewH) return;
    viewW = width;
    viewH = height;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const addPoint = (x: number, y: number, z: number) => {
    const point = points[count];
    if (!point) return;
    point.set(x, z, -y);
    count += 1;
  };
  const tick = () => {
    if (stopped) return;
    frame = requestAnimationFrame(tick);
    if (document.hidden) return;
    fit();
    const elapsed = performance.now() - started;
    const finished = reduce || elapsed >= 2500;
    const raw = reduce || !morph || finished ? 1 : Math.min(1, elapsed / 2500);
    const ease = raw * raw * (3 - 2 * raw);
    if (morph) {
      const from = target.elements;
      const into = morphed.elements;
      for (let i = 0; i < 16; i += 1) {
        const identity = i % 5 === 0 ? 1 : 0;
        into[i] = identity + (from[i] - identity) * ease;
      }
      morph.matrix.copy(morphed);
      morph.matrixWorldNeedsUpdate = true;
    }
    for (const hat of hats) {
      shown.copy(hat.home).lerp(hat.image, ease);
      const len = Math.max(shown.length(), 0.12);
      const dir = shown.clone().normalize();
      aimArrow(hat.group, hat.shaft, hat.head, dir, len);
    }
    count = 0;
    if (morph) {
      const zs = volume ? [0, 1] : [0];
      for (const x of [0, 1]) {
        for (const y of [0, 1]) {
          for (const z of zs) {
            corner.set(x, y, z).applyMatrix4(morphed);
            addPoint(corner.x, corner.y, corner.z);
          }
        }
      }
      for (const hat of hats) {
        shown.copy(hat.home).lerp(hat.image, ease);
        const len = Math.max(shown.length(), 0.2);
        const dir = shown.clone().normalize();
        corner.copy(shown).addScaledVector(dir, len * HEAD_SHARE);
        addPoint(corner.x, corner.y, corner.z);
      }
    } else {
      addPoint(0, 0, 0);
      for (const extra of fitExtras) addPoint(extra.x, extra.y, extra.z);
    }
    look.set(0, 0, 0);
    for (let i = 0; i < count; i += 1) {
      const point = points[i];
      if (point) look.add(point);
    }
    look.multiplyScalar(1 / Math.max(1, count));
    let radius = 0.8;
    for (let i = 0; i < count; i += 1) {
      const point = points[i];
      if (point) radius = Math.max(radius, point.distanceTo(look));
    }
    let cxx = 0;
    let czz = 0;
    let cxz = 0;
    for (let i = 0; i < count; i += 1) {
      const point = points[i];
      if (!point) continue;
      const dx = point.x - look.x;
      const dz = point.z - look.z;
      cxx += dx * dx;
      czz += dz * dz;
      cxz += dx * dz;
    }
    const trace = cxx + czz;
    const disc = Math.sqrt(Math.max(0, trace * trace * 0.25 - (cxx * czz - cxz * cxz)));
    if (trace > 1e-4 && disc / (trace * 0.5) > 0.2) {
      const lambda = trace * 0.5 + disc;
      let axisX = cxz;
      let axisZ = lambda - cxx;
      if (axisX * axisX + axisZ * axisZ < 1e-6) {
        axisX = 1;
        axisZ = 0;
      }
      const axisLen = Math.hypot(axisX, axisZ);
      const targetYaw = Math.atan2(-axisZ / axisLen, axisX / axisLen);
      const turn = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw));
      const turnAlt = Math.atan2(Math.sin(targetYaw + Math.PI - yaw), Math.cos(targetYaw + Math.PI - yaw));
      yaw += Math.abs(turnAlt) < Math.abs(turn) ? turnAlt : turn;
    }
    const halfV = THREE.MathUtils.degToRad(camera.fov * 0.5);
    const halfH = Math.atan(Math.tan(halfV) * Math.max(camera.aspect, 0.35));
    const swing = finished ? 0 : Math.sin(elapsed * 0.0022) * 0.05 * (1 - Math.min(1, elapsed / 2500));
    const tilt = planar ? 0.27 : 0.62;
    viewDir.set(Math.sin(yaw + swing) * tilt, 1, Math.cos(yaw + swing) * tilt).normalize();
    // No view offset. A negative offsetY shifts the slab down out of the band.
    camera.clearViewOffset();
    if (camera.view) camera.view.enabled = false;
    const vectorScene = !morph;
    const viewWidth = Math.max(1, host.clientWidth);
    // Phone widths need a deeper inset. The desktop limits stay put.
    const narrow = viewWidth < 560;
    const topLimit = narrow ? (vectorScene ? 0.68 : 0.62) : vectorScene ? 0.78 : 0.72;
    const bottomAbs = narrow ? (vectorScene ? 0.64 : 0.54) : vectorScene ? 0.74 : 0.62;
    const bottomLimit = -bottomAbs;
    const sideLimit = narrow ? (vectorScene ? 0.62 : 0.66) : vectorScene ? 0.84 : 0.88;
    const probePad = narrow ? 1.18 : 1.06;
    const startMul = narrow ? (vectorScene ? 1.38 : 1.58) : vectorScene ? 1.02 : 1.2;
    let dist = (Math.max(radius, vectorScene ? 0.45 : 0.75) * startMul) / Math.sin(Math.max(0.2, Math.min(halfV, halfH) * 0.92));
    const place = () => {
      camera.position.copy(look).addScaledVector(viewDir, dist);
      camera.up.copy(worldUp);
      aim.copy(look);
      camera.lookAt(aim);
      camera.updateMatrixWorld(true);
    };
    for (let iter = 0; iter < 8; iter += 1) {
      place();
      let top = 0;
      let bottom = 0;
      let side = 0;
      let outside = false;
      for (let i = 0; i < count; i += 1) {
        const point = points[i];
        if (!point) continue;
        probe.copy(point).sub(look).multiplyScalar(probePad).add(look);
        ndc.copy(probe).project(camera);
        if (!Number.isFinite(ndc.x) || !Number.isFinite(ndc.y) || ndc.z < -1 || ndc.z > 1) {
          outside = true;
          break;
        }
        top = Math.max(top, ndc.y);
        bottom = Math.min(bottom, ndc.y);
        side = Math.max(side, Math.abs(ndc.x));
      }
      const scale = Math.max(
        outside ? 1.4 : 1,
        top > topLimit ? (top / topLimit) * 1.08 : 1,
        bottom < bottomLimit ? (Math.abs(bottom) / bottomAbs) * 1.08 : 1,
        side > sideLimit ? (side / sideLimit) * 1.08 : 1,
      );
      if (scale <= 1.01) {
        const fill = Math.max(top / topLimit, Math.abs(bottom) / bottomAbs, side / sideLimit);
        const fillTarget = narrow ? 0.9 : vectorScene ? 0.92 : 0.88;
        if (fill < fillTarget && fill > 0.05) {
          const floor = narrow ? 0.84 : vectorScene ? 0.72 : 0.78;
          dist *= Math.max(floor, fill / (narrow ? 0.96 : vectorScene ? 0.97 : 0.93));
          continue;
        }
        break;
      }
      dist *= scale;
    }
    place();
    root.updateWorldMatrix(true, false);
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    originNdc.set(0, 0, 0).applyMatrix4(root.matrixWorld).project(camera);
    for (const hat of hats) {
      shown.copy(hat.home).lerp(hat.image, ease);
      const len = Math.max(shown.length(), 0.12);
      const dir = shown.clone().normalize();
      corner.copy(shown).addScaledVector(dir, Math.min(0.28, Math.max(0.1, len * 0.05)));
      corner.applyMatrix4(root.matrixWorld);
      ndc.copy(corner).project(camera);
      placeTag(hat.tag, ndc.x, ndc.y, originNdc.x, originNdc.y, narrow ? 22 : 28, narrow ? 14 : 18, width, height);
    }
    for (const item of vectorTags) {
      corner.copy(item.local).applyMatrix4(root.matrixWorld);
      ndc.copy(corner).project(camera);
      placeTag(item.el, ndc.x, ndc.y, originNdc.x, originNdc.y, narrow ? 22 : 26, narrow ? 12 : 16, width, height);
    }
    renderer.render(scene, camera);
    if (finished) {
      stopped = true;
      cancelAnimationFrame(frame);
    }
  };
  tick();

  return {
    dispose() {
      stopped = true;
      cancelAnimationFrame(frame);
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !geometries.has(mesh.geometry)) {
          geometries.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        const material = mesh.material;
        const list = Array.isArray(material) ? material : material ? [material] : [];
        for (const item of list) {
          if (materials.has(item)) continue;
          materials.add(item);
          const mapped = item as THREE.MeshStandardMaterial;
          mapped.map?.dispose();
          item.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      host.replaceChildren();
    },
  };
}
