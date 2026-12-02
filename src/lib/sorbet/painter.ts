// The painting surface: paper, wet paint, brushes, undo/redo and export.
// Three stacked canvases, all at export resolution:
//   paper   : off-white paper, or the user's photo
//   paint   : what the user paints (transparent where empty)
//   overlay : faint paper grain on top of the paint, plus the small signature
import { hexToRgb, mixRgb, type RGB } from './mixer';

export type BrushId = 'fine' | 'round' | 'wide' | 'blend' | 'eraser';

interface BrushSpec {
  size: number; // diameter at 1080 px, in canvas pixels
  flat: boolean; // flat brushes leave a wide, thin mark
  hardness: number; // 0..1, how much of the stamp is solid before it fades out
  flow: number; // paint laid down per stamp
  reach: number; // how far one continuous stroke goes before it starts to look dry, in canvas pixels
  spacing: number; // distance between stamps, as a fraction of the size
}

const BRUSHES: Record<BrushId, BrushSpec> = {
  fine: { size: 7, flat: false, hardness: 0.55, flow: 0.55, reach: 9000, spacing: 0.18 },
  round: { size: 24, flat: false, hardness: 0.5, flow: 0.32, reach: 6000, spacing: 0.1 },
  wide: { size: 58, flat: true, hardness: 0.6, flow: 0.28, reach: 4200, spacing: 0.06 },
  blend: { size: 46, flat: false, hardness: 0.15, flow: 0.22, reach: Infinity, spacing: 0.08 },
  eraser: { size: 40, flat: false, hardness: 0.5, flow: 0.45, reach: Infinity, spacing: 0.1 },
};

const PICKUP = 0.07; // how much wet paint on the paper rubs into the brush per stamp
const HISTORY_LIMIT = 20;
const PAPER = '#FFFDF8';

export interface PainterState {
  brush: BrushId;
  color: string | null; // color loaded on the brush, null when clean
  canUndo: boolean;
  canRedo: boolean;
  isEmpty: boolean;
}

export class Painter {
  readonly paper: HTMLCanvasElement;
  readonly paint: HTMLCanvasElement;
  readonly overlay: HTMLCanvasElement;
  private pctx: CanvasRenderingContext2D;
  private bctx: CanvasRenderingContext2D; // paper layer, read when smudging a photo
  private hasPhoto = false;
  width = 1080;
  height = 1080;

  brush: BrushId = 'round';
  sizeMul = 1; // the size slider: 1 is each brush's normal size
  private brushColor: RGB | null = null;
  private dipColor: RGB | null = null; // the clean color from the dish; every new stroke starts with it
  private load = 0;
  private blendCarry: { rgb: RGB; a: number } | null = null;

  private undoStack: HTMLCanvasElement[] = [];
  private redoStack: HTMLCanvasElement[] = [];
  private drawing = false;
  private last: { x: number; y: number; p: number } | null = null;
  private leftover = 0; // distance carried over between pointer events, keeps stamp spacing even
  private empty = true;

  /** Called whenever something the UI shows changes. */
  onChange: (s: PainterState) => void = () => {};
  /** Called when the user tries to paint with a clean brush. */
  onNeedPaint: () => void = () => {};
  /** Called with the brush cursor position in CSS pixels (or null to hide it). */
  onCursor: (pos: { x: number; y: number; size: number } | null) => void = () => {};

  constructor(private sheet: HTMLElement) {
    const make = (cls: string) => {
      const c = document.createElement('canvas');
      c.className = cls;
      sheet.appendChild(c);
      return c;
    };
    this.paper = make('cl-paper');
    this.paint = make('cl-paint');
    this.overlay = make('cl-overlay');
    this.pctx = this.paint.getContext('2d', { willReadFrequently: true })!;
    this.bctx = this.paper.getContext('2d', { willReadFrequently: true })!;
    this.bindPointer();
  }

  get state(): PainterState {
    return {
      brush: this.brush,
      color: this.dipColor ? '#' + this.dipColor.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('') : null,
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
      isEmpty: this.empty,
    };
  }

  private emit() {
    this.onChange(this.state);
  }

  /** Starts a fresh sheet at the given size. With a photo, the photo becomes the paper. */
  newPaper(width: number, height: number, photo?: CanvasImageSource) {
    this.width = width;
    this.height = height;
    for (const c of [this.paper, this.paint, this.overlay]) {
      c.width = width;
      c.height = height;
    }
    this.sheet.style.aspectRatio = `${width} / ${height}`;
    this.hasPhoto = !!photo;
    drawPaper(this.bctx, width, height);
    if (photo) this.bctx.drawImage(photo, 0, 0, width, height);
    // Paper grain would add noise to a photo, so photos only get the signature.
    drawOverlay(this.overlay.getContext('2d')!, width, height, !photo);
    this.undoStack = [];
    this.redoStack = [];
    this.empty = true;
    this.emit();
  }

  setBrush(id: BrushId) {
    this.brush = id;
    this.emit();
  }

  setSizeMul(mul: number) {
    this.sizeMul = mul;
    this.emit();
  }

  /** Diameter of the current brush in canvas pixels, at normal pressure. */
  brushDiameter() {
    return BRUSHES[this.brush].size * this.sizeScale() * this.sizeMul;
  }

  /** Loads the brush with paint from the mixing dish. */
  dip(hex: string) {
    this.dipColor = hexToRgb(hex);
    this.brushColor = this.dipColor;
    this.load = 1;
    this.emit();
  }

  /** Rinses the brush in water. */
  clean() {
    this.dipColor = null;
    this.brushColor = null;
    this.load = 0;
    this.emit();
  }

  undo() {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(this.snapshot());
    this.restore(prev);
  }

  redo() {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(this.snapshot());
    this.restore(next);
  }

  /** The finished painting as a PNG: paper, paint, grain and signature. No frame or background. */
  toBlob(): Promise<Blob> {
    const out = document.createElement('canvas');
    out.width = this.width;
    out.height = this.height;
    const ctx = out.getContext('2d')!;
    ctx.drawImage(this.paper, 0, 0);
    ctx.drawImage(this.paint, 0, 0);
    ctx.drawImage(this.overlay, 0, 0);
    return new Promise((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), 'image/png'));
  }

  // ── history ────────────────────────────────────────────────────────────

  private snapshot(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.width;
    c.height = this.height;
    c.getContext('2d')!.drawImage(this.paint, 0, 0);
    (c as HTMLCanvasElement & { wasEmpty?: boolean }).wasEmpty = this.empty;
    return c;
  }

  private restore(c: HTMLCanvasElement) {
    this.pctx.clearRect(0, 0, this.width, this.height);
    this.pctx.drawImage(c, 0, 0);
    this.empty = (c as HTMLCanvasElement & { wasEmpty?: boolean }).wasEmpty ?? false;
    this.emit();
  }

  private pushHistory() {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift();
    this.redoStack = [];
  }

  // ── pointer input ──────────────────────────────────────────────────────

  private toCanvas(e: PointerEvent) {
    const r = this.overlay.getBoundingClientRect();
    const sx = this.width / r.width;
    return {
      x: (e.clientX - r.left) * sx,
      y: (e.clientY - r.top) * sx,
      // Mouse reports 0.5 while pressed; pens report real pressure.
      p: e.pointerType === 'pen' ? Math.max(0.15, e.pressure || 0.5) : 0.6,
      cssX: e.clientX - r.left,
      cssY: e.clientY - r.top,
      scale: 1 / sx,
    };
  }

  private bindPointer() {
    const el = this.overlay; // the top canvas receives the input
    el.style.touchAction = 'none';

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); // no text selection or scrolling while painting
      const pt = this.toCanvas(e);
      const spec = BRUSHES[this.brush];
      const usesPaint = this.brush === 'fine' || this.brush === 'round' || this.brush === 'wide';
      if (usesPaint && !this.dipColor) {
        this.onNeedPaint();
        return;
      }
      // Paint never runs out: each new stroke starts with a full brush of the dish color.
      if (usesPaint) {
        this.brushColor = this.dipColor;
        this.load = 1;
      }
      el.setPointerCapture(e.pointerId);
      this.pushHistory();
      this.drawing = true;
      this.leftover = 0;
      this.last = pt;
      if (this.brush === 'blend') {
        const s = this.sample(pt.x, pt.y);
        this.blendCarry = s.a > 0.02 ? s : null;
      }
      this.stamp(pt.x, pt.y, pt.p, 0, spec);
      this.emit();
    });

    el.addEventListener('pointermove', (e) => {
      const first = this.toCanvas(e);
      this.onCursor({ x: first.cssX, y: first.cssY, size: this.brushDiameter() * first.scale });
      if (!this.drawing || !this.last) return;
      const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
      const spec = BRUSHES[this.brush];
      for (const ev of events.length ? events : [e]) {
        const pt = this.toCanvas(ev);
        this.strokeTo(pt, spec);
      }
      this.emit();
    });

    const end = () => {
      if (!this.drawing) return;
      this.drawing = false;
      this.last = null;
      this.blendCarry = null;
      this.emit();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('pointerleave', () => this.onCursor(null));
  }

  /** Brushes keep the same look on bigger papers, e.g. 16:9 at 1920 px wide. */
  private sizeScale() {
    return Math.min(this.width, this.height) / 1080;
  }

  private strokeTo(pt: { x: number; y: number; p: number }, spec: BrushSpec) {
    const last = this.last!;
    const dx = pt.x - last.x;
    const dy = pt.y - last.y;
    const dist = Math.hypot(dx, dy);
    const step = Math.max(1, spec.size * this.sizeScale() * this.sizeMul * spec.spacing);
    const angle = Math.atan2(dy, dx);
    let d = step - this.leftover;
    while (d <= dist) {
      const t = d / dist;
      this.stamp(last.x + dx * t, last.y + dy * t, last.p + (pt.p - last.p) * t, angle, spec);
      if (spec.reach !== Infinity) this.load = Math.max(0, this.load - step / (spec.reach * this.sizeScale()));
      d += step;
    }
    this.leftover = dist - (d - step);
    this.last = pt;
  }

  /** Average color and coverage of the wet paint around a point. */
  private sample(x: number, y: number): { rgb: RGB; a: number } {
    const px = Math.max(0, Math.min(this.width - 3, Math.round(x) - 1));
    const py = Math.max(0, Math.min(this.height - 3, Math.round(y) - 1));
    const d = this.pctx.getImageData(px, py, 3, 3).data;
    if (this.hasPhoto) {
      // On a photo, the brush sees the paint and the photo under it together.
      // Smudges are painted on the paint layer, so the eraser can always bring the photo back.
      const base = this.bctx.getImageData(px, py, 3, 3).data;
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) {
        const t = d[i + 3] / 255;
        r += d[i] * t + base[i] * (1 - t);
        g += d[i + 1] * t + base[i + 1] * (1 - t);
        b += d[i + 2] * t + base[i + 2] * (1 - t);
      }
      return { rgb: [r / 9, g / 9, b / 9], a: 1 };
    }
    let r = 0, g = 0, b = 0, a = 0;
    for (let i = 0; i < d.length; i += 4) {
      const w = d[i + 3];
      r += d[i] * w;
      g += d[i + 1] * w;
      b += d[i + 2] * w;
      a += w;
    }
    if (a === 0) return { rgb: [255, 255, 255], a: 0 };
    return { rgb: [r / a, g / a, b / a], a: a / (9 * 255) };
  }

  private stamp(x: number, y: number, pressure: number, angle: number, spec: BrushSpec) {
    const ctx = this.pctx;
    const size = spec.size * this.sizeScale() * this.sizeMul * (0.45 + pressure * 0.9);
    const radius = size / 2;
    let rgb: RGB;
    let alpha: number;

    if (this.brush === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      rgb = [0, 0, 0];
      alpha = spec.flow;
    } else if (this.brush === 'blend') {
      // Drag the wet paint along, mixing it with what is under the brush.
      const s = this.sample(x, y);
      if (!this.blendCarry) {
        if (s.a > 0.02) this.blendCarry = s;
        return;
      }
      const c = this.blendCarry;
      // The carried paint changes slowly, so dragging leaves a gradient instead of one flat color.
      if (s.a > 0.02) c.rgb = mixRgb(c.rgb, s.rgb, 0.06 * s.a);
      c.a = c.a * 0.9 + s.a * 0.1;
      ctx.globalCompositeOperation = 'source-over';
      rgb = c.rgb;
      alpha = spec.flow * c.a;
    } else {
      // Wet-on-wet: the brush picks up a little of the paint already on the paper.
      const s = this.sample(x, y);
      if (s.a > 0.05 && this.brushColor) this.brushColor = mixRgb(this.brushColor, s.rgb, PICKUP * s.a);
      ctx.globalCompositeOperation = 'source-over';
      rgb = this.brushColor!;
      // Full paint for most of the stroke. Only a very long stroke thins out at the end, like a dry brush.
      const dry = this.load > 0.35 ? 1 : 0.15 + 0.85 * (this.load / 0.35);
      alpha = spec.flow * dry;
      this.empty = false;
    }

    const [r, g, b] = rgb.map(Math.round);
    ctx.save();
    ctx.translate(x, y);
    if (spec.flat) {
      ctx.rotate(angle + Math.PI / 2);
      ctx.scale(1, 0.3);
    }
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
    grad.addColorStop(spec.hardness, `rgba(${r},${g},${b},1)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}

// ── paper and signature ──────────────────────────────────────────────────

function drawPaper(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  // Very soft, uneven tone like real cotton paper.
  for (let i = 0; i < 14; i++) {
    const x = ((i * 7919) % 997) / 997 * w;
    const y = ((i * 104729) % 991) / 991 * h;
    const r = Math.max(w, h) * (0.18 + ((i * 31) % 10) / 40);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, i % 2 ? 'rgba(245,236,220,0.18)' : 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
}

/** Grain that sits on top of the paint so the paper texture shows through, plus the signature. */
function drawOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, grain = true) {
  if (!grain) {
    drawSignature(ctx, w, h);
    return;
  }
  const img = ctx.createImageData(w, h);
  const d = img.data;
  let seed = 1234567;
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < d.length; i += 4) {
    const n = rand();
    if (n > 0.5) {
      // light speck
      d[i] = d[i + 1] = d[i + 2] = 255;
      d[i + 3] = (n - 0.5) * 34;
    } else {
      // dark speck
      d[i] = 90;
      d[i + 1] = 80;
      d[i + 2] = 60;
      d[i + 3] = (0.5 - n) * 22;
    }
  }
  ctx.putImageData(img, 0, 0);
  drawSignature(ctx, w, h);
}

// Sorbet logo (24 x 24 units): a cup with three pastel scoops.
const LOGO: [string, string, number?][] = [
  ['M6 13h12l-1.6 7.2a1.5 1.5 0 01-1.5 1.2H9.1a1.5 1.5 0 01-1.5-1.2z', '#C3A8E0'],
  ['M5.3 10.6a4 4 0 108 0a4 4 0 10-8 0z', '#EEA9C3'],
  ['M10.8 10.3a4 4 0 108 0a4 4 0 10-8 0z', '#9ED8C0'],
  ['M8.4 6.4a3.6 3.6 0 107.2 0a3.6 3.6 0 10-7.2 0z', '#F8E08E'],
  ['M10 5.4a1 1 0 102 0a1 1 0 10-2 0z', '#FFFFFF', 0.6],
];

/** Small signature centered at the bottom: logo, "Sorbet", and "by AИANA" underneath. */
function drawSignature(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const u = Math.min(w, h) / 1080;
  const logo = 30 * u;
  const gap = 7 * u;
  const nameFont = `italic 500 ${22 * u}px Lora, Georgia, serif`;
  const byFont = `500 ${9.5 * u}px Inter, ui-sans-serif, system-ui, sans-serif`;
  const brandFont = `800 ${9.5 * u}px Arial, Helvetica, sans-serif`;
  const spaced = (px: number) => {
    if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`;
  };

  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.font = nameFont;
  spaced(0);
  const nameW = ctx.measureText('Sorbet').width;
  ctx.font = byFont;
  spaced(0.8 * u);
  const byW = ctx.measureText('by ').width;
  ctx.font = brandFont;
  const brandW = ctx.measureText('AИANA').width;
  const textW = Math.max(nameW, byW + brandW);

  const x0 = (w - (logo + gap + textW)) / 2;
  const bottom = h - 24 * u;
  const top = bottom - logo;

  // logo
  ctx.save();
  ctx.translate(x0, top);
  ctx.scale(logo / 24, logo / 24);
  ctx.globalAlpha = 0.85;
  for (const [d, fill, a] of LOGO) {
    ctx.globalAlpha = 0.85 * (a ?? 1);
    ctx.fillStyle = fill;
    ctx.fill(new Path2D(d));
  }
  ctx.restore();

  // "Sorbet" with "by AИANA" underneath
  const tx = x0 + logo + gap;
  ctx.font = nameFont;
  spaced(0);
  ctx.fillStyle = 'rgba(40,44,60,0.72)';
  ctx.fillText('Sorbet', tx, top + 19 * u);
  ctx.font = byFont;
  spaced(0.8 * u);
  ctx.fillStyle = 'rgba(40,44,60,0.48)';
  ctx.fillText('by ', tx + 1 * u, top + 31 * u);
  ctx.font = brandFont;
  ctx.fillStyle = 'rgba(40,44,60,0.55)';
  ctx.fillText('AИANA', tx + 1 * u + byW, top + 31 * u);
  ctx.restore();
}
