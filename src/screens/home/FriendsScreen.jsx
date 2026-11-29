import BackButton from '../../components/ui/BackButton.jsx';
import ChipGroup from '../../components/ui/ChipGroup.jsx';
import FriendAvatar from '../../components/ui/FriendAvatar.jsx';
import Icon from '../../components/ui/Icon.jsx';
import LinkCard from '../../components/ui/LinkCard.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { relayReady, removeSlot } from '../../data/relay.js';
import { go } from '../../hooks/useRoute.js';
import { FRIEND_COLORS, friendColor } from '../../model/together.js';
import { nextDayIndex } from '../../model/plans.js';
import { shortWhen } from '../../model/format.js';

// Friends (Home → Friends): who you train with.
// With the relay: your linked friends, each with their colour (how they look
// on this phone), whether they get your progress numbers (Progress shows
// theirs next to yours), and Unlink; then Link a friend.
// Always: training on someone else's phone (one phone for both, partner.js):
// your code for their phone, and getting your workout from it afterwards.
// #/home/friends
export default function FriendsScreen() {
  const { settings, activePlan, workouts, actions } = useData();
  const friends = settings.linkedFriends;
  const day = activePlan?.days.length ? activePlan.days[nextDayIndex(activePlan, workouts)] : null;

  const change = (friend, changes) => actions.setSetting('linkedFriends', friends.map((f) => (f.id === friend.id ? { ...f, ...changes } : f)));

  function unlink(friend) {
    if (!confirm(`Unlink ${friend.name}? To train together again, you'd scan a code once more.`)) return;
    actions.setSetting('linkedFriends', friends.filter((f) => f.id !== friend.id));
    removeSlot(friend).catch(() => {}); // their phone hears nothing more from this one
  }

  return (
    <div className="friends">
      <BackButton label="Home" fallback={['home']} />
      <h1>Friends</h1>

      {relayReady && (
        <>
          <p className="lead">
            {friends.length
              ? 'Train together, each on your own phone: Start together or Join, under Start on Home.'
              : 'Link a friend once, and you train together each on your own phone, seeing each other’s sets.'}
          </p>
          {friends.map((f) => (
            <FriendCard key={f.id} friend={f} friends={friends} onChange={(c) => change(f, c)} onUnlink={() => unlink(f)} />
          ))}
          <button className={friends.length ? 'btn btn-secondary btn-wide' : 'btn btn-primary btn-wide'} onClick={() => go('home', 'together', 'link')}>
            <Icon name="link" size={18} /> Link a friend
          </button>
        </>
      )}

      <h2 className="friends-section">On one phone</h2>
      <p className="muted small">
        One phone logs you both. On the phone that logs: in the workout, Train together → On this phone. On the other one:
      </p>
      <LinkCard icon="qr" title="Show my code" sub="Their phone logs your plan's day too" onClick={() => go('home', 'together', 'code', day?.id ?? 'none')} />
      <LinkCard icon="scan" title="Get my workout" sub="After training on their phone" onClick={() => go('home', 'together', 'get')} />
    </div>
  );
}

// One friend: their colour, sharing your progress numbers, Unlink.
function FriendCard({ friend, friends, onChange, onUnlink }) {
  const color = friendColor(friend, friends);
  return (
    <section className="card friend-card">
      <div className="friend-row">
        <FriendAvatar friend={friend} friends={friends} big />
        <span className="friend-row-text">
          <strong>{friend.name}</strong>
          <span className="muted small">Linked {shortWhen(friend.linkedAt).replace('Today', 'today')}</span>
        </span>
        <button className="btn-text small-link" onClick={onUnlink}>Unlink</button>
      </div>

      <div className="friend-colors" role="radiogroup" aria-label={`${friend.name}'s colour`}>
        {FRIEND_COLORS.map((c) => (
          <button key={c} role="radio" aria-checked={c === color} aria-label={`Colour ${FRIEND_COLORS.indexOf(c) + 1}`} className="swatch" style={{ '--swatch': c }} onClick={() => onChange({ color: c })}>
            {c === color && <Icon name="check" size={16} />}
          </button>
        ))}
      </div>

      <p className="friend-share-label small">Your progress numbers (this week, streak, records…)</p>
      <ChipGroup
        label={`Share your progress with ${friend.name}`}
        options={[{ value: true, label: `${friend.name} sees them` }, { value: false, label: 'Not shared' }]}
        value={friend.shareProgress !== false}
        onChange={(v) => onChange({ shareProgress: v })}
      />
    </section>
  );
}
