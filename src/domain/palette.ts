/**
 * Curated palette. Every color is legible against the dark chart card and the
 * light activity list, so the user cannot pick an unreadable value.
 */
export const PALETTE = [
  '#40c463',
  '#2f9e44',
  '#12b886',
  '#0ca678',
  '#4dabf7',
  '#1c7ed6',
  '#5c7cfa',
  '#4c6ef5',
  '#9775fa',
  '#7950f2',
  '#e599f7',
  '#cc5de8',
  '#ff8787',
  '#f03e3e',
  '#ffa94d',
  '#f59f00',
] as const;

/** Background of a day with no logged time (matches the dark chart card). */
export const CELL_EMPTY_COLOR = '#161b22';

/** How far each level sits between the empty-cell color and the base color. */
const LEVEL_RATIOS = [0, 0.3, 0.55, 0.8, 1] as const;

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function rgbToHex(rgb: [number, number, number]): string {
  return `#${rgb.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
}

export function randomPaletteColor(): string {
  const index = Math.floor(Math.random() * PALETTE.length);
  return PALETTE[index] ?? PALETTE[0];
}

/**
 * Blend the activity color toward the empty-cell color. Level 4 (target met or
 * exceeded) is the pure activity color; lower levels are progressively fainter.
 */
export function shadeForLevel(baseHex: string, level: 0 | 1 | 2 | 3 | 4): string {
  if (level === 0) return CELL_EMPTY_COLOR;

  const ratio = LEVEL_RATIOS[level];
  const base = hexToRgb(baseHex);
  const empty = hexToRgb(CELL_EMPTY_COLOR);

  return rgbToHex([
    empty[0] + (base[0] - empty[0]) * ratio,
    empty[1] + (base[1] - empty[1]) * ratio,
    empty[2] + (base[2] - empty[2]) * ratio,
  ]);
}
