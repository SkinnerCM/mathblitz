/**
 * A small white cloud behind the music note.
 * Puffs are stretched and drift, so the shape is not a circle.
 * It stays well under the size of the streak cloud.
 */

interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rx: number;
  ry: number;
  spin: number;
  life: number;
  age: number;
}

export function bindMusicCloud(canvas: HTMLCanvasElement): { setOn(on: boolean): void } {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const puffs: Puff[] = [];
  let on = false;
  let frame = 0;
  let last = 0;
  let context: CanvasRenderingContext2D | null = null;

  const birth = (puff: Puff, width: number, height: number, aged: boolean): void => {
    const angle = Math.random() * Math.PI * 2;
    const reach = 6 + Math.random() * Math.min(width, height) * 0.22;
    puff.x = width * 0.5 + Math.cos(angle) * reach;
    puff.y = height * 0.52 + Math.sin(angle) * reach * 0.62;
    puff.vx = Math.cos(angle) * (3 + Math.random() * 6);
    puff.vy = Math.sin(angle) * (2 + Math.random() * 4) - 2;
    puff.rx = 18 + Math.random() * 16;
    puff.ry = puff.rx * (0.78 + Math.random() * 0.14);
    puff.spin = angle + (Math.random() - 0.5);
    puff.life = 2.4 + Math.random() * 2.2;
    puff.age = aged ? Math.random() * puff.life : 0;
  };

  const paint = (now: number): void => {
    frame = 0;
    if (!on) return;
    context ??= canvas.getContext("2d", { alpha: true });
    if (!context) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width < 8 || height < 8) {
      frame = requestAnimationFrame(paint);
      return;
    }
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const pixelW = Math.max(2, Math.round(width * dpr));
    const pixelH = Math.max(2, Math.round(height * dpr));
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
      if (puffs.length === 0) {
        for (let index = 0; index < 16; index += 1) {
          const puff: Puff = { x: 0, y: 0, vx: 0, vy: 0, rx: 1, ry: 1, spin: 0, life: 1, age: 0 };
          birth(puff, width, height, true);
          puffs.push(puff);
        }
      }
    }
    const previous = last || now;
    last = now;
    const dt = reduced.matches ? 0 : Math.max(0.001, Math.min(0.034, (now - previous) / 1000));
    const ctx = context;
    ctx.setTransform(pixelW / width, 0, 0, pixelH / height, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";
    for (const puff of puffs) {
      puff.age += dt;
      if (puff.age >= puff.life) birth(puff, width, height, false);
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
      const life = puff.age / puff.life;
      const fade = Math.sin(Math.min(1, life) * Math.PI);
      const alpha = 0.55 * fade;
      ctx.save();
      ctx.translate(puff.x, puff.y);
      ctx.rotate(puff.spin);
      ctx.scale(1, puff.ry / puff.rx);
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, puff.rx);
      gradient.addColorStop(0, `rgba(255,255,255,${alpha.toFixed(3)})`);
      gradient.addColorStop(0.45, `rgba(255,255,255,${(alpha * 0.55).toFixed(3)})`);
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.ellipse(0, 0, puff.rx, puff.rx, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = "source-over";
    if (!reduced.matches) frame = requestAnimationFrame(paint);
  };

  return {
    setOn(next: boolean): void {
      on = next;
      if (!on) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        last = 0;
        context?.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      if (!frame) frame = requestAnimationFrame(paint);
    },
  };
}
