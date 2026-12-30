// Talking to the relay (relay/README.md): each pair of linked phones has a
// room with a slot per phone. A phone overwrites its own slot and reads the
// other one. Everything is encrypted here with the pair's key (AES-GCM),
// so the relay only ever sees random text.
//
//   relayReady                      false when the app has no relay address
//   newPairId(), newKey()           when two phones link (in the QR code)
//   await writeSlot(friend, data)   your slot = data (any JSON)
//   await readFriend(friend)        { data, age, stats, statsAge } of their slots, or null
//   connectFriend(friend, on)       the same, live: as it changes (see below)
//   await writeStats(friend, stats) your progress numbers (null: stop sharing them)
//   await removeSlot(friend)        when unlinking
//
// friend: { pair, key, slot } as saved in settings.linkedFriends (together.js).

import { theirSlot } from '../model/together.ts';
import type { SlotData } from '../model/together.ts';
import type { Friend, ProgressStats } from '../model/types.ts';

type Link = Pick<Friend, 'pair' | 'key' | 'slot'>;
// A slot as the relay keeps it: locked text, and when it was written (its clock).
type Box = { data: string; at: number };
type Opened<T> = { value: T; at: number };
type Boxes = Record<string, Opened<unknown>>;
// What the other phone shares (from another version of the app, perhaps: hence Partial).
export interface FriendRead {
  data: Partial<SlotData>;
  age: number;
  stats: ProgressStats | null;
  statsAge: number | null;
}

const RELAY = (import.meta.env.VITE_RELAY_URL || '').replace(/\/$/, '');
export const relayReady = Boolean(RELAY);

const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function fromB64(text: string) {
  const s = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export const newPairId = () => toB64(random(16));
export const newKey = () => toB64(random(32));

const keys = new Map<string, Promise<CryptoKey>>(); // key text → CryptoKey
function cryptoKey(text: string) {
  if (!keys.has(text)) keys.set(text, crypto.subtle.importKey('raw', fromB64(text), 'AES-GCM', false, ['encrypt', 'decrypt']));
  return keys.get(text)!;
}

async function encrypt(data: unknown, key: string) {
  const iv = random(12);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cryptoKey(key), new TextEncoder().encode(JSON.stringify(data))));
  const out = new Uint8Array(12 + sealed.length);
  out.set(iv);
  out.set(sealed, 12);
  return toB64(out);
}

async function decrypt(text: string, key: string): Promise<unknown> {
  const bytes = fromB64(text);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12) }, await cryptoKey(key), bytes.subarray(12));
  return JSON.parse(new TextDecoder().decode(plain));
}

async function request(path: string, options?: RequestInit) {
  const res = await fetch(`${RELAY}/v1/pair/${path}`, { cache: 'no-store', ...options });
  if (!res.ok) throw new Error(`The relay said ${res.status}`);
  return res.json();
}

// Your slots in the pair's room: what you share, and your progress numbers.
const slotPath = (friend: Link) => `${friend.pair}/${friend.slot}`;
const statsPath = (friend: Link) => `${friend.pair}/${friend.slot}p`;
const put = async (path: string, value: unknown, key: string) => request(path, { method: 'PUT', body: await encrypt(value, key), headers: { 'Content-Type': 'text/plain' } });
const drop = (path: string) => request(path, { method: 'DELETE' });

export const writeSlot = (friend: Link, data: SlotData) => put(slotPath(friend), data, friend.key);

// The other phone's slots: what it shares (data) and its progress numbers
// (stats, if it shares them), each with how long ago it was written (ms, by
// the relay's clock, so the phones' clocks don't matter). null: nothing yet.
function view(friend: Link, boxes: Boxes, now: number): FriendRead | null {
  const slot = theirSlot(friend);
  const live = boxes[slot];
  if (!live) return null;
  const stats = boxes[`${slot}p`];
  return { data: live.value as Partial<SlotData>, age: now - live.at, stats: (stats?.value as ProgressStats) ?? null, statsAge: stats ? now - stats.at : null };
}
const opened = async (friend: Link, box: Box): Promise<Opened<unknown>> => ({ value: await decrypt(box.data, friend.key), at: box.at });
const theirs = (friend: Link, slot: string) => slot === theirSlot(friend) || slot === `${theirSlot(friend)}p`;

export async function readFriend(friend: Link) {
  const { now, slots }: { now: number; slots: Record<string, Box> } = await request(friend.pair);
  const boxes: Boxes = {};
  for (const [slot, box] of Object.entries(slots)) if (theirs(friend, slot)) boxes[slot] = await opened(friend, box);
  return view(friend, boxes, now);
}

// A live connection to the pair's room: the relay sends the friend's slots
// when it opens and again each time they change, and says whether their
// phone is connected right now (has the app open). Nothing is asked for.
//   on: { read(what readFriend returns), here(true | false), closed() }
//   returns { close() }; closed() is called only when it drops by itself
export interface Live {
  read: (read: FriendRead | null) => void;
  here: (here: boolean) => void;
  closed: () => void;
}
export function connectFriend(friend: Link, on: Live) {
  const ws = new WebSocket(`${RELAY.replace(/^http/, 'ws')}/v1/pair/${friend.pair}/live/${friend.slot}`);
  const boxes: Boxes = {};
  let offset = 0; // the relay's clock minus this phone's
  let queue = Promise.resolve(); // messages in order, though opening them takes a moment
  const show = () => on.read(view(friend, boxes, Date.now() + offset));

  async function handle(message: string) {
    if (message === 'pong') return;
    const m = JSON.parse(message);
    offset = m.now - Date.now();
    if (m.type === 'slots') {
      for (const [slot, box] of Object.entries<Box>(m.slots)) if (theirs(friend, slot)) boxes[slot] = await opened(friend, box);
      on.here(m.here.includes(theirSlot(friend)));
      show();
    } else if (m.type === 'slot' && theirs(friend, m.slot)) {
      if (m.box) boxes[m.slot] = await opened(friend, m.box);
      else delete boxes[m.slot];
      show();
    } else if (m.type === 'here' && m.slot === theirSlot(friend)) on.here(m.here);
  }

  ws.onmessage = (e) => {
    queue = queue.then(() => handle(e.data)).catch(() => {});
  };
  const ping = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('ping'), 30000); // keeps it open
  ws.onclose = () => {
    clearInterval(ping);
    on.closed();
  };
  return {
    close() {
      clearInterval(ping);
      ws.onclose = null;
      ws.close();
    },
  };
}

export const writeStats = (friend: Link, stats: ProgressStats | null) => (stats ? put(statsPath(friend), stats, friend.key) : drop(statsPath(friend)));

export async function removeSlot(friend: Link) {
  await drop(slotPath(friend));
  await drop(statsPath(friend));
}
