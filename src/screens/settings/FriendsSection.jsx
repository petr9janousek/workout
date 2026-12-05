import { useState } from 'react';
import ChipGroup from '../../components/ui/ChipGroup.jsx';
import FoldCard from '../../components/ui/FoldCard.jsx';
import FriendAvatar from '../../components/ui/FriendAvatar.jsx';
import Icon from '../../components/ui/Icon.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { relayReady, removeSlot } from '../../data/relay.js';
import { go } from '../../hooks/useRoute.js';
import { FRIEND_COLORS, friendColor } from '../../model/together.js';
import { nextDayIndex } from '../../model/plans.js';
import { shortWhen } from '../../model/format.js';

// Settings → Friends, a fold: who you train with. First your name (how
// friends and training partners see you). With the relay: your linked friends, each with their colour (how they look
// on this phone), whether they get your progress numbers (Progress shows
// theirs next to yours), and Unlink; then Link a friend.
// Always: training on someone else's phone (one phone for both, partner.js):
// your code for their phone, and getting your workout from it afterwards.
export default function FriendsSection() {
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
    <FoldCard id="friends" title="Friends" count={friends.length || null}>
      <div className="friends">
        <YourName />
        {relayReady && (
          <>
            <p className="muted small">
              {friends.length
                ? 'Train together, each on your own phone: Start together or Join, under Start on Home.'
                : 'Link a friend once, and you train together each on your own phone, seeing each other’s sets.'}
            </p>
            {friends.map((f) => (
              <Friend key={f.id} friend={f} friends={friends} onChange={(c) => change(f, c)} onUnlink={() => unlink(f)} />
            ))}
            <button className={friends.length ? 'btn btn-secondary btn-wide' : 'btn btn-primary btn-wide'} onClick={() => go('settings', 'together', 'link')}>
              <Icon name="link" size={18} /> Link a friend
            </button>
          </>
        )}

        <h3 className="friends-section">On one phone</h3>
        <p className="muted small">One phone logs you both. On the phone that logs: in the workout, Train together → On this phone. On the other one:</p>
        <div className="friends-one-phone">
          <button className="btn btn-secondary btn-wide" onClick={() => go('settings', 'together', 'code', day?.id ?? 'none')}>
            <Icon name="qr" size={18} /> Show my code
          </button>
          <button className="btn btn-secondary btn-wide" onClick={() => go('settings', 'together', 'get')}>
            <Icon name="scan" size={18} /> Get my workout
          </button>
        </div>
      </div>
    </FoldCard>
  );
}

// Saved when you leave the field.
function YourName() {
  const { settings, actions } = useData();
  const [name, setName] = useState(settings.name);
  return (
    <label className="friends-name">
      <span className="small">
        <strong>Your name</strong> <span className="muted">· how friends and partners see you</span>
      </span>
      <input
        className="search"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => name.trim() !== settings.name && actions.setSetting('name', name.trim())}
        placeholder="Name or nickname"
      />
    </label>
  );
}

// One friend: their colour, sharing your progress numbers, Unlink.
function Friend({ friend, friends, onChange, onUnlink }) {
  const color = friendColor(friend, friends);
  return (
    <div className="friend-card">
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

      <p className="friend-share-label small">Your progress: numbers (this week, streak, records…), training days and muscles this week. Never your workouts.</p>
      <ChipGroup
        label={`Share your progress with ${friend.name}`}
        options={[{ value: true, label: `${friend.name} sees it` }, { value: false, label: 'Not shared' }]}
        value={friend.shareProgress !== false}
        onChange={(v) => onChange({ shareProgress: v })}
      />
    </div>
  );
}
