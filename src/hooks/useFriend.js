// Training together (together.js) while a screen is open:
//
//   const { read, here, offline } = useFriend(friend); // their slot, live
//   useShareSlot(friend, data);                         // your slot follows `data`
//   stopSharing(friend, name);                          // the workout is over
//   useNamesInStep(friend, read);                       // renamed? both phones follow
//   useShareStats();                                    // Home: your progress numbers to friends
//   const reads = useFriendsOnce(friends);              // Progress: each friend's slots, once
//
// The live connection (connectFriend) is open while the app is on screen and
// closed in the background; it catches up when it comes back. A write or a
// connection that fails is tried again a few seconds later.

import { useEffect, useRef, useState } from 'react';
import { useData } from '../data/DataProvider.jsx';
import { connectFriend, readFriend, relayReady, writeSlot, writeStats } from '../data/relay.js';
import { progressStats, slotData } from '../model/together.js';

// read: what readFriend() returns; here: their app is open right now;
// offline: no connection to the relay.
export function useFriend(friend) {
  const [read, setRead] = useState(null);
  const [here, setHere] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    setRead(null);
    setHere(false);
    if (!friend || !relayReady) return;
    let stopped = false;
    let link = null;
    let timer = null;
    let tries = 0;
    const got = (r) => {
      if (stopped) return;
      tries = 0;
      setRead(r);
      setOffline(false);
    };

    function connect() {
      clearTimeout(timer);
      if (link || stopped || document.visibilityState !== 'visible') return;
      link = connectFriend(friend, {
        read: got,
        here: (h) => !stopped && setHere(h),
        closed() {
          link = null;
          setHere(false);
          tries++;
          // Meanwhile one plain read (also all there is from a relay that can't do live)
          readFriend(friend).then(got, () => !stopped && setOffline(true));
          timer = setTimeout(connect, Math.min(2000 * tries, 30000));
        },
      });
    }
    function onVisible() {
      if (document.visibilityState === 'visible') return connect();
      clearTimeout(timer);
      link?.close();
      link = null;
    }

    connect();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      link?.close();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [friend?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return { read, here, offline };
}

// Which friend this phone is sharing a workout with, remembered so a workout
// that ended without saying so (the app closed) is cleared later (Home).
const LIVE_KEY = 'together.live';
const remember = (id) => {
  try {
    if (id) localStorage.setItem(LIVE_KEY, id);
    else localStorage.removeItem(LIVE_KEY);
  } catch {
    // no storage: nothing to clean up later either
  }
};
export const sharingWith = () => {
  try {
    return localStorage.getItem(LIVE_KEY);
  } catch {
    return null;
  }
};

export function useShareSlot(friend, data) {
  const json = data && JSON.stringify(data);

  useEffect(() => {
    if (!friend || !relayReady || !json) return;
    if (JSON.parse(json).training) remember(friend.id);
    let stopped = false;
    let timer = null;
    const send = () =>
      writeSlot(friend, JSON.parse(json)).catch(() => {
        if (!stopped) timer = setTimeout(send, 5000);
      });
    timer = setTimeout(send, 400); // a burst of changes (typing) goes as one
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [friend?.id, json]); // eslint-disable-line react-hooks/exhaustive-deps
}

// Names follow renames on both phones: their phone sends its name with
// everything, so a new one replaces the one saved here; and when you rename
// yourself, Home sends your new name to each friend (it waits on their phone
// until they next look).
export function useNamesInStep(friend, read) {
  const { settings, actions } = useData();
  const theirName = read?.data?.name;
  useEffect(() => {
    if (!friend || !theirName || theirName === friend.name) return;
    actions.setSetting('linkedFriends', settings.linkedFriends.map((f) => (f.id === friend.id ? { ...f, name: theirName } : f)));
  }, [friend?.id, theirName]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function useSendMyName() {
  const { settings, actions } = useData();
  useEffect(() => {
    if (!relayReady || !settings.name) return;
    const stale = settings.linkedFriends.filter((f) => f.sentName !== settings.name);
    if (!stale.length) return;
    Promise.allSettled(stale.map((f) => writeSlot(f, slotData({ name: settings.name, exercisesById: new Map() })))).then((results) => {
      const sent = new Set(stale.filter((f, i) => results[i].status === 'fulfilled').map((f) => f.id));
      if (!sent.size) return;
      actions.setSetting('linkedFriends', settings.linkedFriends.map((f) => (sent.has(f.id) ? { ...f, sentName: settings.name } : f)));
    });
  }, [settings.name, settings.linkedFriends.length]); // eslint-disable-line react-hooks/exhaustive-deps
}

// Tell the friend the workout is over (finished, discarded, or trained alone).
export async function stopSharing(friend, name) {
  remember(null);
  if (!friend || !relayReady) return;
  for (let tries = 0; tries < 3; tries++) {
    try {
      return await writeSlot(friend, slotData({ name, exercisesById: new Map() }));
    } catch {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

// Home: your progress numbers (progressStats) to each friend you share them
// with, when they've changed since last sent; and taken back from a friend
// you stopped sharing with. What was sent is remembered on this phone.
const statsKey = (friend) => `together.stats.${friend.pair}`;
export function useShareStats() {
  const { workouts, settings, activePlan, exercisesById } = useData();
  useEffect(() => {
    if (!relayReady || !settings.linkedFriends.length) return;
    const json = JSON.stringify(progressStats({ workouts, settings, activePlan, exercisesById }));
    for (const friend of settings.linkedFriends) {
      let sent = null;
      try {
        sent = localStorage.getItem(statsKey(friend));
      } catch {
        // no storage: send every time
      }
      const share = friend.shareProgress !== false;
      if (share ? sent === json : sent == null) continue;
      writeStats(friend, share ? JSON.parse(json) : null)
        .then(() => {
          try {
            if (share) localStorage.setItem(statsKey(friend), json);
            else localStorage.removeItem(statsKey(friend));
          } catch {
            // nothing to remember it in
          }
        })
        .catch(() => {}); // tried again next time Home opens
    }
  }, [workouts, settings, activePlan]); // eslint-disable-line react-hooks/exhaustive-deps
}

// Progress: each friend's slots, read once when the screen opens.
// Returns { [friend id]: what readFriend() returned }.
export function useFriendsOnce(friends) {
  const [reads, setReads] = useState({});
  const ids = friends.map((f) => f.id).join();
  useEffect(() => {
    if (!relayReady || !friends.length) return;
    let stopped = false;
    Promise.all(friends.map((f) => readFriend(f).catch(() => null))).then((all) => {
      if (!stopped) setReads(Object.fromEntries(friends.map((f, i) => [f.id, all[i]])));
    });
    return () => {
      stopped = true;
    };
  }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  return reads;
}
