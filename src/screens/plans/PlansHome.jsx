import Segmented from '../../components/ui/Segmented.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { useRemembered } from '../../hooks/useRemembered.js';
import PlanList from './PlanList.jsx';
import ExerciseLibrary from '../exercises/ExerciseLibrary.jsx';

// The Plans tab's first page: your plans, or every exercise (to look one up
// or learn how to do it). The switch on top remembers which; the walkthrough
// shows the plans first (its last step there taps Exercises).
// #/plans
export default function PlansHome() {
  const { settings } = useData();
  const [remembered, setView] = useRemembered('plans.view', 'plans');
  const view = settings.toursSeen.includes('plans') ? remembered : 'plans';
  return (
    <div>
      <h1>Plans</h1>
      <Segmented
        className="plans-switch"
        label="Plans or exercises"
        value={view}
        onChange={setView}
        options={[
          { value: 'plans', label: 'Plans', icon: 'plans' },
          { value: 'exercises', label: 'Exercises', icon: 'exercises' },
        ]}
      />
      {view === 'exercises' ? <ExerciseLibrary /> : <PlanList />}
    </div>
  );
}
