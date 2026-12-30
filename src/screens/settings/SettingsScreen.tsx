import ChipGroup from '../../components/ui/ChipGroup.tsx';
import CardTitle from '../../components/ui/CardTitle.tsx';
import FoldCard from '../../components/ui/FoldCard.tsx';
import SwipePages from '../../components/ui/SwipePages.tsx';
import TitleTabs from '../../components/ui/TitleTabs.tsx';
import { useRemembered } from '../../hooks/useRemembered.ts';
import { lazy, Suspense } from 'react';
import BackupSettings from './BackupSettings.tsx';

const BackupPage = lazy(() => import('./BackupOnline.tsx').then((m) => ({ default: ({ page }: { page: string }) => (page === 'move' ? <m.MoveScreen /> : <m.RestoreScreen />) })));
import { APP_VERSION } from '../../version.ts';
import FriendsSection from './FriendsSection.tsx';
import TogetherScreen from '../home/TogetherScreen.tsx';
import { openTab } from '../../hooks/useRoute.ts';
import { useData } from '../../data/DataProvider.tsx';
import { PROGRESSION_MODES, REP_RANGES } from '../../model/progression.ts';
import { WEIGHT_STEPS, REST_OPTIONS } from '../../model/settings.ts';
import { formatClock } from '../../model/format.ts';
import { STRETCHING } from '../../model/warmup.ts';
import { WARMUP_HINT, STRETCH_HINT } from '../../components/workout/MovesCard.tsx';
import { ask } from '../../components/ui/Dialog.tsx';
import type { ReactNode } from 'react';
import type { SettingKey, Settings } from '../../model/types.ts';

// The Settings tab. Addresses (after #/settings):
//   (nothing)        SETTINGS | FRIENDS: the settings in folding groups (About
//                    you, Workouts, Suggestions), backups and the walkthrough;
//                    or your name, linked friends and one-phone training
//   together/…       linking a friend, the one-phone codes (TogetherScreen)
//   restore          restoring with a recovery code (BackupOnline)
//   move             moving to a new phone (BackupOnline)
export default function SettingsScreen({ path = [] }: { path?: string[] }) {
  if (path[0] === 'together') return <TogetherScreen path={path.slice(1)} from="settings" />;
  if (path[0] === 'restore' || path[0] === 'move')
    return (
      <Suspense fallback={null}>
        <BackupPage page={path[0]} />
      </Suspense>
    );
  return <Settings />;
}

const PAGES = [
  { id: 'settings', label: 'Settings' },
  { id: 'friends', label: 'Friends' },
];

// SETTINGS | FRIENDS on top (the title is the switch; swipe sideways too).
function Settings() {
  const [view, setView] = useRemembered('settings.view', 'settings');
  return (
    <div>
      <TitleTabs label="Settings or friends" value={view} onChange={setView} tabs={PAGES.map((p) => ({ value: p.id, label: p.label }))} />
      <SwipePages pages={PAGES} shown={view} onSwipe={setView}>
        {(p) => (p.id === 'friends' ? <FriendsSection /> : <AllSettings />)}
      </SwipePages>
    </div>
  );
}

function AllSettings() {
  const { settings } = useData();
  const mode = PROGRESSION_MODES.find((m) => m.id === settings.progression);
  const range = REP_RANGES.find((r) => r.id === settings.repRange);

  return (
    <>
      <FoldCard id="settingsYou" title="About you" defaultOpen>
        <SettingRow
          name="body"
          title="Body"
          options={[{ value: 'male', label: 'Man' }, { value: 'female', label: 'Woman' }]}
          hint={
            <>
              Changes the body drawing, which ready-made plans are recommended for you, and the automatic rest time.
              Everything else works the same: research finds women and men gain muscle and strength at similar rates.
            </>
          }
        />
        <SettingRow
          name="trackBodyWeight"
          title="Body weight"
          options={onOff('Track in Progress', 'Off')}
          hint="A card in Progress where you note your weight now and then and see it as a line."
        />
      </FoldCard>

      <FoldCard id="settingsWorkouts" title="Workouts" defaultOpen>
        <SettingRow
          name="weeklyGoal"
          title="Weekly goal"
          label="Training days a week"
          options={[{ value: null, label: 'From my plan' }, ...[2, 3, 4, 5, 6].map((n) => ({ value: n, label: `${n} days` }))]}
          hint={
            <>
              How many days a week you aim to train. Streaks count weeks that reach it, so rest days never break them.
              "From my plan" uses the number of days in your active plan (or 2 without a plan).
            </>
          }
        />
        <SettingRow name="warmUp" title="Warm-up" options={onOff('Checklist at the start', 'Off')} hint={WARMUP_HINT} />
        <SettingRow name="stretching" title="Stretching at the end" label="Stretching" options={STRETCHING} hint={STRETCH_HINT} />
        <SettingRow
          name="keepAwake"
          title="Screen during a workout"
          options={onOff('Keep it on', 'Normal')}
          hint={
            <>
              Keeps the phone from locking while a workout is open, so the timers and your sets stay in view. The phone
              goes back to normal when you finish.
            </>
          }
        />
      </FoldCard>

      <FoldCard
        id="settingsSuggestions"
        title="Suggestions"
        hint="How the app plans your next sets and rests: the line above each exercise, the grey values, the rest timer, and the Coach in Progress."
        defaultOpen
      >
        <SettingRow
          name="trackRpe"
          title="RPE (how hard a set felt)"
          label="RPE column"
          options={onOff('Show RPE column', 'Hide')}
          hint={
            <>
              How hard a set was, by the reps you had left: 10 = not one more, 9 = one left, 8 = two left, 7 = three left.
              Optional. When filled in, the suggestions go up faster after easy sets and wait when you were at your limit.
            </>
          }
        />
        <SettingRow
          name="progression"
          title="Progression style"
          options={PROGRESSION_MODES.map((m) => ({ value: m.id, label: m.label }))}
          hint={
            <>
              {mode?.help}{' '}In both: your sets are planned from the weight you did most sets with, and how many reps you had left. When most sets
              were at RPE 9.5+, or your reps dropped, it suggests the same again; a clearly weaker day is taken as an off day; two weak
              sessions in a row, or 4 without progress, mean a step lighter. The suggestion is filled in grey: tick ✓ to take it, type what
              you really did, or tap the line above the sets for "Same as last time instead".
            </>
          }
        />
        <SettingRow
          name="repRange"
          title="Rep range"
          label="Reps to aim for"
          options={REP_RANGES.map((r) => ({ value: r.id, label: r.label }))}
          hint={
            <>
              {range && `${range.big[0]}–${range.big[1]} reps on big lifts (squats, presses, rows, pull-ups…), ${range.other[0]}–${range.other[1]} on the rest. `}
              Muscles grow about as well anywhere from about 5 to 30 reps when sets are hard; heavier sets (8 reps or fewer) build the most
              strength, lighter ones are easier on the joints. Standard is in between.
            </>
          }
        />
        <SettingRow
          name="weightStep"
          title="Suggested weight increase"
          label="Weight increase"
          options={WEIGHT_STEPS.map((step) => ({ value: step, label: step === 'auto' ? 'Auto' : `+${step} kg` }))}
          hint={
            <>
              How much heavier the app suggests when you're ready to go up. Auto suits the weight: +1 kg under 10 kg,
              +2 kg under 25 kg, +2.5 kg under 80 kg, then +5 kg. An exercise can have its own jump: Plans → Exercises, open it, Edit.
            </>
          }
        />
        <SettingRow
          name="restSeconds"
          title="Rest between sets"
          options={REST_OPTIONS.map((sec) => ({ value: sec, label: sec == null ? 'Auto (1:30–2:00)' : formatClock(sec * 1000) }))}
          hint={
            <>
              After you tick a set, a small timer shows the rest left. Auto is 2:00 after big lifts (squats, deadlifts,
              presses, rows, pull-ups) and 1:30 after everything else: resting at least a minute helps muscles grow, and
              big lifts give more reps in the next set after a longer rest. Waiting longer never hurts.
            </>
          }
        />
        <SettingRow
          name="coach"
          title="Coach"
          options={onOff('Show in Progress', 'Hide')}
          hint={
            <>
              Tips in Progress → Coach, from your plan and your last 8 weeks: an exercise that stopped improving, too few or too many
              sets a week for a muscle, a test set now and then (as many reps as you can, once), and whether your RPE matches
              what the tests show. Nothing changes until you tap a tip's button. Hidden, everything it planned stops too.
            </>
          }
        />
      </FoldCard>

      <BackupSettings />

      <ShowTourAgain />

      {DEVELOPER && <TestingTools />}

      <p className="muted small center">
        Workout v{APP_VERSION} · your workouts stay on this phone
        <br />
        The app counts visits anonymously (no cookies, no workout data).
      </p>
    </>
  );
}

// The walkthrough (Home → Progress → Plans → Exercises, and the first
// workout's) once more, from Home. See Tour.jsx.
function ShowTourAgain() {
  const { settings, actions } = useData();
  if (!settings.toursSeen.length) return null;
  return (
    <button
      className="btn btn-secondary btn-wide walkthrough-again"
      onClick={() => {
        actions.setSetting('toursSeen', []);
        openTab('home');
      }}
    >
      Show the walkthrough again
    </button>
  );
}

// One setting in a group card: title, "?" hint and the choices, between lines.
// name: the key in settings.
function SettingRow<K extends SettingKey>({
  name,
  title,
  label = title,
  hint,
  options,
}: {
  name: K;
  title: string;
  label?: string;
  hint: ReactNode;
  options: { value: Settings[K]; label: string }[];
}) {
  const { settings, actions } = useData();
  return (
    <div className="setting-row">
      <CardTitle title={title} hint={hint} />
      <ChipGroup label={label} options={options} value={settings[name]} onChange={(v) => actions.setSetting(name, v)} />
    </div>
  );
}

const onOff = (on: string, off: string) => [{ value: true, label: on }, { value: false, label: off }];

// Tools for trying the app out. Both replace everything on this phone, so
// they're tucked away, ask first, and only show up for the developer: on
// `npm run dev` or `npm run preview` (localhost), never on the real site.
const DEVELOPER = import.meta.env.DEV || location.hostname === 'localhost';
function TestingTools() {
  const { actions } = useData();

  async function sample() {
    if (!(await ask('Replace everything on this phone with sample data (8 weeks of made-up workouts)? Your own workouts and plans will be deleted. Save a backup first if you want to keep them.', { ok: 'Replace', danger: true }))) return;
    await actions.loadSampleData();
    openTab('home');
  }

  async function reset() {
    if (!(await ask('Delete ALL workouts, plans and settings on this phone and start like a new install? This cannot be undone.', { ok: 'Delete all', danger: true }))) return;
    await actions.resetApp();
    openTab('home');
  }

  return (
    <details className="card testing">
      <summary>For testing</summary>
      <p className="muted small">Both replace everything on this phone. Save a backup first if you want to keep your data.</p>
      <div className="actions">
        <button className="btn btn-secondary btn-wide" onClick={sample}>Fill with sample data</button>
        <button className="btn btn-danger-ghost btn-wide" onClick={reset}>Reset the app</button>
      </div>
    </details>
  );
}
