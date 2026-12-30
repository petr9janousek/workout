import Icon from '../ui/Icon.tsx';
import FriendAvatar from '../ui/FriendAvatar.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { relayReady } from '../../data/relay.ts';
import { useFriend } from '../../hooks/useFriend.ts';
import { useRemembered } from '../../hooks/useRemembered.ts';
import { go } from '../../hooks/useRoute.ts';
import { pickFriend, trainingNow } from '../../model/together.ts';

// Train together, on top of your page in a workout (ActiveWorkout), for
// adding someone after starting (an empty workout too):
//   With Dan:      your linked friend (together.js); this workout goes to
//                  their phone, and their Home says "Join <you>". While Dan is
//                  training it says "Join Dan" (orange): the same, and you
//                  see each other's pages straight away.
//   On this phone: log someone here too (partner.js, PartnerJoin).
// × hides it for this workout (remembered on this phone; the next workout
// shows it again).
//   workoutId: this workout's; onWithFriend(friend): share this workout with them
import type { Friend } from '../../model/types.ts';

export default function TogetherRow({ workoutId, onWithFriend }: { workoutId: string; onWithFriend: (friend: Friend) => void }) {
  const { settings } = useData();
  const friend = relayReady ? pickFriend(settings.linkedFriends, settings.togetherWith) : null;
  const { read } = useFriend(friend);
  const training = trainingNow(read);
  const [hiddenFor, hide] = useRemembered<string | null>('together.hiddenFor', null);
  if (hiddenFor === workoutId) return null;

  return (
    <section className="card together-row">
      <span className="together-row-title">
        <Icon name="people" size={18} /> Train together
        <button className="icon-btn subtle small together-row-hide" aria-label="Hide for this workout" onClick={() => hide(workoutId)}>
          <Icon name="close" size={16} />
        </button>
      </span>
      <span className="together-row-buttons">
        {friend && (
          <button className={training ? 'btn btn-primary btn-small' : 'btn btn-secondary btn-small'} onClick={() => onWithFriend(friend)}>
            <FriendAvatar friend={friend} friends={settings.linkedFriends} live={Boolean(training)} />
            {training ? `Join ${friend.name}` : `With ${friend.name}`}
          </button>
        )}
        <button className="btn btn-secondary btn-small" onClick={() => go('home', 'partner')}>
          On this phone
        </button>
      </span>
    </section>
  );
}
