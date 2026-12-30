// A workout left running (forgotten after training) finishes by itself
// (workouts.js isForgotten): two hours after anything last happened in it, it
// ends at that moment, as if Finish had been tapped then. Partners' workouts
// on this phone go to the outbox; a linked friend's phone hears it's over.
// Nothing ticked at all: it's discarded. Home then says what happened
// (settings.autoFinished).
//
// The app can't run while it's closed, so it checks whenever it's opened or
// comes back to the screen, and every minute while it's open.

import { useEffect, useEffectEvent } from 'react';
import { useData } from '../data/DataProvider.tsx';
import { closeWorkout } from '../model/partner.ts';
import { isForgotten, lastActivity } from '../model/workouts.ts';
import { stopSharing } from './useFriend.ts';

export function useForgottenWorkout() {
  const { activeWorkout: workout, exercisesById, settings, actions } = useData();

  const check = useEffectEvent(() => {
    if (!workout || document.visibilityState !== 'visible' || !isForgotten(workout)) return;
    const at = lastActivity(workout);
    const { mine, waiting } = closeWorkout(workout, exercisesById, at);
    if (waiting.length) actions.setSetting('outbox', [...settings.outbox, ...waiting]);
    const together = workout.together;
    const friend = together && settings.linkedFriends.find((f) => f.id === together.friendId);
    if (friend) stopSharing(friend, settings.name || 'Friend');
    if (mine) actions.saveWorkout(mine);
    else actions.deleteWorkout(workout.id);
    actions.setSetting('autoFinished', { workoutId: mine?.id ?? null, name: workout.name || 'Your workout', at });
  });

  const running = Boolean(workout);
  useEffect(() => {
    if (!running) return;
    const onCheck = () => check();
    onCheck();
    const timer = setInterval(onCheck, 60000);
    document.addEventListener('visibilitychange', onCheck);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onCheck);
    };
  }, [running]);
}
