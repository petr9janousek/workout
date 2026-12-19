import SwipePages from '../../components/ui/SwipePages.jsx';
import TitleTabs from '../../components/ui/TitleTabs.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { useRemembered } from '../../hooks/useRemembered.js';
import PlanList from './PlanList.jsx';
import ExerciseLibrary from '../exercises/ExerciseLibrary.jsx';

const PAGES = [
  { id: 'plans', label: 'Plans' },
  { id: 'exercises', label: 'Exercises' },
];

// The Plans tab's first page: what you'll do. PLANS | EXERCISES on top (the
// title is the switch; swipe sideways too): your plans, or every exercise (to
// look one up or learn how to do it). It remembers which; the walkthrough
// shows the plans first (its last step there taps Exercises).
// #/plans
export default function PlansHome() {
  const { settings } = useData();
  const [remembered, setView] = useRemembered('plans.view', 'plans');
  const view = settings.toursSeen.includes('plans') && remembered === 'exercises' ? 'exercises' : 'plans';
  return (
    <div>
      <TitleTabs className="plans-switch" label="Plans or exercises" value={view} onChange={setView} tabs={PAGES.map((p) => ({ value: p.id, label: p.label }))} />
      <SwipePages pages={PAGES} shown={view} onSwipe={setView}>
        {(p) => (p.id === 'exercises' ? <ExerciseLibrary /> : <PlanList />)}
      </SwipePages>
    </div>
  );
}
