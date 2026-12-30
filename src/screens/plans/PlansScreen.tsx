import PlansHome from './PlansHome.tsx';
import PlanLibrary from './PlanLibrary.tsx';
import NewPlan from './NewPlan.tsx';
import PlanOverview from './PlanOverview.tsx';
import DayEditor from './DayEditor.tsx';
import ExercisePage from '../exercises/ExercisePage.tsx';
import MovePage from '../exercises/MovePage.tsx';

// The Plans tab. Addresses (after #/plans):
//   (nothing)                 your plans, or every exercise (PlansHome)
//   library[/<days>]          ready-made plans, optionally only for that many days a week
//   new                       a plan of your own: name it and its days
//   exercise/<id>[/…]         an exercise: how to do it, your progress (see ExercisePage)
//   move/<id>                 a warm-up move or stretch (warmup.ts)
//   <plan id>                 one plan: its days and weekly muscle balance
//   <plan id>/ready           the same, right after making it, with Done
//   <plan id>/<day id>[/add]  planning one day (add = exercise picker open)
export default function PlansScreen({ path }: { path: string[] }) {
  const [first, second, third] = path;
  if (!first) return <PlansHome />;
  if (first === 'library') return <PlanLibrary days={Number(second) || null} />;
  if (first === 'new') return <NewPlan />;
  if (first === 'exercise') return <ExercisePage key={second} prefix={['plans', 'exercise']} path={path.slice(1)} start="how" backLabel="Exercises" />;
  if (first === 'move') return <MovePage id={second} backLabel="Exercises" fallback={['plans']} />;
  if (second === 'ready') return <PlanOverview planId={first} justMade />;
  if (second) return <DayEditor planId={first} dayId={second} picking={third === 'add'} />;
  return <PlanOverview planId={first} />;
}
