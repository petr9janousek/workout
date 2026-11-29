import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import FriendAvatar from '../ui/FriendAvatar.jsx';
import Firework from '../ui/Firework.jsx';
import Icon from '../ui/Icon.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { useFriend, useNamesInStep, useShareSlot } from '../../hooks/useFriend.js';
import { newId } from '../../model/ids.js';
import { friendColor, slotData } from '../../model/together.js';

// Training together on two phones (together.js), for the whole app while a
// shared workout runs, whichever tab is open: your workout goes to the
// friend's phone as you log it, theirs is read every 4 s, and what they send
// shows as a small note on top until you tap it: an emoji or a few words
// (never saved), or a cheer for your record (with the trophy and its little
// firework).
// A newer note replaces the one showing (nothing piles up). What was seen
// stays seen, even if the app was closed in between (remembered per friend),
// and messages from before this workout don't show.
//   const { friend, read, offline, send, cheer } = useTogetherLive(); // in ActiveWorkout
//   send({ e } or { text }): a message to the friend
//   cheer({ id, exercise, value }): a cheer for their record set (remembered
//                                  as cheered while the workout runs)
const Live = createContext({ friend: null, read: null, offline: false, send: () => {}, cheer: () => {} });
export const useTogetherLive = () => useContext(Live);

export default function TogetherLive({ children }) {
  const { activeWorkout: workout, exercisesById, workouts, settings, actions } = useData();
  const friends = settings.linkedFriends;
  const friend = (workout?.together && friends.find((f) => f.id === workout.together.friendId)) || null;
  const name = settings.name || 'Friend';
  const data = useMemo(
    () => friend && slotData({ name, workout, exercisesById, workouts, settings, emoji: workout.together.emoji || null }),
    [friend, workout, exercisesById, workouts, settings, name],
  );
  useShareSlot(friend, data);
  const { read, offline } = useFriend(friend, 4000);
  useNamesInStep(friend, read);
  const [note, setNote] = useState(null); // { id, e?, text?, cheer? }
  useNote(friend, read, workout, setNote);
  useEffect(() => {
    if (!workout?.together) setNote(null); // the workout ended
  }, [Boolean(workout?.together)]);

  // A message to the friend: the last one goes with your workout (only the
  // last is kept, so a burst arrives as one). Gone when the workout ends.
  function send(message, more = {}) {
    if (!workout?.together) return;
    actions.saveWorkout({ ...workout, together: { ...workout.together, ...more, emoji: { ...message, id: newId(), at: new Date().toISOString() } } });
  }
  function cheer(record) {
    send({ cheer: true, text: `${record.exercise} ${record.value}` }, { cheered: [...(workout?.together?.cheered || []), record.id] });
  }

  return (
    <Live.Provider value={{ friend, read, offline, send, cheer }}>
      {children}
      {note && friend && (
        <button className="friend-note" style={{ '--person': friendColor(friend, friends) }} onClick={() => setNote(null)} key={note.id} aria-label={`From ${friend.name}. Tap to close.`}>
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

// A new message from the friend (their slot's emoji: { e? | text? | cheer, id, at }).
function useNote(friend, read, workout, setNote) {
  const message = read?.data?.emoji;
  useEffect(() => {
    if (!friend || !message?.id || (!message.e && !message.text)) return;
    const key = `together.seenEmoji.${friend.pair}`;
    const sentDuring = !message.at || Date.parse(message.at) > Date.parse(workout.startedAt) - 60000;
    if (message.id === seen(key) || !sentDuring) return;
    remember(key, message.id);
    setNote({ id: message.id, e: message.e, text: message.text?.slice(0, 80), cheer: Boolean(message.cheer) });
    if (!message.cheer) navigator.vibrate?.([60, 40, 60]); // (the firework buzzes for a cheer)
  }, [friend?.id, message?.id]); // eslint-disable-line react-hooks/exhaustive-deps
}
