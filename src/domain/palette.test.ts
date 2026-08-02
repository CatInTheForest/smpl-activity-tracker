import { describe, expect, it } from 'vitest';
import { PALETTE, randomPaletteColor } from './palette';

describe('PALETTE', () => {
  it('holds 16 distinct #rrggbb colors', () => {
    expect(PALETTE).toHaveLength(16);
    expect(new Set(PALETTE).size).toBe(16);
    for (const color of PALETTE) expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('randomPaletteColor', () => {
  it('always returns a color from the palette', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(PALETTE).toContain(randomPaletteColor());
    }
  });
});
