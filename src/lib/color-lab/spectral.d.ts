// Minimal types for spectral.js (the package ships without TypeScript types).
declare module 'spectral.js' {
  export class Color {
    constructor(input: string | number[]);
    sRGB: number[];
    toString(options?: { format?: 'hex' | 'rgb'; method?: 'map' | 'clip' }): string;
  }
  export function mix(...colors: [Color, number][]): Color;
}
