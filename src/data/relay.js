// Talking to the relay (relay/README.md): each pair of linked phones has a
// room with a slot per phone. A phone overwrites its own slot and reads the
// other one. Everything is encrypted here with the pair's key (AES-GCM),
// so the relay only ever sees random text.
//
//   relayReady                      false when the app has no relay address
//   newPairId(), newKey()           when two phones link (in the QR code)
//   await writeSlot(friend, data)   your slot = data (any JSON)
//   await readFriend(friend)        { data, age, stats, statsAge } of their slots, or null
//   await writeStats(friend, stats) your progress numbers (null: stop sharing them)
//   await removeSlot(friend)        when unlinking
//
// friend: { pair, key, slot } as saved in settings.linkedFriends (together.js).

import { theirSlot } from '../model/together.js';

const RELAY = (import.meta.env.VITE_RELAY_URL || '').replace(/\/$/, '');
export const relayReady = Boolean(RELAY);

const toB64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function fromB64(text) {
  const s = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
const random = (n) => crypto.getRandomValues(new Uint8Array(n));

export const newPairId = () => toB64(random(16));
export const newKey = () => toB64(random(32));

const keys = new Map(); // key text → CryptoKey
function cryptoKey(text) {
  if (!keys.has(text)) keys.set(text, crypto.subtle.importKey('raw', fromB64(text), 'AES-GCM', false, ['encrypt', 'decrypt']));
  return keys.get(text);
}

export async function encrypt(data, key) {
  const iv = random(12);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cryptoKey(key), new TextEncoder().encode(JSON.stringify(data))));
  const out = new Uint8Array(12 + sealed.length);
  out.set(iv);
  out.set(sealed, 12);
  return toB64(out);
}

export async function decrypt(text, key) {
  const bytes = fromB64(text);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12) }, await cryptoKey(key), bytes.subarray(12));
  return JSON.parse(new TextDecoder().decode(plain));
}

async function request(path, options) {
  const res = await fetch(`${RELAY}/v1/pair/${path}`, { cache: 'no-store', ...options });
  if (!res.ok) throw new Error(`The relay said ${res.status}`);
  return res.json();
}

export async function writeSlot(friend, data) {
  await request(`${friend.pair}/${friend.slot}`, { method: 'PUT', body: await encrypt(data, friend.key), headers: { 'Content-Type': 'text/plain' } });
}

// The other phone's slots: what it shares (data) and its progress numbers
// (stats, if it shares them), each with how long ago it was written (ms, by
// the relay's clock, so the phones' clocks don't matter). null: nothing yet.
// What was read last is kept, and the relay sends a slot again only when it
// has changed since (checking every few seconds stays small).
const lastRead = new Map(); // pair → { since, values: { slot: value } }
export async function readFriend(friend) {
  const before = lastRead.get(friend.pair);
  const { now, slots } = await request(before ? `${friend.pair}?since=${before.since}` : friend.pair);
  const values = {};
  let whole = true;
  for (const [slot, box] of Object.entries(slots)) {
    if (box.data) values[slot] = await decrypt(box.data, friend.key);
    else if (before && slot in before.values) values[slot] = before.values[slot];
    else whole = false; // unchanged but never read here: read everything next time
  }
  const newest = Math.max(0, ...Object.values(slots).map((b) => b.at));
  if (whole) lastRead.set(friend.pair, { since: newest, values });
  else lastRead.delete(friend.pair);

  const slot = theirSlot(friend);
  if (!(slot in values)) return null;
  const stats = values[`${slot}p`] ?? null;
  return { data: values[slot], age: now - slots[slot].at, stats, statsAge: stats ? now - slots[`${slot}p`].at : null };
}

export async function writeStats(friend, stats) {
  const path = `${friend.pair}/${friend.slot}p`;
  if (stats) await request(path, { method: 'PUT', body: await encrypt(stats, friend.key), headers: { 'Content-Type': 'text/plain' } });
  else await request(path, { method: 'DELETE' });
}

export async function removeSlot(friend) {
  await request(`${friend.pair}/${friend.slot}`, { method: 'DELETE' });
  await request(`${friend.pair}/${friend.slot}p`, { method: 'DELETE' });
}
