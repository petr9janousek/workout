import { friendColor } from '../../model/together.ts';
import type { Friend } from '../../model/types.ts';

// A linked friend's round initial in their colour (together.js), with a
// pulsing green dot while they're training (live).
export default function FriendAvatar({
  friend,
  friends,
  live = false,
  big = false,
}: {
  friend: Pick<Friend, 'id' | 'name' | 'color'>;
  friends?: Pick<Friend, 'id'>[];
  live?: boolean;
  big?: boolean;
}) {
  return (
    <span className={big ? 'friend-avatar big' : 'friend-avatar'} style={{ '--person': friendColor(friend, friends) }} aria-hidden="true">
      {friend.name.slice(0, 1).toUpperCase()}
      {live && <span className="live-dot" />}
    </span>
  );
}
