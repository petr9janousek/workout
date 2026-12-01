import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import FriendAvatar from '../ui/FriendAvatar.jsx';
import Firework from '../ui/Firework.jsx';
import Icon from '../ui/Icon.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { useFriend, useNamesInStep, useShareSlot } from '../../hooks/useFriend.js';
import { newId } from '../../model/ids.js';
import { MESSAGES_KEPT, friendColor, slotData } from '../../model/together.js';

// Training together on two phones (together.js), for the whole app while a
// shared workout runs, whichever tab is open: your workout goes to the
// friend's phone as you log it, theirs comes live (useFriend), and what they
// send shows as small notes on top, each until you tap it: an emoji or a few
// words (never saved), or a cheer for your record (with the trophy and its
// little firework). Newest on top, three at a time: tap one and the next
// comes up ("+2 more" below says how many are waiting).
// What was seen stays seen, even if the app was closed in between
// (remembered per friend), and messages from before this workout don't show.
//   const { friend, read, here, offline, send, cheer } = useTogetherLive(); // in ActiveWorkout
//   send({ e } or { text }): a message to the friend (all of this workout's go along)
//   cheer({ id, exercise, value }): a cheer for their record set (remembered
//                                  as cheered while the workout runs)
const Live = createContext({ friend: null, read: null, here: false, offline: false, send: () => {}, cheer: () => {} });
const NOTES_SHOWN = 3;
export const useTogetherLive = () => useContext(Live);

export default function TogetherLive({ children }) {
  const { activeWorkout: workout, exercisesById, workouts, settings, actions } = useData();
  const friends = settings.linkedFriends;
  const friend = (workout?.together && friends.find((f) => f.id === workout.together.friendId)) || null;
  const name = settings.name || 'Friend';
  const data = useMemo(
    () => friend && slotData({ name, workout, exercisesById, workouts, settings, messages: workout.together.messages || [] }),
    [friend, workout, exercisesById, workouts, settings, name],
  );
  useShareSlot(friend, data);
  const { read, here, offline } = useFriend(friend);
  useNamesInStep(friend, read);
  const [notes, setNotes] = useState([]); // [{ id, e?, text?, cheer? }], newest first
  useNotes(friend, read, workout, (fresh) => setNotes((shown) => [...fresh, ...shown]));
  useEffect(() => {
    if (!workout?.together) setNotes([]); // the workout ended
  }, [Boolean(workout?.together)]);

  // A message to the friend: it goes with your workout, with the ones before
  // it (so all arrive, also while their screen is off). Gone when the workout ends.
  function send(message, more = {}) {
    if (!workout?.together) return;
    const messages = [...(workout.together.messages || []), { ...message, id: newId(), at: new Date().toISOString() }];
    actions.saveWorkout({ ...workout, together: { ...workout.together, ...more, messages: messages.slice(-MESSAGES_KEPT) } });
  }
  function cheer(record) {
    send({ cheer: true, text: `${record.exercise} ${record.value}` }, { cheered: [...(workout?.together?.cheered || []), record.id] });
  }

  return (
    <Live.Provider value={{ friend, read, here, offline, send, cheer }}>
      {children}
      {friend && notes.length > 0 && (
        <div className="friend-notes" style={{ '--person': friendColor(friend, friends) }}>
          {notes.slice(0, NOTES_SHOWN).map((note) => (
            <button className="friend-note" key={note.id} onClick={() => setNotes((shown) => shown.filter((n) => n !== note))} aria-label={`From ${friend.name}. Tap to close.`}>
              <FriendAvatar friend={friend} friends={friends} />
              <span className="friend-note-text">
                <strong>{friend.name}</strong>
                {note.cheer ? (
                  <span>cheered your record · {note.text}</span>
                ) : (
                  <span>
                    {note.e && <span className="friend-note-emoji">{note.e}</span>}
                    {note.text}
                  </span>
                )}
              </span>
              {note.cheer && (
                <span className="trophy fresh" aria-hidden="true">
                  <Icon name="trophy" size={20} />
                  <Firework />
                </span>
              )}
              <Icon name="close" size={16} />
            </button>
          ))}
          {notes.length > NOTES_SHOWN && <p className="friend-notes-more">+{notes.length - NOTES_SHOWN} more</p>}
        </div>
      )}
    </Live.Provider>
  );
}

// Remembered on this phone, per friend: what was already shown.
function seen(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // no storage: shown once per opening of the app
  }
}
function remember(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // see above
  }
}

// New messages from the friend (their slot's messages, oldest first):
// the ones after the last seen, sent during this workout. show(newest first).
function useNotes(friend, read, workout, show) {
  const messages = read?.data?.messages;
  const last = messages?.at(-1)?.id;
  useEffect(() => {
    if (!friend || !last) return;
    const key = `together.seen.${friend.pair}`;
    const since = Date.parse(workout.startedAt) - 60000;
    const fresh = messages
      .slice(messages.findIndex((m) => m.id === seen(key)) + 1)
      .filter((m) => (m.e || m.text) && !(Date.parse(m.at) < since));
    remember(key, last);
    if (!fresh.length) return;
    show(fresh.reverse().map((m) => ({ id: m.id, e: m.e, text: m.text?.slice(0, 80), cheer: Boolean(m.cheer) })));
    if (fresh.some((m) => !m.cheer)) navigator.vibrate?.([60, 40, 60]); // (the firework buzzes for a cheer)
  }, [friend?.id, last]); // eslint-disable-line react-hooks/exhaustive-deps
}
