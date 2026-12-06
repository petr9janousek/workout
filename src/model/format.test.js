// Tests for the text helpers (format.js).
import { describe, it, expect } from 'vitest';
import { round1, formatChange, plural, count, formatNumber } from './format.js';

describe('Numbers and words for the screen', () => {
  it('round1 drops float noise, formatNumber trailing zeros', () => {
    expect(round1(62.50000001)).toBe(62.5);
    expect(round1(0.1 + 0.2)).toBe(0.3);
    expect(formatNumber(60)).toBe('60');
  });

  it('formatChange: a change as a signed percentage', () => {
    expect(formatChange(0.27)).toBe('+27%');
    expect(formatChange(-0.05)).toBe('−5%');
    expect(formatChange(0)).toBe('+0%');
  });

  it('plural and count', () => {
    expect(plural(1, 'set')).toBe('set');
    expect(plural(0, 'set')).toBe('sets');
    expect(count(3, 'day')).toBe('3 days');
    expect(count(1, 'exercise')).toBe('1 exercise');
  });
});
