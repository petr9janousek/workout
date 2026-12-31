// Tests for finding an exercise's picture by its name (pictures.ts).
import { describe, it, expect } from 'vitest';
import { pictureFor } from './pictures.ts';
import { KNOWN_EXERCISES } from './catalog.ts';

describe('pictureFor', () => {
  it('finds a known exercise, however the name is written', () => {
    expect(pictureFor('Bench press')).toBeTruthy();
    expect(pictureFor('Assisted pull-ups')).toBe(pictureFor('assisted pull-up'));
  });

  it('has one for every exercise the app knows, drawn inside its 48 × 48 grid', () => {
    expect(KNOWN_EXERCISES.filter((name) => !pictureFor(name))).toEqual([]);
    for (const name of KNOWN_EXERCISES) {
      for (const part of pictureFor(name)!.split(' | ')) {
        expect(part).toMatch(/^(limb|main|help|torso|torso-main|spot-main|spot-help|gear|pad|cable|head|dot|plate|dumbbell|dumbbell-up)( \d+(\.\d+)?,\d+(\.\d+)?)+$/);
        expect(Math.max(...part.match(/[\d.]+/g)!.map(Number))).toBeLessThanOrEqual(48);
      }
    }
  });

  it('finds the same movement with the same equipment under another name', () => {
    expect(pictureFor('EZ bar curl')).toBe(pictureFor('Barbell curl'));
    expect(pictureFor('Single arm cable crossover')).toBe(pictureFor('Cable fly'));
    expect(pictureFor('DB lateral raises')).toBe(pictureFor('Lateral raise'));
    expect(pictureFor('Lateral raise machine')).toBe(pictureFor('Machine lateral raise'));
  });

  it('tells equipment and movements apart', () => {
    const raises = ['Lateral raise', 'Cable lateral raise', 'Machine lateral raise'].map(pictureFor);
    expect(new Set(raises).size).toBe(3);
    for (const name of ['Close-grip bench press', 'Front squat', 'Seated leg curl', 'Band pull-up', 'Single-leg hip thrust', 'Wall sit', 'Grip', '', undefined]) {
      expect(pictureFor(name)).toBeNull();
    }
  });
});
