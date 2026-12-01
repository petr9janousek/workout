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
// A phone with the app open also keeps a live connection (index.js), which
// gets the messages below: everything when it connects, then each change
// and who's connected, so it never has to ask.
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

export async function handleRoom(storage, method, slot, body, now) {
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

async function allSlots(storage) {
  const slots = {};
  for (const [key, value] of await storage.list({ prefix: 'slot:' })) slots[key.slice(5)] = value;
  return slots;
}

// What a live connection gets (as JSON text):
//   on connecting:     { type: 'slots', now, slots, here: [slots connected] }
//   when a slot changes: { type: 'slot', now, slot, box: { data, at } | null }
//   when a phone comes or goes: { type: 'here', now, slot, here: true | false }
export const welcome = async (storage, here, now) => JSON.stringify({ type: 'slots', now, slots: await allSlots(storage), here });
export const changed = (slot, box, now) => JSON.stringify({ type: 'slot', now, slot, box });
export const presence = (slot, here, now) => JSON.stringify({ type: 'here', now, slot, here });
