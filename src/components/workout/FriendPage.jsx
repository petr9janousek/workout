import Icon from '../ui/Icon.jsx';
import { EMOJI } from '../../model/together.js';

// A linked friend's page in your workout (together.js), around the page
// itself (children: their workout drawn like yours, read-only, see
// ActiveWorkout): on top whether it's live, and emoji to send.
// Before they join: a note that their phone is asking them to; after they
// finish: that they did.
//   training: theirs (trainingNow), or null; joined: they were here (so null = finished)
//   age: ms since their phone wrote; onEmoji(e); onAlone(): stop training together
export default function FriendPage({ friend, you, training, joined, age, offline, onEmoji, onAlone, children }) {
  if (!training && joined) {
    return (
      <section className="card friend-waiting">
        <span className="link-done-icon"><Icon name="check" size={28} /></span>
        <h2>{friend.name} finished</h2>
        <p className="muted small">Nice work, both of you. Their workout is saved on their phone.</p>
      </section>
    );
  }
  if (!training) {
    return (
      <section className="card friend-waiting">
        <span className="spinner big" aria-hidden="true" />
        <h2>Waiting for {friend.name}</h2>
        <p className="muted small">
          {offline ? 'No connection. Waiting for the internet…' : `${friend.name}'s Home now says “Join ${you}”. When ${friend.name} joins, their workout shows here.`}
        </p>
        <button className="btn-text small-link center-link" onClick={onAlone}>Train alone</button>
      </section>
    );
  }

  const minutes = Math.round((age ?? 0) / 60000);
  const live = !offline && minutes < 2;
  return (
    <>
      <div className="friend-page-head">
        <span className={live ? 'friend-seen live' : 'friend-seen'}>
          {offline ? 'No connection' : live ? `Live from ${friend.name}'s phone` : `${friend.name}'s phone: last seen ${minutes} min ago`}
        </span>
      </div>
      <div className="emoji-bar" role="group" aria-label={`Send ${friend.name} an emoji`}>
        {EMOJI.map((e) => (
          <button key={e} onClick={() => onEmoji(e)} aria-label={`Send ${e}`}>{e}</button>
        ))}
      </div>
      {children}
    </>
  );
}
