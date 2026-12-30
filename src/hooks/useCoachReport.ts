import { useMemo } from 'react';
import { useData } from '../data/DataProvider.tsx';
import { coachReport } from '../model/coach.ts';

// The coach's report (coach.js) for your data, or null with the coach hidden
// (Settings → Suggestions → Coach). Used by Progress → Coach and Home.
export function useCoachReport() {
  const { workouts, plans, exercises, exercisesById, settings } = useData();
  const on = settings.coach !== false;
  return useMemo(() => (on ? coachReport({ workouts, plans, exercises, exercisesById, settings }) : null), [on, workouts, plans, exercises, exercisesById, settings]);
}
