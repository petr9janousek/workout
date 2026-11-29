import { useEffect, useState } from 'react';
import Icon from '../ui/Icon.jsx';
import { EMOJI } from '../../model/together.js';

// After sending something, the next can go after this long: about how often
// the friend's phone looks, so everything sent is something they see.
const COOLDOWN = 5000;

// A linked friend's page in your workout (together.js), around the page
// itself (children: their workout drawn like yours, read-only, see
// ActiveWorkout): on top whether it's live, then a message to send: an
// emoji, or a few words (they pop up big on their phone; never saved).
// Before they join: a note that their phone is asking them to; after they
// finish: that they did.
//   training: theirs (trainingNow), or null; joined: they were here (so null = finished)
//   age: ms since their phone wrote; onSend({ e } or { text }); onAlone(): stop training together
// After sending, it shows as sent and the rest waits a few seconds.
export default function FriendPage({ friend, you, training, joined, age, offline, onSend, onAlone, children }) {
  const [sent, setSent] = useState(null); // the emoji just sent, or 'text'
  const [text, setText] = useState('');
  useEffect(() => {
    if (!sent) return;
    const t = setTimeout(() => setSent(null), COOLDOWN);
    return () => clearTimeout(t);
  }, [sent]);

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
      <div className={sent ? 'emoji-bar sent' : 'emoji-bar'} role="group" aria-label={`Send ${friend.name} an emoji`}>
        {EMOJI.map((e) => (
          <button
            key={e}
            className={e === sent ? 'chosen' : undefined}
            disabled={Boolean(sent)}
            onClick={() => {
              setSent(e);
              onSend({ e });
            }}
            aria-label={`Send ${e}`}
          >
            {e}
          </button>
        ))}
      </div>
      <form
        className="say"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!text.trim() || sent) return;
          setSent('text');
          onSend({ text: text.trim() });
          setText('');
        }}
      >
        <input value={text} onChange={(ev) => setText(ev.target.value)} maxLength={80} placeholder={`Say something to ${friend.name}`} aria-label={`Message to ${friend.name}`} enterKeyHint="send" />
        <button className="btn btn-primary btn-small" disabled={!text.trim() || Boolean(sent)}>Send</button>
      </form>
      {sent && <p className="emoji-sent small" role="status">Sent to {friend.name}</p>}
      {children}
    </>
  );
}
