// Tests for the exercises the app knows (catalog.js) and matching names.
import { describe, it, expect } from 'vitest';
import { KNOWN_EXERCISES, knownToAdd, isKnownName } from './catalog.ts';
import { nameKey, nameMatches, createExercise } from './exercises.ts';
import { tipsFor, TIP_NAMES } from './tips.ts';

describe('Names, whatever the capitalisation, hyphens or plural', () => {
  it('nameKey', () => {
    expect(nameKey('Hammer curls')).toBe(nameKey('hammer curl'));
    expect(nameKey('Push-ups')).toBe(nameKey('push up'));
    expect(nameKey('Pullups')).toBe(nameKey('Pull-up'));
    expect(nameKey('Bench press')).toBe('benchpress'); // "press" stays
    expect(nameKey('Squat')).not.toBe(nameKey('Squat press'));
  });

  it('a search matches part of a name, also as a plural', () => {
    expect(nameMatches('Dumbbell curl', 'curls')).toBe(true);
    expect(nameMatches('Dumbbell curl', 'DUMB')).toBe(true);
    expect(nameMatches('Dumbbell curl', 'row')).toBe(false);
  });

  it('how-tos are found for a plural or hyphen-less name', () => {
    expect(tipsFor({ name: 'Hammer curls' })!.cues).toHaveLength(3);
    expect(tipsFor({ name: 'pushups' })!.cues).toHaveLength(3);
  });
});

describe('The exercises the app knows', () => {
  const yours = [createExercise('Hammer curl'), createExercise('Squat')];

  it('one per how-to, named as in the plans', () => {
    expect(KNOWN_EXERCISES).toHaveLength(TIP_NAMES.length);
    expect(KNOWN_EXERCISES).toContain('EZ bar skullcrusher');
    expect(KNOWN_EXERCISES).toContain('Pull-up');
  });

  it('a search offers the ones you don’t have yet', () => {
    expect(knownToAdd('curl', yours)).toContain('Barbell curl');
    expect(knownToAdd('curl', yours)).not.toContain('Hammer curl'); // yours already
    expect(knownToAdd('hammer curls', [])).toEqual(['Hammer curl']);
    expect(knownToAdd('', [])).toEqual([]);
    expect(knownToAdd('raise', [], { muscle: 'calves' })).toEqual(['Calf raise']);
  });

  it('nothing to create when the name is yours or a known one', () => {
    expect(isKnownName('hammer curls', yours)).toBe(true);
    expect(isKnownName('Leg press', [])).toBe(true);
    expect(isKnownName('Zercher carry', yours)).toBe(false);
  });
});
