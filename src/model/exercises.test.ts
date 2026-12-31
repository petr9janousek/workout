// Tests for finding exercises by name (exercises.ts).
import { describe, it, expect } from 'vitest';
import { createExercise, exercisesByName, nameKey, typeTag } from './exercises.ts';

describe('exercisesByName', () => {
  const squat = createExercise('Squat', 'weight');

  it('finds yours by name in any capitalisation', () => {
    const names = exercisesByName([squat]);
    expect(names.find('sQuAt')).toBe(squat);
    expect(names.find('Lunge')).toBeUndefined();
    expect(names.find(undefined)).toBeUndefined();
  });

  it('takes a plural or a hyphen as the same exercise, the exact name first', () => {
    const [one, many] = [createExercise('Assisted pull-up'), createExercise('Assisted pull-ups')];
    expect(exercisesByName([one]).findOrCreate({ name: 'assisted pull ups' })).toBe(one);
    expect(exercisesByName([one, many]).find('Assisted pull-up')).toBe(one);
    expect(exercisesByName([one, many]).find('Assisted pull-ups')).toBe(many);
  });

  it('keeps names in other alphabets apart', () => {
    expect(nameKey('Присед')).not.toBe(nameKey('Жим лёжа'));
    expect(nameKey('Dřep')).toBe('dřep');
  });

  it('creates a missing one once (with its type and muscles) and lists it', () => {
    const names = exercisesByName([squat]);
    expect(names.findOrCreate({ name: 'squat' })).toBe(squat);
    const lunge = names.findOrCreate({ name: 'Lunge', type: 'reps', muscles: { quads: 1 } });
    expect(lunge).toMatchObject({ name: 'Lunge', type: 'reps', muscles: { quads: 1 } });
    expect(names.findOrCreate({ name: 'LUNGE' })).toBe(lunge);
    expect(names.created).toEqual([lunge]);
    expect(names.findOrCreate({ name: 'Plank' }).type).toBe('time'); // guessed from the name
  });
});

describe('Type tags in lists', () => {
  it('tags every type but weight × reps', () => {
    expect(typeTag('weight')).toBeUndefined();
    expect(typeTag('reps')).toBe('Bodyweight');
    expect(typeTag('assisted')).toBe('Assisted ±');
    expect(typeTag('time')).toBe('Timed');
  });
});
