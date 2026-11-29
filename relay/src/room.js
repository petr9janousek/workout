// One pair of linked phones: a tiny mailbox with a slot per phone.
//
// Each phone overwrites its own slot with what it wants the other to see
// (its name, the workout in progress, an emoji). The text is encrypted on
// the phones; here it's just a string with the time it arrived.
//
//   GET    → { now, slots: { a: { data, at }, b: { data, at } } }
//            since (ms): a slot not written after it comes as { at } only,
//            so a phone checking every few seconds only downloads changes
//   PUT    slot, data → { at }
//   DELETE slot       → {}
//
// storage: a Durable Object's storage, or anything with the same get / put /
// delete / list (the tests use a Map). now: the server's time in ms.

export const LIMITS = { slots: 8, bytes: 32 * 1024 };
const SLOT = /^[a-z0-9]{1,12}$/;

export class RoomError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function handleRoom(storage, method, slot, body, now, since = 0) {
  if (method === 'GET') {
    const slots = {};
    for (const [key, value] of await storage.list({ prefix: 'slot:' })) slots[key.slice(5)] = value.at > since ? value : { at: value.at };
    return { now, slots };
  }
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
