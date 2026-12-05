import { useMemo } from 'react';
import Segmented from '../../components/ui/Segmented.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { useRemembered } from '../../hooks/useRemembered.js';
import { coachReport } from '../../model/coach.js';
import PlanList from './PlanList.jsx';
import CoachView from './CoachView.jsx';
import ExerciseLibrary from '../exercises/ExerciseLibrary.jsx';

// The Plans tab's first page: your plans, the coach's tips (with how many on
// the switch), or every exercise (to look one up or learn how to do it). The
// switch on top remembers which; the walkthrough shows the plans first (its
// last step there taps Exercises). Settings → Coach can hide the coach.
// #/plans
export default function PlansHome() {
  const { workouts, plans, exercises, exercisesById, settings } = useData();
  const [remembered, setView] = useRemembered('plans.view', 'plans');
  const coachOn = settings.coach !== false;
  const report = useMemo(
    () => (coachOn ? coachReport({ workouts, plans, exercises, exercisesById, settings }) : null),
    [coachOn, workouts, plans, exercises, exercisesById, settings],
  );
  let view = settings.toursSeen.includes('plans') ? remembered : 'plans';
  if (view === 'coach' && !coachOn) view = 'plans';

  const tipCount = report?.tips.length || 0;
  const coach = {
    value: 'coach',
    label: tipCount ? <>Coach <span className="count-pill">{tipCount}</span></> : 'Coach',
    icon: 'coach',
  };
  return (
    <div>
      <h1>Plans</h1>
      <Segmented
        className="plans-switch"
        label="Plans, coach or exercises"
        value={view}
        onChange={setView}
        options={[
          { value: 'plans', label: 'Plans', icon: 'plans' },
          ...(coachOn ? [coach] : []),
          { value: 'exercises', label: 'Exercises', icon: 'exercises' },
        ]}
      />
      {view === 'exercises' ? <ExerciseLibrary /> : view === 'coach' ? <CoachView report={report} /> : <PlanList />}
    </div>
  );
}
