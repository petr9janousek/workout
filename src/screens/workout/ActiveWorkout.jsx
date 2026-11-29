import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import WorkoutEditor, { useNewEntry } from '../../components/workout/WorkoutEditor.jsx';
import Totals from '../../components/workout/Totals.jsx';
import MovesCard from '../../components/workout/MovesCard.jsx';
import MuscleCard from '../../components/charts/MuscleCard.jsx';
import Tour from '../../components/ui/Tour.jsx';
import FriendPage from '../../components/workout/FriendPage.jsx';
import TogetherRow from '../../components/workout/TogetherRow.jsx';
import { useData, DataOverride } from '../../data/DataProvider.jsx';
import { useNow } from '../../hooks/useNow.js';
import { useWakeLock } from '../../hooks/useWakeLock.js';
import { stopSharing, useFriend, useNamesInStep, useShareSlot } from '../../hooks/useFriend.js';
import { go, back } from '../../hooks/useRoute.js';
import { finishWorkout, workoutTotals } from '../../model/workouts.js';
import { workoutMuscleSets } from '../../model/muscles.js';
import { indexById } from '../../model/exercises.js';
import { handOver, partnerLibrary, newlyTicked, nextTurn } from '../../model/partner.js';
import { swapInPlan } from '../../model/plans.js';
import { friendColor, friendScope, slotData, trainingNow } from '../../model/together.js';
import { newId } from '../../model/ids.js';
import { formatDate, formatClock, formatTotal, keepLastWord } from '../../model/format.js';
import { countEvent } from '../../analytics.js';

// Whose page is on screen ('me', a partner's id, or 'friend'), remembered while you
// look at other screens: { workoutId, person }.
let shown = { workoutId: null, person: 'me' };
export const showPerson = (workoutId, person) => (shown = { workoutId, person });

// The first workout's walkthrough (Tour.jsx).
const WORKOUT_TOUR = [
  { target: '.moves-card.warmup', text: 'A short warm-up for today’s muscles. Tap a name for how to do it, ✓ when done, or skip it. Settings can turn it off, or add stretching at the end.' },
  { target: '.coach', text: 'This line says what to do today. The first time, it helps you pick a weight; after that it builds on last time. Tap it for why.' },
  { target: '.set-grid', text: 'Type what you lift and tick ✓ when the set is done; the rest timer then counts down at the bottom. Next time, the plan shows here in grey: tick ✓ to take it as it is.' },
  { target: '.finish-workout', text: 'Done? Finish saves the workout. Sets you didn’t tick are left out.' },
];

// Colours for training partners' pages (you are orange); see styles.css.
const PARTNER_COLORS = ['var(--person-2)', 'var(--person-3)', 'var(--person-4)'];
export const partnerColor = (i) => PARTNER_COLORS[i % PARTNER_COLORS.length];

// The turn (workout.turn) the pages last switched for, so reopening the
// workout doesn't switch again.
let switchedFor = null;

// The workout last opened, so a new one opens at the top (it may start from
// further down Home, e.g. Train together), but coming back to it from an
// exercise's page keeps your place.
let openedWorkout = null;

// The workout in progress: totals and timers pinned on top, muscle map,
// the warm-up, the exercises, stretches, notes, and Finish / Discard.
// With training partners (partner.js) each person gets the same page side by
// side: swipe between them, or tap a name on top. Each page has a stripe in
// that person's colour down its side, and the names on top show everyone's
// sets and weight.
// Together with a linked friend on their own phone (together.js): their name
// on top too (spinning until they join), and their page drawn like yours, in
// their colour, from what their phone sends: to look at, not to change.
// Emoji both ways; your workout goes to their phone as you log it.
export default function ActiveWorkout({ workout, picking, swapping }) {
  const { exercises, exercisesById, workouts, plans, settings, actions } = useData();
  useWakeLock(settings.keepAwake);
  const partners = workout.partners || [];
  const [person, setPerson] = useState(() => (shown.workoutId === workout.id ? shown.person : 'me'));
  const choose = (id) => {
    showPerson(workout.id, id);
    setPerson(id);
  };

  useLayoutEffect(() => {
    if (openedWorkout === workout.id) return;
    openedWorkout = workout.id;
    window.scrollTo(0, 0);
    setTimeout(() => window.scrollTo(0, 0), 60); // after the browser puts back Home's scroll position
  }, [workout.id]);

  // The linked friend this workout is shared with, if any.
  const friend = (workout.together && settings.linkedFriends.find((f) => f.id === workout.together.friendId)) || null;
  const yourName = settings.name || 'Friend';
  useShareSlot(friend, friend && slotData({ name: yourName, workout, exercisesById, workouts, settings, emoji: workout.together.emoji || null }));
  const { read, offline } = useFriend(friend, 4000);
  useNamesInStep(friend, read);
  const friendTraining = trainingNow(read);
  const theirScope = useMemo(() => friendTraining && friendScope(friendTraining), [friendTraining]);
  const joined = Boolean(workout.together?.joined); // they were here: no training now means they finished
  const toast = useEmojiToast(read);
  useEffect(() => {
    if (friendTraining && !joined) actions.saveWorkout({ ...workout, together: { ...workout.together, joined: true } });
  }, [Boolean(friendTraining)]); // eslint-disable-line react-hooks/exhaustive-deps

  function sendEmoji(e) {
    actions.saveWorkout({ ...workout, together: { ...workout.together, emoji: { e, id: newId() } } });
    toast.show(`Sent ${e}`);
  }
  // Train together on top of your page: share this workout with a friend now.
  function withFriend(f) {
    actions.saveWorkout({ ...workout, together: { friendId: f.id } });
    actions.setSetting('togetherWith', f.id);
  }
  function trainAlone() {
    stopSharing(friend, yourName);
    const { together, ...alone } = workout; // eslint-disable-line no-unused-vars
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

  function finish() {
    const result = finishWorkout(workout);
    const handOvers = partners.map((p) => handOver(p, exercisesById)).filter(Boolean);
    const skipped = result.skipped + partners.reduce((n, p) => n + finishWorkout(p.workout).skipped, 0);
    if (!result.workout && !handOvers.length) {
      if (confirm('No sets are ticked as done, so there is nothing to save. Discard this workout?')) actions.deleteWorkout(workout.id);
      return;
    }
    if (skipped && !confirm(`${skipped} set(s) not ticked as done will be left out. Finish workout?`)) return;
    const mine = result.workout && { ...result.workout };
    if (mine) delete mine.partners; // they go to the outbox instead
    if (handOvers.length) {
      const waiting = handOvers.map((data) => ({ id: data.workout.id, workoutId: mine?.id ?? null, data }));
      actions.setSetting('outbox', [...settings.outbox, ...waiting]);
    }
    countEvent('workout-finished', 'Workout finished');
    if (friend) stopSharing(friend, yourName);
    if (mine) {
      actions.saveWorkout(mine);
      go('home', 'done', mine.id); // the summary; back from it is Home
    } else {
      // Only partners trained: nothing of yours to save, straight to the hand-over.
      actions.deleteWorkout(workout.id);
      go('home', 'send', handOvers[0].workout.id);
    }
  }

  // Today's plan day: a swapped exercise can be kept in the plan for next time.
  const planDay = plans.find((x) => x.id === workout.planId)?.days.find((d) => d.id === workout.dayId);
  const keepSwap = planDay && {
    inPlan: (id) => planDay.items.some((item) => item.exerciseId === id),
    keep(entry) {
      const plan = plans.find((x) => x.id === workout.planId);
      actions.savePlan(swapInPlan(plan, planDay.id, entry.swappedFrom, entry.exerciseId));
      const kept = { ...entry, swappedFrom: undefined, swapKept: true };
      actions.saveWorkout({ ...workout, entries: workout.entries.map((e) => (e.id === entry.id ? kept : e)) });
    },
  };

  function discard() {
    if (!confirm('Discard this workout? Nothing from it will be saved.')) return;
    if (friend) stopSharing(friend, yourName);
    actions.deleteWorkout(workout.id);
  }

  // Saves one person's changed workout. Doing the same workout, you take
  // turns (nextTurn in partner.js): a newly ticked set makes it the next
  // person's turn on that exercise.
  const scopeOf = (id) => scopes[partners.findIndex((x) => x.id === id)];
  function change(personId, changed) {
    const mine = personId === 'me';
    const before = mine ? workout : partners.find((x) => x.id === personId).workout;
    let next = mine ? changed : { ...workout, partners: partners.map((x) => (x.id === personId ? { ...x, workout: changed } : x)) };
    const turnTakers = next.partners?.filter((x) => x.turns) || [];
    const exerciseId = turnTakers.length && (mine || turnTakers.some((x) => x.id === personId)) ? newlyTicked(before.entries, changed.entries) : null;
    if (exerciseId) {
      const group = [
        { id: 'me', entries: next.entries, nameOf: (id) => exercisesById.get(id)?.name },
        ...turnTakers.map((x) => ({ id: x.id, entries: x.workout.entries, nameOf: (id) => scopeOf(x.id)?.exercisesById.get(id)?.name })),
      ];
      const name = group.find((g) => g.id === personId).nameOf(exerciseId);
      next = { ...next, turn: name ? nextTurn(group, personId, name) : null };
    }
    actions.saveWorkout(next);
  }

  // A new turn: show that person's page, with the exercise at the same
  // height on screen as it was on the page before.
  const turn = workout.turn;
  useEffect(() => {
    if (!turn || turn.at === switchedFor) return;
    switchedFor = turn.at;
    const index = (id) => people.findIndex((p) => p.id === id);
    if (index(turn.person) < 0) return;
    const card = (id) => document.querySelectorAll('.person-page')[index(id)]?.querySelector(`[data-exercise="${CSS.escape(turn.exercise)}"]`);
    const top = card(person)?.getBoundingClientRect().top;
    choose(turn.person);
    setTimeout(() => {
      const to = card(turn.person);
      if (to && top != null) window.scrollBy({ top: to.getBoundingClientRect().top - top, behavior: 'smooth' });
    }, 80);
  }, [turn?.at]); // eslint-disable-line react-hooks/exhaustive-deps

  function removePartner(partner) {
    if (!confirm(`Remove ${partner.name} from this workout? Their sets from today will be lost.`)) return;
    actions.saveWorkout({ ...workout, partners: partners.filter((x) => x.id !== partner.id) });
    choose('me');
  }

  const people = [
    { id: 'me', name: settings.name || 'You', color: 'var(--accent)', workout, onChange: (w) => change('me', w) },
    ...partners.map((p, i) => ({
      id: p.id,
      name: p.name,
      color: partnerColor(i),
      workout: p.workout,
      onChange: (w) => change(p.id, w),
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
  ];

  // A partner's exercise as one of yours (same name), for its how-to page.
  const yourByName = new Map(exercises.map((e) => [e.name.toLowerCase(), e]));
  const yourExerciseFor = (p, id) => yourByName.get(p.scope.exercisesById.get(id)?.name.toLowerCase());

  // One person's page: the same as a workout on your own.
  // Your warm-up and stretches: on your page, and the same checklist on the
  // page of a partner taking turns with you (so the pages line up).
  const moves = (p, part) =>
    (!p.partner || p.partner.turns) && <MovesCard part={part} workout={workout} onChange={(w) => change('me', w)} settings={settings} exercisesById={exercisesById} />;
  const page = (p) =>
    p.friend ? (
      <FriendPage friend={friend} you={yourName} training={friendTraining} joined={joined} age={read?.age} offline={offline} onEmoji={sendEmoji} onAlone={trainAlone}>
        {p.workout && theirPage(p)}
      </FriendPage>
    ) : (
    <>
      {p.id === 'me' && !friend && <TogetherRow onWithFriend={withFriend} />}
      <MuscleCard id="workout" title="Muscles worked" sets={workoutMuscleSets(p.workout, p.scope?.exercisesById || exercisesById)} scale="workout" />
      {moves(p, 'warmup')}
      {p.partner && <SameAsYou partner={p} you={people[0]} yours={exercisesById} />}
      <WorkoutEditor
        workout={p.workout}
        onChange={p.onChange}
        picking={picking === p.id}
        onOpenPicker={() => go('home', 'add', p.id)}
        onClosePicker={() => back('home')}
        swapping={swapping}
        onOpenSwap={(entryId) => go('home', 'swap', entryId)}
        onCloseSwap={() => back('home')}
        onOpenExercise={(id) => go('home', 'exercise', p.partner ? yourExerciseFor(p, id).id : id)}
        canOpen={(id) => !p.partner || Boolean(yourExerciseFor(p, id))}
        keepSwap={p.partner ? null : keepSwap}
      >
        {moves(p, 'stretch')}
      </WorkoutEditor>
      {p.partner && (
        <button className="btn-text small-link center-link remove-partner" onClick={() => removePartner(p.partner)}>
          Remove {p.name} from this workout
        </button>
      )}
    </>
  );

  // A linked friend's page: the same parts as yours, with their data
  // (DataOverride, from what their phone sent), inside a disabled fieldset
  // so nothing can be changed; the buttons for changing are hidden (CSS).
  const nothing = () => {};
  const theirPage = (p) => (
    <>
      <MuscleCard id="workout" title="Muscles worked" sets={workoutMuscleSets(p.workout, p.scope.exercisesById)} scale="workout" />
      <fieldset className="read-only" disabled>
        <MovesCard part="warmup" workout={p.workout} onChange={nothing} settings={p.scope.settings} exercisesById={p.scope.exercisesById} />
        <WorkoutEditor
          workout={p.workout}
          onChange={nothing}
          picking={false}
          onOpenPicker={nothing}
          onClosePicker={nothing}
          swapping={null}
          onCloseSwap={nothing}
          onOpenExercise={null}
          canOpen={() => false}
          keepSwap={null}
        >
          <MovesCard part="stretch" workout={p.workout} onChange={nothing} settings={p.scope.settings} exercisesById={p.scope.exercisesById} />
        </WorkoutEditor>
      </fieldset>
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
          <div className="people" role="group" aria-label="Whose page">
            {people.map((p) => (
              <PersonChip key={p.id} person={p} on={person === p.id} onClick={() => choose(p.id)} />
            ))}
          </div>
        ) : (
          <Totals workout={workout} live />
        )}
        <div className="timers">
          <WorkoutClock startedAt={workout.startedAt} />
        </div>
      </div>

      {people.length > 1 ? (
        <PeoplePages people={people} shown={person} onSwipe={choose}>
          {(p) => (p.scope ? <DataOverride changes={p.scope}>{page(p)}</DataOverride> : page(p))}
        </PeoplePages>
      ) : (
        page(people[0])
      )}

      <div className="actions">
        <button className="btn btn-primary btn-wide finish-workout" onClick={finish}>Finish workout</button>
        <button className="btn btn-danger-ghost btn-wide" onClick={discard}>Discard</button>
      </div>

      {workout.entries.length > 0 && <Tour id="workout" steps={WORKOUT_TOUR} />}

      {toast.text && (
        <div className="emoji-toast" role="status" key={toast.key}>
          {toast.text}
        </div>
      )}

      {/* room so the rest timer (in App.jsx) never covers Finish */}
      <div className="rest-space" aria-hidden="true" />
    </div>
  );
}

// A name on top: whose page it is, with their sets and weight so far.
// A linked friend's (together.js) spins while they're invited, and says
// "finished" after (status).
function PersonChip({ person, on, onClick }) {
  const t = person.workout && workoutTotals(person.workout);
  return (
    <button className={person.status === 'invited' ? 'person-chip waiting' : 'person-chip'} style={{ '--person': person.color }} aria-pressed={on} onClick={onClick}>
      <span className="person-chip-name">{person.name}</span>
      <span className="person-chip-totals">
        {person.status || `${t.sets}/${t.planned} sets${t.volume > 0 ? ` · ${formatTotal(t.volume)} kg` : ''}`}
      </span>
    </button>
  );
}

// An emoji from the friend pops up for a few seconds (and the phone buzzes
// briefly); old ones, there before this screen opened, don't.
// Returns { text, key, show(text) }; show() is for your own "Sent 🔥".
function useEmojiToast(read) {
  const [toast, setToast] = useState(null); // { text, key }
  const seen = useRef(undefined);
  const emoji = read?.data?.emoji;
  const name = read?.data?.name || 'Friend';

  function show(text, key = newId()) {
    setToast({ text, key });
    setTimeout(() => setToast((t) => (t?.key === key ? null : t)), 3000);
  }

  useEffect(() => {
    if (!read) return;
    const id = emoji?.id ?? null;
    if (seen.current === undefined) seen.current = id;
    else if (id && id !== seen.current) {
      seen.current = id;
      show(`${name} ${emoji.e}`, id);
      navigator.vibrate?.(40);
    }
  }, [emoji?.id, Boolean(read)]); // eslint-disable-line react-hooks/exhaustive-deps

  return { ...toast, show };
}

// Everyone's pages side by side; swipe sideways between them. The pages are
// as tall as the one on screen, so Finish sits right below it.
// shown: the person whose page is on screen; onSwipe(id) after a swipe.
function PeoplePages({ people, shown, onSwipe, children }) {
  const box = useRef(null);
  const index = Math.max(0, people.findIndex((p) => p.id === shown));

  // Tapping a name (or opening the workout) brings that page into view.
  useEffect(() => {
    const el = box.current;
    const left = index * el.clientWidth;
    if (Math.abs(el.scrollLeft - left) > 2) el.scrollTo({ left, behavior: 'smooth' });
  }, [index]);

  // Height follows the page on screen, also when it grows (a set added).
  useLayoutEffect(() => {
    const el = box.current;
    const page = el.children[index];
    const fit = () => (el.style.height = `${page.offsetHeight}px`);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(page);
    return () => watch.disconnect();
  }, [index]);

  // After a swipe settles, the page on screen becomes the chosen one.
  function onScroll() {
    const el = box.current;
    clearTimeout(el.settle);
    el.settle = setTimeout(() => {
      const i = Math.round(el.scrollLeft / el.clientWidth);
      if (people[i] && i !== index) onSwipe(people[i].id);
    }, 120);
  }

  return (
    <div className="people-pages" ref={box} onScroll={onScroll}>
      {people.map((p) => (
        <section key={p.id} className="person-page" style={{ '--person': p.color }} aria-label={`${p.name}'s exercises`}>
          {children(p)}
        </section>
      ))}
    </div>
  );
}

// On a partner's page while it's empty: start with your exercises (found
// by name in hers, so her history plans them). yours: your exercises by id.
function SameAsYou({ partner, you, yours }) {
  const { exercises } = useData(); // hers, inside her page
  const newEntry = useNewEntry(partner.workout);
  if (partner.workout.entries.length || !you.workout.entries.length) return null;

  function add() {
    const byName = new Map(exercises.map((e) => [e.name.toLowerCase(), e]));
    const entries = you.workout.entries
      .map((e) => [byName.get(yours.get(e.exerciseId)?.name.toLowerCase()), e.sets.length])
      .filter(([exercise]) => exercise)
      .map(([exercise, sets]) => newEntry(exercise, sets));
    partner.onChange({ ...partner.workout, entries });
  }

  return (
    <button className="btn btn-secondary btn-wide same-as-you" onClick={add}>
      Same exercises as {you.name === 'You' ? 'you' : you.name}
    </button>
  );
}

// The workout's running time. Its own component, so only this ticks every
// second, not the whole workout.
function WorkoutClock({ startedAt }) {
  const now = useNow();
  return <span className="timer" aria-label="Workout duration">{formatClock(now - Date.parse(startedAt))}</span>;
}
