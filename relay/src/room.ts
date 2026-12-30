// One pair of linked phones: a tiny mailbox with a slot per phone.
//
// Each phone overwrites its own slot with what it wants the other to see
// (its name, the workout in progress, its messages). The text is encrypted
// on the phones; here it's just a string with the time it arrived.
//
//   GET    → { now, slots: { a: { data, at }, b: { data, at } } }
//   PUT    slot, data → { at }
//   DELETE slot       → {}
//
// A phone with the app open also keeps a live connection (index.ts), which
// gets the messages below: everything when it connects, then each change
// and who's connected, so it never has to ask.
//
// storage: a Durable Object's storage, or anything with the same get / put /
// delete / list (the tests use a Map). now: the server's time in ms.

// Durable Object storage, as far as the room uses it (the tests use a Map).
export interface Store {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<unknown>;
  list<T>(options: { prefix: string }): Promise<Map<string, T>>;
}
// What a slot holds: the phone's encrypted text, and when it came.
export interface Box {
  data: string;
  at: number;
}

export const LIMITS = { slots: 8, bytes: 32 * 1024 };
const SLOT = /^[a-z0-9]{1,12}$/;

export class RoomError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function handleRoom(storage: Store, method: string, slot: string | undefined, body: string | null, now: number) {
  if (method === 'GET') return { now, slots: await allSlots(storage) };
  if (!SLOT.test(slot || '')) throw new RoomError(400, 'bad slot');
  if (method === 'DELETE') {
    await storage.delete(`slot:${slot}`);
    return {};
  }
  if (method === 'PUT') {
    if (typeof body !== 'string' || !body) throw new RoomError(400, 'empty');
    if (body.length > LIMITS.bytes) throw new RoomError(413, 'too big');
    const existing = await storage.list({ prefix: 'slot:' });
    if (!existing.has(`slot:${slot}`) && existing.size >= LIMITS.slots) throw new RoomError(409, 'room full');
    await storage.put(`slot:${slot}`, { data: body, at: now });
    return { at: now };
  }
  throw new RoomError(405, 'method not allowed');
}

async function allSlots(storage: Store) {
  const slots: Record<string, Box> = {};
  for (const [key, value] of await storage.list<Box>({ prefix: 'slot:' })) slots[key.slice(5)] = value;
  return slots;
}

// What a live connection gets (as JSON text):
//   on connecting:     { type: 'slots', now, slots, here: [slots connected] }
//   when a slot changes: { type: 'slot', now, slot, box: { data, at } | null }
//   when a phone comes or goes: { type: 'here', now, slot, here: true | false }
export const welcome = async (storage: Store, here: string[], now: number) => JSON.stringify({ type: 'slots', now, slots: await allSlots(storage), here });
export const changed = (slot: string, box: Box | null, now: number) => JSON.stringify({ type: 'slot', now, slot, box });
export const presence = (slot: string, here: boolean, now: number) => JSON.stringify({ type: 'here', now, slot, here });
