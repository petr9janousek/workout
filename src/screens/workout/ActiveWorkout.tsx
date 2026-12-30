import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useState } from 'react';
import WorkoutEditor from '../../components/workout/WorkoutEditor.tsx';
import FriendWorkout from '../../components/workout/FriendWorkout.tsx';
import SameAsYou from '../../components/workout/SameAsYou.tsx';
import Totals from '../../components/workout/Totals.tsx';
import MovesCard from '../../components/workout/MovesCard.tsx';
import MuscleCard from '../../components/charts/MuscleCard.tsx';
import Tour from '../../components/ui/Tour.tsx';
import FriendPage from '../../components/workout/FriendPage.tsx';
import TogetherRow from '../../components/workout/TogetherRow.tsx';
import Stopwatch, { NEW_WATCH } from '../../components/workout/Stopwatch.tsx';
import Icon from '../../components/ui/Icon.tsx';
import { PeopleBar, PeoplePages } from '../../components/ui/People.tsx';
import { useData, DataOverride } from '../../data/DataProvider.tsx';
import { useNow } from '../../hooks/useNow.ts';
import { useWakeLock } from '../../hooks/useWakeLock.ts';
import { firstTimeThisSession, useSessionState } from '../../hooks/useSessionState.ts';
import { useShownPerson } from './shownPerson.ts';
import { stopSharing } from '../../hooks/useFriend.ts';
import { useTogetherLive } from '../../components/workout/TogetherLive.tsx';
import { go, back } from '../../hooks/useRoute.ts';
import { workoutTotals } from '../../model/workouts.ts';
import { workoutMuscleSets } from '../../model/muscles.ts';
import { indexById, exercisesByName } from '../../model/exercises.ts';
import { closeWorkout, partnerLibrary, changeFor, partnerColor } from '../../model/partner.ts';
import { swapInPlan } from '../../model/plans.ts';
import { friendColor, friendScope, trainingNow } from '../../model/together.ts';
import { formatDate, formatClock, keepLastWord } from '../../model/format.ts';
import { countEvent } from '../../analytics.ts';
import { ask } from '../../components/ui/Dialog.tsx';
import type { Person } from '../../components/ui/People.tsx';
import type { TourStep } from '../../components/ui/Tour.tsx';
import type { Data } from '../../data/DataProvider.tsx';
import type { Entry, Friend, Partner, Workout } from '../../model/types.ts';

const NO_PARTNERS: Partner[] = []; // the same empty list every time, for useMemo

// Someone else's data for their page (DataOverride): a partner's, or a friend's.
type Scope = Pick<Data, 'exercises' | 'exercisesById' | 'workouts' | 'settings'>;
// One person's page: you, a training partner on this phone, or a linked friend.
interface PersonPage extends Person {
  workout?: Workout; // (a friend's, once they've started)
  onChange?: (workout: Workout) => void;
  scope?: Scope | null;
  partner?: Partner;
  friend?: boolean;
  status?: string | null; // a friend: 'invited' or 'finished'
}

// The first workout's walkthrough (Tour.tsx).
const WORKOUT_TOUR: TourStep[] = [
  { target: '.moves-card.warmup', text: 'A short warm-up for today’s muscles. Tap a name for how to do it, ✓ when done, or skip it. Settings can turn it off, or add stretching at the end.' },
  { target: '.coach', text: 'This line says what to do today. The first time, it helps you pick a weight; after that it builds on last time. Tap it for why.' },
  { target: '.set-grid', text: 'Type what you lift and tick ✓ when the set is done; the rest timer then counts down at the bottom. Next time, the plan shows here in grey: tick ✓ to take it as it is.' },
  { target: '.finish-workout', text: 'Done? Finish saves the workout. Sets you didn’t tick are left out.' },
];

// The workout in progress: totals and timers pinned on top, muscle map,
// the warm-up, the exercises, stretches, notes, and Finish / Discard.
// With training partners (partner.ts) each person gets the same page side by
// side: swipe between them, or tap a name on top. Each page has a stripe in
// that person's colour down its side, and the names on top show everyone's
// sets and weight.
// Together with a linked friend on their own phone (together.ts): their name
// on top too (spinning until they join), and their page drawn like yours, in
// their colour, from what their phone sends: to look at, not to change.
// Emoji both ways; your workout goes to their phone as you log it.
export default function ActiveWorkout({ workout, picking, swapping }: { workout: Workout; picking: string | null; swapping: string | null }) {
  const { exercises, exercisesById, plans, settings, actions } = useData();
  useWakeLock(settings.keepAwake);
  const [watch, setWatch] = useSessionState(`workout.${workout.id}.stopwatch`, NEW_WATCH); // runs on while closed
  const [watchOpen, setWatchOpen] = useState(false);
  const partners = workout.partners ?? NO_PARTNERS;
  const [person, choose] = useShownPerson(workout.id);

  // A workout opens at the top the first time (it may start from further down
  // Home, e.g. Train together), but coming back to it from an exercise's page
  // keeps your place.
  useLayoutEffect(() => {
    if (!firstTimeThisSession(`workout.${workout.id}.opened`)) return;
    window.scrollTo(0, 0);
    setTimeout(() => window.scrollTo(0, 0), 60); // after the browser puts back Home's scroll position
  }, [workout.id]);

  // The linked friend this workout is shared with, if any (sending and
  // reading happen for the whole app, TogetherLive).
  const { friend, read, here, offline, send, cheer } = useTogetherLive();
  const yourName = settings.name || 'Friend';
  const friendTraining = trainingNow(read);
  const theirScope = useMemo(() => friendTraining && friendScope(friendTraining), [friendTraining]);
  const joined = Boolean(workout.together?.joined); // they were here: no training now means they finished
  const markJoined = useEffectEvent(() => actions.saveWorkout({ ...workout, together: { ...workout.together!, joined: true } }));
  const theyTrain = Boolean(friendTraining);
  useEffect(() => {
    if (theyTrain && !joined) markJoined();
  }, [theyTrain, joined]);

  // Train together on top of your page: share this workout with a friend now.
  function withFriend(f: Friend) {
    actions.saveWorkout({ ...workout, together: { friendId: f.id } });
    actions.setSetting('togetherWith', f.id);
  }
  function trainAlone() {
    stopSharing(friend, yourName);
    const { together, ...alone } = workout;
    actions.saveWorkout(alone);
    choose('me');
  }

  // A partner's page uses her data (DataOverride): her exercises first, then
  // yours, her history and her settings.
  const scopes = useMemo(
    () =>
      partners.map((p) => {
        const library = partnerLibrary(p, exercises);
        return { workouts: p.history, settings: p.settings, exercises: library, exercisesById: indexById(library) };
      }),
    [partners, exercises],
  );

  async function finish() {
    const { mine, waiting, skipped } = closeWorkout(workout, exercisesById);
    if (!mine && !waiting.length) {
      if (await ask('No sets are ticked as done, so there is nothing to save. Discard this workout?', { ok: 'Discard', danger: true })) actions.deleteWorkout(workout.id);
      return;
    }
    if (skipped && !(await ask(`${skipped} set(s) not ticked as done will be left out. Finish workout?`, { ok: 'Finish' }))) return;
    if (waiting.length) actions.setSetting('outbox', [...settings.outbox, ...waiting]);
    countEvent('workout-finished', 'Workout finished');
    if (friend) stopSharing(friend, yourName);
    if (mine) {
      actions.saveWorkout(mine);
      go('home', 'done', mine.id); // the summary; back from it is Home
    } else {
      // Only partners trained: nothing of yours to save, straight to the hand-over.
      actions.deleteWorkout(workout.id);
      go('home', 'send', waiting[0].id);
    }
  }

  // Today's plan day: a swapped exercise can be kept in the plan for next time.
  const planDay = plans.find((x) => x.id === workout.planId)?.days.find((d) => d.id === workout.dayId);
  const keepSwap = planDay && {
    inPlan: (id: string) => planDay.items.some((item) => item.exerciseId === id),
    keep(entry: Entry) {
      const plan = plans.find((x) => x.id === workout.planId)!;
      actions.savePlan(swapInPlan(plan, planDay.id, entry.swappedFrom!, entry.exerciseId));
      const kept = { ...entry, swappedFrom: undefined, swapKept: true };
      actions.saveWorkout({ ...workout, entries: workout.entries.map((e) => (e.id === entry.id ? kept : e)) });
    },
  };

  async function discard() {
    if (!(await ask('Discard this workout? Nothing from it will be saved.', { ok: 'Discard', danger: true }))) return;
    if (friend) stopSharing(friend, yourName);
    actions.deleteWorkout(workout.id);
  }

  // Saves one person's changed workout (taking turns: changeFor in partner.ts).
  const libraryOf = (personId: string) => (personId === 'me' ? exercisesById : scopes[partners.findIndex((x) => x.id === personId)]?.exercisesById);
  const change = (personId: string, changed: Workout) => actions.saveWorkout(changeFor(workout, personId, changed, (pid, id) => libraryOf(pid)?.get(id)?.name));

  // Everyone with a page: you, training partners on this phone, a friend.
  const people = ([
    { id: 'me', name: settings.name || 'You', color: 'var(--accent)', workout, onChange: (w: Workout) => change('me', w) },
    ...partners.map((p, i) => ({
      id: p.id,
      name: p.name,
      color: partnerColor(i),
      workout: p.workout,
      onChange: (w: Workout) => change(p.id, w),
      scope: scopes[i],
      partner: p,
    })),
    ...(friend
      ? [{
          id: 'friend',
          name: friend.name,
          color: friendColor(friend, settings.linkedFriends),
          workout: friendTraining?.workout,
          scope: theirScope,
          friend: true,
          status: friendTraining ? null : joined ? 'finished' : 'invited',
        }]
      : []),
  ] as PersonPage[]).map((p) => {
    // The name on top says their sets so far (a friend: invited / finished).
    const t = p.workout && workoutTotals(p.workout);
    return { ...p, detail: p.status || `${t!.sets}/${t!.planned} sets`, waiting: p.status === 'invited' };
  });

  // A new turn: show that person's page, with the exercise at the same
  // height on screen as it was on the page before.
  const turn = workout.turn;
  const showTurn = useEffectEvent(() => {
    if (!turn) return;
    const index = (id: string) => people.findIndex((p) => p.id === id);
    if (index(turn.person) < 0) return;
    const card = (id: string) => document.querySelectorAll('.person-page')[index(id)]?.querySelector(`[data-exercise="${CSS.escape(turn.exercise)}"]`);
    const top = card(person)?.getBoundingClientRect().top;
    choose(turn.person);
    setTimeout(() => {
      const to = card(turn.person);
      if (to && top != null) window.scrollBy({ top: to.getBoundingClientRect().top - top, behavior: 'smooth' });
    }, 80);
  });
  const turnAt = turn?.at;
  useEffect(() => {
    if (turnAt && firstTimeThisSession(`turn.${turnAt}`)) showTurn(); // not again when the workout reopens
  }, [turnAt]);

  async function removePartner(partner: Partner) {
    if (!(await ask(`Remove ${partner.name} from this workout? Their sets from today will be lost.`, { ok: 'Remove', danger: true }))) return;
    actions.saveWorkout({ ...workout, partners: partners.filter((x) => x.id !== partner.id) });
    choose('me');
  }

  // A partner's exercise as one of yours (same name), for its how-to page.
  const yours = exercisesByName(exercises);
  const yourExerciseFor = (p: PersonPage, id: string) => yours.find(p.scope!.exercisesById.get(id)?.name);

  // One person's page: the same as a workout on your own.
  // Your warm-up and stretches: on your page, and the same checklist on the
  // page of a partner taking turns with you (so the pages line up).
  const moves = (p: PersonPage, part: 'warmup' | 'stretch') =>
    (!p.partner || p.partner.turns) && <MovesCard part={part} workout={workout} onChange={(w) => change('me', w)} settings={settings} exercisesById={exercisesById} />;
  const page = (p: PersonPage) =>
    p.friend ? (
      <FriendPage friend={friend!} you={yourName} training={friendTraining} joined={joined} here={here} offline={offline} onSend={send} onAlone={trainAlone}>
        {p.workout && <FriendWorkout workout={p.workout} scope={p.scope!} cheered={new Set(workout.together?.cheered || [])} onCheer={cheer} />}
      </FriendPage>
    ) : (
    <>
      {p.id === 'me' && !friend && <TogetherRow workoutId={workout.id} onWithFriend={withFriend} />}
      <MuscleCard id="workout" title="Muscles worked" sets={workoutMuscleSets(p.workout!, p.scope?.exercisesById || exercisesById)} scale="workout" />
      {moves(p, 'warmup')}
      {p.partner && <SameAsYou partner={{ ...p, workout: p.workout!, onChange: p.onChange! }} you={{ name: people[0].name, workout }} yours={exercisesById} />}
      <WorkoutEditor
        workout={p.workout!}
        onChange={p.onChange!}
        picking={picking === p.id}
        onOpenPicker={() => go('home', 'add', p.id)}
        onClosePicker={() => back('home')}
        swapping={swapping}
        onOpenSwap={(entryId) => go('home', 'swap', entryId)}
        onCloseSwap={() => back('home')}
        onOpenExercise={(id) => go('home', 'exercise', p.partner ? yourExerciseFor(p, id)!.id : id)}
        canOpen={(id) => !p.partner || Boolean(yourExerciseFor(p, id))}
        keepSwap={p.partner ? null : keepSwap}
      >
        {moves(p, 'stretch')}
      </WorkoutEditor>
      {p.partner && (
        <button className="btn-text small-link center-link remove-partner" onClick={() => removePartner(p.partner!)}>
          Remove {p.name} from this workout
        </button>
      )}
    </>
  );

  return (
    <div>
      <header className="workout-header">
        <h1>{keepLastWord(workout.name || 'Workout')}</h1>
        <p className="muted">{formatDate(workout.startedAt)}</p>
      </header>

      {/* Stays at the top while you scroll */}
      <div className="sticky-bar">
        {partners.length || friend ? (
          <PeopleBar people={people} shown={person} onChoose={choose} />
        ) : (
          <Totals workout={workout} live />
        )}
        <div className="timers">
          <button className="clock-button" onClick={() => setWatchOpen(true)} aria-label="Workout time. Tap for a big stopwatch">
            <Icon name="timer" size={16} />
            <WorkoutClock startedAt={workout.startedAt} />
          </button>
        </div>
      </div>

      {people.length > 1 ? (
        <PeoplePages people={people} shown={person} onSwipe={choose} label={(p) => `${p.name}'s exercises`}>
          {(p) => (p.scope ? <DataOverride changes={p.scope}>{page(p as PersonPage)}</DataOverride> : page(p as PersonPage))}
        </PeoplePages>
      ) : (
        page(people[0])
      )}

      <div className="actions">
        <button className="btn btn-primary btn-wide finish-workout" onClick={finish}>Finish workout</button>
        <button className="btn btn-danger-ghost btn-wide" onClick={discard}>Discard</button>
      </div>

      {watchOpen && <Stopwatch watch={watch} onChange={setWatch} startedAt={workout.startedAt} onClose={() => setWatchOpen(false)} />}
      {workout.entries.length > 0 && <Tour id="workout" steps={WORKOUT_TOUR} />}

      {/* room so the rest timer (in App.tsx) never covers Finish */}
      <div className="rest-space" aria-hidden="true" />
    </div>
  );
}

// The workout's running time. Its own component, so only this ticks every
// second, not the whole workout.
function WorkoutClock({ startedAt }: { startedAt: string }) {
  const now = useNow();
  return <span className="timer">{formatClock(now - Date.parse(startedAt))}</span>;
}
