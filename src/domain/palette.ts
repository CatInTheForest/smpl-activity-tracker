/**
 * Pad colors. Each one has to read as a lit rubber pad on the cream panel, so
 * they are saturated but earthy rather than neon: a screen-bright hue floats
 * off a warm background instead of sitting in it.
 */
export const PALETTE = [
  '#4e9a51',
  '#35703c',
  '#2f8a6f',
  '#1f6d63',
  '#2f7da8',
  '#2a5c8f',
  '#4a5da8',
  '#5a4f9e',
  '#7a4a97',
  '#95468a',
  '#a8437a',
  '#a83f5a',
  '#b04a34',
  '#a3661f',
  '#8c7420',
  '#6b7a2c',
] as const;

/** An unlit pad: the color of a day with no logged time. */
export const CELL_EMPTY_COLOR = '#c6c0b0';

/** How far each level sits between the unlit pad and the base color. */
const LEVEL_RATIOS = [0, 0.35, 0.6, 0.82, 1] as const;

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
 * Blend the activity color toward the unlit pad. Level 4 (target met or
 * exceeded) is the pure activity color; lower levels read as a pad lit dimly.
 * Level 1 starts well clear of the unlit color so a short session is still
 * visible on the panel.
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
