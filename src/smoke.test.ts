import { describe, expect, it } from 'vitest';

describe('test harness', () => {
  it('runs tests and has jsdom available', () => {
    expect(typeof document).toBe('object');
    expect(document.createElement('div')).toBeInstanceOf(HTMLElement);
  });
});
