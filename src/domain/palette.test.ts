import { describe, expect, it } from 'vitest';
import { CELL_EMPTY_COLOR, PALETTE, randomPaletteColor, shadeForLevel } from './palette';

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

describe('shadeForLevel', () => {
  it('returns the empty-cell color for level 0', () => {
    expect(shadeForLevel('#40c463', 0)).toBe(CELL_EMPTY_COLOR);
  });

  it('returns the exact base color at level 4', () => {
    expect(shadeForLevel('#40c463', 4)).toBe('#40c463');
  });

  it('returns valid hex for every level', () => {
    for (const level of [0, 1, 2, 3, 4] as const) {
      expect(shadeForLevel('#40c463', level)).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('gets progressively closer to the base color as level rises', () => {
    const distance = (hex: string) => {
      const value = Number.parseInt(hex.slice(1), 16);
      return Math.abs((value >> 16) - 0x40) + Math.abs(((value >> 8) & 0xff) - 0xc4);
    };
    const distances = ([1, 2, 3, 4] as const).map((level) =>
      distance(shadeForLevel('#40c463', level)),
    );
    expect(distances[0]).toBeGreaterThan(distances[1]!);
    expect(distances[1]).toBeGreaterThan(distances[2]!);
    expect(distances[2]).toBeGreaterThan(distances[3]!);
  });

  it('normalizes uppercase input', () => {
    expect(shadeForLevel('#40C463', 4)).toBe('#40c463');
  });
});
