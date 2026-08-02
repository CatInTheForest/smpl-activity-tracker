import { describe, expect, it } from 'vitest';
import { MAX_MINUTES_PER_DAY, formatDuration, fromMinutes, toMinutes } from './time';

describe('toMinutes', () => {
  it('combines hours and minutes', () => {
    expect(toMinutes(1, 30)).toBe(90);
    expect(toMinutes(0, 45)).toBe(45);
    expect(toMinutes(2, 0)).toBe(120);
  });

  it('treats NaN or negative parts as zero', () => {
    expect(toMinutes(Number.NaN, 30)).toBe(30);
    expect(toMinutes(-3, 15)).toBe(15);
  });
});

describe('fromMinutes', () => {
  it('splits total minutes into hours and minutes', () => {
    expect(fromMinutes(90)).toEqual({ hours: 1, minutes: 30 });
    expect(fromMinutes(45)).toEqual({ hours: 0, minutes: 45 });
    expect(fromMinutes(0)).toEqual({ hours: 0, minutes: 0 });
  });
});

describe('formatDuration', () => {
  it('formats hours and minutes together', () => {
    expect(formatDuration(90)).toBe('1h 30m');
  });

  it('omits the zero part', () => {
    expect(formatDuration(120)).toBe('2h');
    expect(formatDuration(45)).toBe('45m');
  });

  it('formats zero as 0m', () => {
    expect(formatDuration(0)).toBe('0m');
  });
});

describe('MAX_MINUTES_PER_DAY', () => {
  it('is a full day', () => {
    expect(MAX_MINUTES_PER_DAY).toBe(1440);
  });
});
