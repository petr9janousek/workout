// Tests for the exercises the app knows (catalog.ts) and matching names.
import { describe, it, expect } from 'vitest';
import { KNOWN_EXERCISES, allExercises, canDelete, exerciseById, hasName } from './catalog.ts';
import { EXERCISE_NAMES, foundAs, mainName, nameKey } from './names.ts';
import { createExercise, exercisesByName, guessType } from './exercises.ts';
import { guessMuscles } from './muscles.ts';
import { tipsFor, TIP_NAMES } from './tips.ts';

const same = (a: string, b: string) => nameKey(a) === nameKey(b);

describe('Names of the same exercise', () => {
  it('capitals, hyphens, plurals, word order and short forms don’t matter', () => {
    for (const [a, b] of [
      ['Hammer curls', 'hammer curl'], ['Push-ups', 'push up'], ['Pullups', 'Pull-up'], ['Crunches', 'crunch'],
      ['DB rows', 'Dumbbell row'], ['Bench press (dumbbell)', 'Dumbbell bench press'], ['Tricep push downs', 'Triceps pushdown'],
      ['RDL', 'Romanian deadlift'], ['Dead lift', 'Deadlift'], ['Farmers carry', "Farmer's carry"], ['Flat bench press', 'Bench press'],
      ['One arm DB row', 'Single-arm dumbbell row'],
    ]) expect(same(a, b), `${a} = ${b}`).toBe(true);
  });

  it('other names of an exercise are the same exercise', () => {
    for (const [a, b] of [
      ['OHP', 'Overhead press'], ['Military press', 'Overhead press'], ['Skull crushers', 'EZ bar skullcrusher'],
      ['Lat cable pullover', 'Straight-arm pulldown'], ['Back squat', 'Squat'], ['Rear delt flyes', 'Reverse fly'], ['Hex bar deadlift', 'Trap bar deadlift'],
    ]) expect(same(a, b), `${a} = ${b}`).toBe(true);
    expect(mainName('ohp')).toBe('Overhead press');
    expect(mainName('My weird curl')).toBe('My weird curl');
  });

  it('different exercises stay different', () => {
    for (const [a, b] of [
      ['Leg curl', 'Seated leg curl'], ['Bench press', 'Dumbbell bench press'], ['Bench press', 'Incline bench press'], ['Squat', 'Front squat'],
      ['Pull-up', 'Chin-up'], ['Pull-up', 'Assisted pull-up'], ['Lateral raise', 'Cable lateral raise'], ['Calf raise', 'Seated calf raise'],
      ['Hip abduction', 'Hip adduction'], ['Deadlift', 'Romanian deadlift'], ['Shoulder press', 'Overhead press'], ['💪', '🔥'], ['Dřep', 'Dřep s výskokem'],
    ]) expect(same(a, b), `${a} ≠ ${b}`).toBe(false);
  });

  it('every listed name belongs to one exercise the app knows, with its muscles and type', () => {
    const owners = new Map<string, string>();
    for (const [main, ...others] of EXERCISE_NAMES) {
      expect(KNOWN_EXERCISES).toContain(main);
      for (const name of [main, ...others]) {
        expect(mainName(name), name).toBe(main);
        expect(guessMuscles(name)).toEqual(guessMuscles(main));
        expect(guessType(name)).toBe(guessType(main));
      }
      expect(owners.has(nameKey(main))).toBe(false);
      owners.set(nameKey(main), main);
    }
    expect(new Set(KNOWN_EXERCISES.map(nameKey)).size).toBe(KNOWN_EXERCISES.length);
    expect(KNOWN_EXERCISES.filter((n) => !Object.keys(guessMuscles(n)).length)).toEqual([]);
  });

  it('a plan or a friend’s workout uses yours, whatever you call it, and keeps two you have apart', () => {
    const yours = [createExercise('Military press'), createExercise('DB bench')];
    const names = exercisesByName(yours);
    expect(names.findOrCreate({ name: 'Overhead press' })).toBe(yours[0]);
    expect(names.findOrCreate({ name: 'Dumbbell bench press' })).toBe(yours[1]);
    expect(names.created).toEqual([]);
    const both = [createExercise('Military press'), createExercise('Overhead press')];
    expect(both.map((e) => exercisesByName(both).find(e.name))).toEqual(both);
  });

  it('a search finds part of a name, in any order, or another name', () => {
    expect(foundAs('Dumbbell curl', 'curls')).toBe('Dumbbell curl');
    expect(foundAs('Dumbbell curl', 'DUMB')).toBe('Dumbbell curl');
    expect(foundAs('Dumbbell bench press', 'bench db')).toBe('Dumbbell bench press');
    expect(foundAs('Pull-up', 'pull u')).toBe('Pull-up');
    expect(foundAs('Overhead press', 'milit')).toBe('military press');
    expect(foundAs('Military press', 'overhead')).toBe('Overhead press');
    expect(foundAs('Dumbbell curl', 'row')).toBe(null);
    expect(foundAs('Squat', '')).toBe('Squat');
  });

  it('how-tos are found for a plural or hyphen-less name', () => {
    expect(tipsFor({ name: 'Hammer curls' })!.cues).toHaveLength(3);
    expect(tipsFor({ name: 'pushups' })!.cues).toHaveLength(3);
  });
});

describe('The exercises the app knows', () => {
  const yours = [createExercise('Hammer curl'), createExercise('Squat')];

  it('one per how-to', () => {
    expect(KNOWN_EXERCISES).toHaveLength(TIP_NAMES.length);
    expect(KNOWN_EXERCISES).toContain('EZ bar skullcrusher');
    expect(KNOWN_EXERCISES).toContain('Pull-up');
  });

  it('one list: yours, then the app’s you don’t have under any name', () => {
    const all = allExercises([...yours, createExercise('OHP')]);
    expect(all).toHaveLength(KNOWN_EXERCISES.length);
    expect(all.slice(0, 2)).toEqual(yours);
    expect(all.map((e) => e.name)).not.toContain('Overhead press');
    expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
  });

  it('one of the app’s keeps its id when it becomes yours, also when renamed', () => {
    const goblet = allExercises(yours).find((e) => e.name === 'Goblet squat')!;
    expect(exerciseById(goblet.id, yours)).toEqual(goblet);
    expect(allExercises([...yours, goblet]).filter((e) => e.name === 'Goblet squat')).toEqual([goblet]);
    const renamed = { ...goblet, name: 'My squat' };
    expect(exerciseById(goblet.id, [renamed])).toBe(renamed);
    const again = allExercises([renamed]).find((e) => e.name === 'Goblet squat')!;
    expect(again.id).not.toBe(goblet.id);
  });

  it('nothing to create when there’s one with that name', () => {
    expect(hasName('hammer curls', allExercises(yours))).toBe(true);
    expect(hasName('Military press', allExercises([]))).toBe(true);
    expect(hasName('Zercher carry', allExercises(yours))).toBe(false);
  });

  it('only your own can be deleted, or one you have twice', () => {
    const [own, one, two] = ['Zercher carry', 'Assisted pull-up', 'Assisted pull-ups'].map((n) => createExercise(n));
    expect(canDelete(own, [own])).toBe(true);
    expect(canDelete(one, [one])).toBe(false);
    expect(canDelete(two, [one, two])).toBe(true);
    expect(canDelete(allExercises([])[0], [])).toBe(false); // not stored
  });
});
