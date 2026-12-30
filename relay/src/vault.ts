// Backups kept for the phones: one Durable Object ("vault") per recovery code.
//
// A phone with automatic backup on saves a copy of everything after each
// workout, locked on the phone with a key from its recovery code: here it's
// random text with the time it arrived. The vault keeps the newest few, so a
// phone that saved something broken still has the copy before it.
//
// Two kinds:
//   backup  automatic backups: the newest 3, forgotten a year after the last
//   move    moving to a new phone (one copy, forgotten after a day)
//
//   GET          → { now, copies: [{ at, size }] } newest first
//   GET    at    → { data, at }
//   PUT    data  → { at }
//   DELETE       → {}
//
// storage: a Durable Object's storage, or anything with the same get / put /
// delete / list (the tests use a Map). now: the server's time in ms.

import { RoomError } from './room.ts';
import type { Box, Store } from './room.ts';

// (and deleting everything)
export interface VaultStore extends Store {
  deleteAll(): Promise<void>;
}
export type Kind = keyof typeof VAULT;

export const VAULT = {
  backup: { keep: 3, forgetAfter: 400 * 24 * 3600 * 1000 },
  move: { keep: 1, forgetAfter: 24 * 3600 * 1000 },
};
export const VAULT_LIMITS = { bytes: 1500 * 1024, every: 20 * 1000 }; // max size; at most one save per 20 s

const key = (at: number | string) => `copy:${String(at).padStart(15, '0')}`; // sorts by time

async function copies(storage: VaultStore) {
  return [...(await storage.list<Box>({ prefix: 'copy:' })).values()].sort((a, b) => b.at - a.at);
}

export async function handleVault(storage: VaultStore, kind: string, method: string, at: string | null | undefined, body: string | null, now: number) {
  const rules = VAULT[kind as Kind];
  if (!rules) throw new RoomError(404, 'not found');
  if (method === 'GET' && at) {
    const copy = await storage.get(key(at));
    if (!copy) throw new RoomError(404, 'no such copy');
    return copy;
  }
  if (method === 'GET') return { now, copies: (await copies(storage)).map((c) => ({ at: c.at, size: c.data.length })) };
  if (method === 'DELETE') {
    await storage.deleteAll();
    return {};
  }
  if (method === 'PUT') {
    if (typeof body !== 'string' || !body) throw new RoomError(400, 'empty');
    if (body.length > VAULT_LIMITS.bytes) throw new RoomError(413, 'too big');
    const all = await copies(storage);
    if (all[0] && now - all[0].at < VAULT_LIMITS.every) throw new RoomError(429, 'too often');
    await storage.put(key(now), { data: body, at: now });
    for (const old of all.slice(rules.keep - 1)) await storage.delete(key(old.at));
    return { at: now };
  }
  throw new RoomError(405, 'method not allowed');
}
