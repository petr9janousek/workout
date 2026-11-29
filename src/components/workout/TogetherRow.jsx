import Icon from '../ui/Icon.jsx';
import FriendAvatar from '../ui/FriendAvatar.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { relayReady } from '../../data/relay.js';
import { useFriend } from '../../hooks/useFriend.js';
import { go } from '../../hooks/useRoute.js';
import { pickFriend, trainingNow } from '../../model/together.js';

// Train together, on top of your page in a workout (ActiveWorkout), for
// adding someone after starting (an empty workout too):
//   With Dan:      your linked friend (together.js); this workout goes to
//                  their phone, and their Home says "Join <you>". While Dan is
//                  training it says "Join Dan" (orange): the same, and you
//                  see each other's pages straight away.
//   On this phone: log someone here too (partner.js, PartnerJoin).
//   onWithFriend(friend): share this workout with them
export default function TogetherRow({ onWithFriend }) {
  const { settings } = useData();
  const friend = relayReady ? pickFriend(settings.linkedFriends, settings.togetherWith) : null;
  const { read } = useFriend(friend, 10000);
  const training = trainingNow(read);

  return (
    <section className="card together-row">
      <span className="together-row-title">
        <Icon name="people" size={18} /> Train together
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
