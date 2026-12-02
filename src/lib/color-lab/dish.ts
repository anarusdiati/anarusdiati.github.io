// Draws the mixing dish: the dabs swirl around and settle into one color in the middle.
// All colors in the swirl come from paint-mixed ramps, so the blend has no hard edges.
import { hexToRgb, mixTwo, type RGB } from './mixer';

const RING_STEPS = 64; // colors around the swirl
const DEPTH_STEPS = 32; // steps from the swirl toward the final mix
const STIR_MS = 1100;

export interface DishPart {
  hex: string;
  amount: number;
}

export class DishRenderer {
  private ctx: CanvasRenderingContext2D;
  private w: number;
  private h: number;
  private radius: Float32Array;
  private angle: Float32Array;
  private lut: RGB[][] | null = null; // [ring step][depth step]
  private image: ImageData;
  private stirStart = 0;
  private frame = 0;
  private reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.w = canvas.width;
    this.h = canvas.height;
    this.image = this.ctx.createImageData(this.w, this.h);
    // Precompute polar coordinates once; the dish is a bit wider than it is tall.
    const n = this.w * this.h;
    this.radius = new Float32Array(n);
    this.angle = new Float32Array(n);
    const cx = this.w * 0.5;
    const cy = this.h * 0.5;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const dx = (x - cx) / (this.w * 0.47);
        const dy = (y - cy) / (this.h * 0.47);
        const i = y * this.w + x;
        this.radius[i] = Math.hypot(dx, dy);
        this.angle[i] = Math.atan2(dy, dx);
      }
    }
  }

  /** Shows a new mix. `parts` are the paints in the dish, `result` is their mixed color. */
  update(parts: DishPart[], result: string | null) {
    cancelAnimationFrame(this.frame);
    const used = parts.filter((p) => p.amount > 0);
    if (!result || used.length === 0) {
      this.lut = null;
      this.ctx.clearRect(0, 0, this.w, this.h);
      return;
    }
    this.lut = this.buildLut(used, result);
    this.stirStart = performance.now();
    if (this.reduceMotion) {
      this.draw(1);
      return;
    }
    const tick = (now: number) => {
      const t = Math.min(1, (now - this.stirStart) / STIR_MS);
      this.draw(t);
      if (t < 1) this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  private buildLut(parts: DishPart[], result: string): RGB[][] {
    // Order the ring so each paint takes up space in proportion to its dabs.
    const total = parts.reduce((s, p) => s + p.amount, 0);
    const ring: string[] = [];
    if (parts.length === 1) {
      for (let i = 0; i < RING_STEPS; i++) ring.push(mixTwo(parts[0].hex, '#FFFFFF', 0.08 * Math.sin((i / RING_STEPS) * Math.PI * 2) ** 2));
    } else {
      parts.forEach((p, k) => {
        const next = parts[(k + 1) % parts.length];
        const steps = Math.max(2, Math.round((p.amount / total) * RING_STEPS));
        for (let i = 0; i < steps; i++) ring.push(mixTwo(p.hex, next.hex, (i / steps) ** 1.6));
      });
    }
    return ring.map((c) => Array.from({ length: DEPTH_STEPS }, (_, d) => hexToRgb(mixTwo(c, result, d / (DEPTH_STEPS - 1)))));
  }

  /** t goes from 0 (just stirred) to 1 (settled). */
  private draw(t: number) {
    const lut = this.lut;
    if (!lut) return;
    const ease = 1 - (1 - t) ** 3;
    const twist = 5.5 + (1 - ease) * 7; // stirring winds the swirl tighter, then it relaxes
    const spin = (1 - ease) * 2.4;
    const core = 0.28 + ease * 0.22; // the settled middle grows as it calms down
    const ringLen = lut.length;
    const data = this.image.data;
    for (let i = 0, p = 0; i < this.radius.length; i++, p += 4) {
      const r = this.radius[i];
      const a = this.angle[i] + spin;
      let v = (a / (Math.PI * 2) + r * twist * 0.16 + Math.sin(a * 3 + r * 6) * 0.05) % 1;
      if (v < 0) v += 1;
      const depth = Math.min(1, Math.max(0, (r - core) / (1 - core)));
      // Blend between neighbouring steps (both around the ring and toward the middle),
      // so the swirl has no visible bands.
      const df = (1 - depth ** 0.8) * (DEPTH_STEPS - 1);
      const d0 = Math.floor(df);
      const d1 = Math.min(DEPTH_STEPS - 1, d0 + 1);
      const dt = df - d0;
      const rf = v * ringLen;
      const r0 = Math.floor(rf) % ringLen;
      const r1 = (r0 + 1) % ringLen;
      const rt = rf - Math.floor(rf);
      const a0 = lut[r0][d0], a1 = lut[r0][d1], b0 = lut[r1][d0], b1 = lut[r1][d1];
      const shade = r > 0.94 ? 1 - (r - 0.94) * 0.9 : 1; // slight darkening at the rim
      for (let k = 0; k < 3; k++) {
        const top = a0[k] + (a1[k] - a0[k]) * dt;
        const bottom = b0[k] + (b1[k] - b0[k]) * dt;
        data[p + k] = (top + (bottom - top) * rt) * shade;
      }
      // soft anti-aliased rim instead of a hard cut
      data[p + 3] = r >= 1 ? 0 : r > 0.985 ? ((1 - r) / 0.015) * 255 : 255;
    }
    this.ctx.putImageData(this.image, 0, 0);
    // A soft highlight so it reads as wet paint.
    const g = this.ctx.createRadialGradient(this.w * 0.36, this.h * 0.3, 0, this.w * 0.36, this.h * 0.3, this.w * 0.42);
    g.addColorStop(0, 'rgba(255,255,255,0.26)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    this.ctx.fillStyle = g;
    this.ctx.globalCompositeOperation = 'source-atop';
    this.ctx.fillRect(0, 0, this.w, this.h);
    this.ctx.globalCompositeOperation = 'source-over';
  }
}
