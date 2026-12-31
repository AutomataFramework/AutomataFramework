import type { GlyphName } from '../../maps/glyphs.ts'

export const glyphs: Record<GlyphName, string> = {
  pin: 'M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  door: 'M3 21h18M5 21V3h14v18M14 12h1',
  checkpoint: 'M5 22V3c5-4 9 4 15 0v10c-6 4-10-4-15 0',
  sign: 'M12 3v2m0 9v7M3 5h14l5 4.5-5 4.5H3Z',
  shop: 'M2 10l3-7h14l3 7a5 5 0 0 1-10 0 5 5 0 0 1-10 0ZM4 14v7h16v-7M12 10V3',
  quest: 'M6 8a6 6 0 1 1 9 5c-2 1-3 2-3 4M12 21h.01',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0Z',
  enemy: 'M7 21v-4a8 8 0 0 1-4-7 9 8 0 1 1 18 0 8 8 0 0 1-4 7v4ZM7 10l3 2m7-2-3 2m-2 6v3',
  item: 'M2 9l5-6h10l5 6-10 12ZM2 9h20M12 3 8 9l4 12 4-12Z',
  chest: 'M2 10V8a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v12H2ZM2 11h8m4 0h8M10 9h4v6h-4Z',
  key: 'M13 8a5 5 0 1 1 3 5l-8 8H3v-5l3-3h2v-2ZM17 7h.01',
  'stairs-up': 'M2 21h6v-5h5v-5h5V6h4M3 11l7-7M3 4h7v7',
  'stairs-down': 'M2 6h4v5h5v5h5v5h6M14 4l7 7M14 11h7V4',
  save: 'M3 3h14l4 4v14H3ZM8 3v6h7V3M7 21v-7h10v7',
  danger: 'M12 2 1 21h22ZM12 9v5m0 3h.01',
  star: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
  home: 'M2 11l10-9 10 9M5 9v12h5v-7h4v7h5V9',
  exit: 'M11 3H3v18h8M9 12h13m-6-6 6 6-6 6',
}
