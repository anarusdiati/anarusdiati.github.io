// Paint sets and recipes for Color Lab.
// Every set keeps White, because in real paint you make soft colors by adding white.

export interface Paint {
  name: string;
  hex: string;
}

export interface Recipe {
  name: string;
  dabs: Record<string, number>; // paint name -> number of dabs
}

export interface PaletteSet {
  id: 'pastel' | 'bold';
  label: string;
  paints: Paint[];
  recipes: Recipe[];
}

export const PALETTES: PaletteSet[] = [
  {
    id: 'pastel',
    label: 'Pastel',
    paints: [
      { name: 'White', hex: '#FFFFFF' },
      { name: 'Butter', hex: '#F8E08E' },
      { name: 'Peach', hex: '#F7B89A' },
      { name: 'Coral', hex: '#EE9B93' },
      { name: 'Rose', hex: '#EEA9C3' },
      { name: 'Lilac', hex: '#C3A8E0' },
      { name: 'Periwinkle', hex: '#9AA8F0' },
      { name: 'Sky', hex: '#93CBEA' },
      { name: 'Mint', hex: '#9ED8C0' },
      { name: 'Sage', hex: '#B4C79A' },
    ],
    recipes: [
      { name: 'Spring green', dabs: { Butter: 1, Sky: 1 } },
      { name: 'Lavender', dabs: { Rose: 1, Periwinkle: 1 } },
      { name: 'Apricot', dabs: { Peach: 3, Butter: 2 } },
      { name: 'Dusty blush', dabs: { Coral: 2, Sage: 1 } },
    ],
  },
  {
    id: 'bold',
    label: 'Bold',
    paints: [
      { name: 'White', hex: '#FFFFFF' },
      { name: 'Black', hex: '#1B1B1F' },
      { name: 'Yellow', hex: '#F7D117' },
      { name: 'Orange', hex: '#F2802B' },
      { name: 'Red', hex: '#D7263D' },
      { name: 'Magenta', hex: '#C2185B' },
      { name: 'Blue', hex: '#1F3FA8' },
      { name: 'Cyan', hex: '#0096C7' },
      { name: 'Green', hex: '#1E7B4F' },
      { name: 'Brown', hex: '#7A4A2A' },
    ],
    recipes: [
      { name: 'Fresh green', dabs: { Blue: 1, Yellow: 1 } },
      { name: 'Violet', dabs: { Red: 2, Blue: 3 } },
      { name: 'Sunset orange', dabs: { Red: 1, Yellow: 2 } },
      { name: 'Soft grey', dabs: { Blue: 1, Orange: 1 } },
    ],
  },
];

export const getPalette = (id: PaletteSet['id']) => PALETTES.find((p) => p.id === id) ?? PALETTES[0];
