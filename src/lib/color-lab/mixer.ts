// Paint-like color mixing on top of spectral.js (Kubelka-Munk theory).
// Normal screen mixing averages RGB, so blue + yellow turns grey. Mixing reflectance
// curves the way pigments do gives the green you would get with real paint.
import { Color, mix } from 'spectral.js';

export type RGB = [number, number, number];

const colorCache = new Map<string, Color>();

/** Reuses Color objects for hex strings, because building one computes its reflectance curve. */
export function toColor(hex: string): Color {
  let c = colorCache.get(hex);
  if (!c) {
    c = new Color(hex);
    colorCache.set(hex, c);
  }
  return c;
}

export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** Mixes two colors: t = 0 gives a, t = 1 gives b. */
export function mixTwo(a: string, b: string, t: number): string {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return mix([toColor(a), 1 - t], [toColor(b), t]).toString();
}

/** Same as mixTwo, but for raw RGB values coming from the canvas. */
export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const out = mix([new Color(a.map(Math.round)), 1 - t], [new Color(b.map(Math.round)), t]).toString();
  return hexToRgb(out);
}

/** Mixes any number of paints, weighted by how many dabs of each are in the dish. */
export function mixMany(parts: { hex: string; amount: number }[]): string | null {
  const used = parts.filter((p) => p.amount > 0);
  if (used.length === 0) return null;
  if (used.length === 1) return used[0].hex;
  return mix(...used.map((p) => [toColor(p.hex), p.amount] as [Color, number])).toString();
}

/** n evenly spaced paint-mixed steps from a to b, handy for gradients. */
export function ramp(a: string, b: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => mixTwo(a, b, i / (n - 1)));
}

export const cssGradient = (a: string, b: string, n = 16) => `linear-gradient(90deg, ${ramp(a, b, n).join(', ')})`;
