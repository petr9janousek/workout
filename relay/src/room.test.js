import { describe, expect, it } from 'vitest';
import { handleRoom, LIMITS } from './room.js';

// Durable Object storage, as far as the room uses it.
function memory() {
  const map = new Map();
  return {
    async get(k) { return map.get(k); },
    async put(k, v) { map.set(k, v); },
    async delete(k) { map.delete(k); },
    async list({ prefix }) { return new Map([...map].filter(([k]) => k.startsWith(prefix))); },
  };
}

describe('The relay room', () => {
  it('keeps the latest text of each slot, with when it came', async () => {
    const s = memory();
    await handleRoom(s, 'PUT', 'a', 'one', 1000);
    await handleRoom(s, 'PUT', 'a', 'two', 2000);
    await handleRoom(s, 'PUT', 'b', 'hi', 3000);
    expect(await handleRoom(s, 'GET', undefined, null, 4000)).toEqual({
      now: 4000,
      slots: { a: { data: 'two', at: 2000 }, b: { data: 'hi', at: 3000 } },
    });
  });

  it('sends only what changed since the last look', async () => {
    const s = memory();
    await handleRoom(s, 'PUT', 'a', 'old', 1000);
    await handleRoom(s, 'PUT', 'b', 'new', 3000);
    expect((await handleRoom(s, 'GET', undefined, null, 4000, 2000)).slots).toEqual({ a: { at: 1000 }, b: { data: 'new', at: 3000 } });
  });

  it('removes a slot', async () => {
    const s = memory();
    await handleRoom(s, 'PUT', 'a', 'x', 1);
    await handleRoom(s, 'DELETE', 'a', null, 2);
    expect((await handleRoom(s, 'GET', undefined, null, 3)).slots).toEqual({});
  });

  it('says no to bad slots, empty or huge texts, and too many phones', async () => {
    const s = memory();
    await expect(handleRoom(s, 'PUT', 'A/B', 'x', 1)).rejects.toMatchObject({ status: 400 });
    await expect(handleRoom(s, 'PUT', 'a', '', 1)).rejects.toMatchObject({ status: 400 });
    await expect(handleRoom(s, 'PUT', 'a', 'x'.repeat(LIMITS.bytes + 1), 1)).rejects.toMatchObject({ status: 413 });
    for (let i = 0; i < LIMITS.slots; i++) await handleRoom(s, 'PUT', `p${i}`, 'x', 1);
    await expect(handleRoom(s, 'PUT', 'late', 'x', 1)).rejects.toMatchObject({ status: 409 });
    await handleRoom(s, 'PUT', 'p0', 'again', 2); // an existing slot can still change
  });
});
