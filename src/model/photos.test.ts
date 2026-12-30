// Tests for photos.js: adjustments, labels and the body weight next to a photo.

import { describe, it, expect } from 'vitest';
import { cleanAdjust, byDate, weekLabel, weightNear } from './photos.ts';

const photo = (id: string, takenAt: string) => ({ id, takenAt });

describe('Progress photos', () => {
  it('keeps adjustments within range, and none when nothing changed', () => {
    expect(cleanAdjust({ tilt: 25, light: 1, warmth: -0.3 })).toEqual({ tilt: 10, warmth: -0.3 });
    expect(cleanAdjust({ tilt: 0, light: 1 })).toBe(null);
    expect(cleanAdjust('nonsense')).toBe(null);
  });
  it('labels photos by weeks since the first', () => {
    const list = byDate([photo('b', '2026-11-15T09:00:00Z'), photo('a', '2026-10-04T09:00:00Z')]);
    expect(list.map((p) => p.id)).toEqual(['a', 'b']);
    expect(weekLabel(list[0], list[0])).toBe('First');
    expect(weekLabel(list[1], list[0])).toBe('Week 6');
  });
  it('finds the body weight logged around the photo', () => {
    const weights = [{ date: '2026-11-10', weight: 70 }, { date: '2026-11-14', weight: 69.5 }];
    expect(weightNear(photo('b', '2026-11-15T09:00:00Z'), weights)).toBe(69.5);
    expect(weightNear(photo('c', '2026-12-15T09:00:00Z'), weights)).toBe(null);
  });
});
