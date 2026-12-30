import BackButton from '../../components/ui/BackButton.tsx';
import FriendAvatar from '../../components/ui/FriendAvatar.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { useFriend } from '../../hooks/useFriend.ts';
import { useNow } from '../../hooks/useNow.ts';
import { openTab } from '../../hooks/useRoute.ts';
import { nextDayIndex } from '../../model/plans.ts';
import { trainingNow } from '../../model/together.ts';
import { showPerson } from '../workout/shownPerson.ts';
import type { Workout } from '../../model/types.ts';

// Joining a linked friend's workout (together.ts), from Join on Home:
// #/home/together/join/<friend id>. While the friend isn't training yet, it
// waits (live), so it doesn't matter who taps first.
// Joining starts your own workout: your plan's next day, the friend's
// exercises, or an empty one.
export default function JoinFriend({ friendId }: { friendId: string }) {
  const { settings, activePlan, workouts, actions } = useData();
  const friend = settings.linkedFriends.find((f) => f.id === friendId);
  const { read, offline } = useFriend(friend);
  const training = trainingNow(read);
  const now = useNow(30000);

  if (!friend) {
    return (
      <div className="together join-friend">
        <BackButton label="Home" fallback={['home']} />
        <h1>Not linked</h1>
        <p className="lead">This friend isn't linked on this phone any more.</p>
      </div>
    );
  }

  const day = activePlan?.days.length ? activePlan.days[nextDayIndex(activePlan, workouts)] : null;
  const together = { friendId: friend.id };

  function started(workout: Workout) {
    actions.setSetting('togetherWith', friend!.id);
    showPerson(workout.id, 'me');
    openTab('home'); // Home is now the workout
  }

  const minutes = training ? Math.max(0, Math.round((now - Date.parse(training.workout.startedAt)) / 60000)) : 0;

  return (
    <div className="together join-friend">
      <BackButton label="Home" fallback={['home']} />
      <h1>Join {friend.name}</h1>

      {training ? (
        <>
          <section className="card friend-live">
            <FriendAvatar friend={friend} friends={settings.linkedFriends} live big />
            <span className="friend-row-text">
              <strong>{friend.name} is training</strong>
              <span className="muted small">{training.workout.name || 'Workout'} · {minutes < 1 ? 'just started' : `started ${minutes} min ago`}</span>
            </span>
          </section>
          <p className="muted small">You each log your own workout and see each other's sets.</p>
          <div className="join-options">
            {day && day.items.length > 0 && (
              <button className="btn btn-primary btn-wide btn-big" onClick={() => started(actions.startPlanDay(activePlan!, day, { together }))}>
                Join with {day.name}
              </button>
            )}
            <button
              className={day?.items.length ? 'btn btn-secondary btn-wide' : 'btn btn-primary btn-wide btn-big'}
              onClick={() => started(actions.startFriendWorkout(training, { together }))}
            >
              Do {friend.name}'s workout
            </button>
            <button className="btn-text small-link center-link" onClick={() => started(actions.startWorkout(null, { together }))}>
              Empty workout
            </button>
          </div>
        </>
      ) : (
        <section className="card friend-waiting">
          <span className="spinner big" aria-hidden="true" />
          <h2>Waiting for {friend.name}</h2>
          <p className="muted small">
            {offline ? 'No connection. Waiting for the internet…' : `When ${friend.name} taps Start together, you can join here.`}
          </p>
        </section>
      )}
    </div>
  );
}
