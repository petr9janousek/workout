// The app's frame: the current screen and the tab bar, plus a banner if
// saving ever fails. Data lives in DataProvider; which screen is shown is
// decided by the address (see hooks/useRoute.ts).

import { lazy, Suspense, useEffect } from 'react';
import { DataProvider, useData } from './data/DataProvider.tsx';
import { useForgottenWorkout } from './hooks/useForgottenWorkout.ts';
import { useAutoBackup } from './hooks/useAutoBackup.ts';
import { useRoute, TABS, TAB_LABELS } from './hooks/useRoute.ts';
import { useNow } from './hooks/useNow.ts';
import Icon from './components/ui/Icon.tsx';
import RestTimer from './components/workout/RestTimer.tsx';
import { DialogHost } from './components/ui/Dialog.tsx';
import TogetherLive from './components/workout/TogetherLive.tsx';
import HomeScreen from './screens/home/HomeScreen.tsx';
import ProgressScreen from './screens/progress/ProgressScreen.tsx';
import PlansScreen from './screens/plans/PlansScreen.tsx';
import { formatClock } from './model/format.ts';

// Opened rarely, so its code is loaded only then (the app starts faster).
const SettingsScreen = lazy(() => import('./screens/settings/SettingsScreen.tsx'));

const SCREENS = { home: HomeScreen, progress: ProgressScreen, plans: PlansScreen, settings: SettingsScreen };

export default function App() {
  return (
    <DataProvider>
      <TogetherLive>
        <Shell />
      </TogetherLive>
    </DataProvider>
  );
}

function Shell() {
  const { tab, path, openTab } = useRoute();
  const { activeWorkout, saveError, actions } = useData();
  const Screen = SCREENS[tab];
  useForgottenWorkout();
  useAutoBackup();

  // New page → start at the top. (Opening/closing the exercise picker
  // isn't a new page, so the workout keeps its scroll position.)
  const page = [tab, ...path.filter((p) => p !== 'add')].join('/');
  // Braces matter: an effect may only return a cleanup function. Newer browsers
  // make scrollTo() return a Promise, and React would try to call it.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  return (
    <div className="app">
      {saveError && (
        <div className="error-banner" role="alert">
          <span>Couldn't save your last change: {saveError}</span>
          <button className="btn-text" onClick={actions.dismissSaveError}>OK</button>
        </div>
      )}

      <main className="screen">
        <Suspense fallback={null}>
          <Screen path={path} />
        </Suspense>
      </main>

      {/* While a workout runs, the rest timer floats above the tabs on every screen. */}
      {activeWorkout && <RestTimer workout={activeWorkout} />}

      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t} className={tab === t ? 'tab active' : 'tab'} onClick={() => openTab(t)} aria-current={tab === t ? 'page' : undefined}>
            {t === 'home' && activeWorkout ? (
              <WorkoutTab startedAt={activeWorkout.startedAt} />
            ) : (
              <>
                <Icon name={t} />
                <span>{TAB_LABELS[t]}</span>
              </>
            )}
          </button>
        ))}
      </nav>

      {/* The app's own yes/no questions (Dialog.tsx), above everything */}
      <DialogHost />
    </div>
  );
}

// While a workout runs, Home is the workout: the tab shows its clock.
function WorkoutTab({ startedAt }: { startedAt: string }) {
  const now = useNow();
  return (
    <>
      <Icon name="timer" />
      <span className="tab-clock" aria-label="Workout in progress">{formatClock(now - Date.parse(startedAt))}</span>
    </>
  );
}
