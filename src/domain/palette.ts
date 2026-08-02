/**
 * Pad colors. Each one has to read as a lit rubber pad on either chassis, so
 * they are saturated but earthy rather than neon: a screen-bright hue floats
 * off the warm panel instead of sitting in it.
 *
 * How a pad is shaded for a given intensity is a presentation concern, handled
 * in CSS with color-mix against the current theme's unlit pad. That is what
 * lets both themes light the same colors correctly.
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

export function randomPaletteColor(): string {
  const index = Math.floor(Math.random() * PALETTE.length);
  return PALETTE[index] ?? PALETTE[0];
}
