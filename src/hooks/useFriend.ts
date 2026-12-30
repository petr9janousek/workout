// Training together (together.ts) while a screen is open:
//
//   const { read, here, offline } = useFriend(friend); // their slot, live
//   useShareSlot(friend, data);                         // your slot follows `data`
//   stopSharing(friend, name);                          // the workout is over
//   useNamesInStep(friend, read);                       // renamed? both phones follow
//   useShareStats();                                    // Home: your progress summary to friends
//   const reads = useFriendsOnce(friends);              // Progress: each friend's slots, once
//
// The live connection (connectFriend) is open while the app is on screen and
// closed in the background; it catches up when it comes back. A write or a
// connection that fails is tried again a few seconds later.

import { useEffect, useEffectEvent, useState } from 'react';
import { useData } from '../data/DataProvider.tsx';
import { loadLocal, saveLocal } from '../data/local.ts';
import { connectFriend, readFriend, relayReady, writeSlot, writeStats } from '../data/relay.ts';
import { progressStats, slotData } from '../model/together.ts';
import type { FriendRead } from '../data/relay.ts';
import type { SlotData } from '../model/together.ts';
import type { Friend } from '../model/types.ts';

// read: what readFriend() returns; here: their app is open right now;
// offline: no connection to the relay. The connection follows the pair
// (pair, key, slot), not the rest of the friend (a new name or colour).
export function useFriend(friend: Pick<Friend, 'pair' | 'key' | 'slot'> | null | undefined) {
  const [read, setRead] = useState<FriendRead | null>(null);
  const [here, setHere] = useState(false);
  const [offline, setOffline] = useState(false);
  const { pair, key, slot } = friend || {};
  // Another pair: nothing read from it yet (adjusted while drawing).
  const pairing = `${pair}/${key}/${slot}`;
  const [readFor, setReadFor] = useState(pairing);
  if (pairing !== readFor) {
    setReadFor(pairing);
    setRead(null);
    setHere(false);
  }

  useEffect(() => {
    if (!pair || !key || !slot || !relayReady) return;
    const room = { pair, key, slot };
    let stopped = false;
    let link: { close: () => void } | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;
    const got = (r: FriendRead | null) => {
      if (stopped) return;
      tries = 0;
      setRead(r);
      setOffline(false);
    };

    function connect() {
      clearTimeout(timer);
      if (link || stopped || document.visibilityState !== 'visible') return;
      link = connectFriend(room, {
        read: got,
        here: (h) => !stopped && setHere(h),
        closed() {
          link = null;
          setHere(false);
          tries++;
          // Meanwhile one plain read (also all there is from a relay that can't do live)
          readFriend(room).then(got, () => !stopped && setOffline(true));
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
  }, [pair, key, slot]);

  return { read, here, offline };
}

// Which friend this phone is sharing a workout with, remembered so a workout
// that ended without saying so (the app closed) is cleared later (Home).
const LIVE_KEY = 'together.live';
const remember = (id: string | null) => saveLocal(LIVE_KEY, id);
export const sharingWith = () => loadLocal<string>(LIVE_KEY);

export function useShareSlot(friend: Friend | null | undefined, data: SlotData | null) {
  const id = friend?.id;
  const json = data && JSON.stringify(data);
  const write = useEffectEvent((value: SlotData) => {
    if (value.training) remember(friend!.id);
    return writeSlot(friend!, value);
  });

  useEffect(() => {
    if (!id || !relayReady || !json) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const send = (): Promise<unknown> =>
      write(JSON.parse(json)).catch(() => {
        if (!stopped) timer = setTimeout(send, 5000);
      });
    timer = setTimeout(send, 400); // a burst of changes (typing) goes as one
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id, json]);
}

// Names follow renames on both phones: their phone sends its name with
// everything, so a new one replaces the one saved here; and when you rename
// yourself, Home sends your new name to each friend (it waits on their phone
// until they next look).
export function useNamesInStep(friend: Friend | null | undefined, read: FriendRead | null) {
  const { settings, actions } = useData();
  const theirName = read?.data?.name;
  const rename = useEffectEvent(() => {
    if (!friend || !theirName || theirName === friend.name) return;
    actions.setSetting('linkedFriends', settings.linkedFriends.map((f) => (f.id === friend.id ? { ...f, name: theirName } : f)));
  });
  useEffect(() => {
    rename();
  }, [friend?.id, theirName]);
}

// The friends who haven't got your current name yet get it (once each time
// that list changes: a new name, a new friend).
export function useSendMyName() {
  const { settings, actions } = useData();
  const stale = settings.linkedFriends.filter((f) => f.sentName !== settings.name);
  const staleIds = stale.map((f) => f.id).join();
  const send = useEffectEvent(() => {
    const name = settings.name;
    Promise.allSettled(stale.map((f) => writeSlot(f, slotData({ name })))).then((results) => {
      const sent = new Set(stale.filter((f, i) => results[i].status === 'fulfilled').map((f) => f.id));
      if (sent.size) actions.setSetting('linkedFriends', settings.linkedFriends.map((f) => (sent.has(f.id) ? { ...f, sentName: name } : f)));
    });
  });
  useEffect(() => {
    if (relayReady && settings.name && staleIds) send();
  }, [settings.name, staleIds]);
}

// Tell the friend the workout is over (finished, discarded, or trained alone).
export async function stopSharing(friend: Friend | null | undefined, name: string) {
  remember(null);
  if (!friend || !relayReady) return;
  for (let tries = 0; tries < 3; tries++) {
    try {
      return await writeSlot(friend, slotData({ name }));
    } catch {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

// Home: your progress numbers (progressStats) to each friend you share them
// with, when they've changed since last sent; and taken back from a friend
// you stopped sharing with. What was sent is remembered on this phone.
const statsKey = (friend: Friend) => `together.stats.${friend.pair}`;
export function useShareStats() {
  const { workouts, settings, activePlan, exercisesById } = useData();
  useEffect(() => {
    if (!relayReady || !settings.linkedFriends.length) return;
    const json = JSON.stringify(progressStats({ workouts, settings, activePlan, exercisesById }));
    for (const friend of settings.linkedFriends) {
      const sent = loadLocal<string>(statsKey(friend));
      const share = friend.shareProgress !== false;
      if (share ? sent === json : sent == null) continue;
      writeStats(friend, share ? JSON.parse(json) : null)
        .then(() => saveLocal(statsKey(friend), share ? json : null))
        .catch(() => {}); // tried again next time Home opens
    }
  }, [workouts, settings, activePlan, exercisesById]);
}

// Progress: each friend's slots, read once when the screen opens.
// Returns { [friend id]: what readFriend() returned }.
export function useFriendsOnce(friends: Friend[]) {
  const [reads, setReads] = useState<Record<string, FriendRead | null>>({});
  const ids = friends.map((f) => f.id).join();
  const readAll = useEffectEvent(async () => {
    const all = await Promise.all(friends.map((f) => readFriend(f).catch(() => null)));
    return Object.fromEntries(friends.map((f, i) => [f.id, all[i]]));
  });
  useEffect(() => {
    if (!relayReady || !ids) return;
    let stopped = false;
    readAll().then((r) => !stopped && setReads(r));
    return () => {
      stopped = true;
    };
  }, [ids]);
  return reads;
}
