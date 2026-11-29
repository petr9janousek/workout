import { friendColor } from '../../model/together.js';

// A linked friend's round initial in their colour (together.js), with a
// pulsing green dot while they're training (live).
export default function FriendAvatar({ friend, friends, live = false, big = false }) {
  return (
    <span className={big ? 'friend-avatar big' : 'friend-avatar'} style={{ '--person': friendColor(friend, friends) }} aria-hidden="true">
      {friend.name.slice(0, 1).toUpperCase()}
      {live && <span className="live-dot" />}
    </span>
  );
}
