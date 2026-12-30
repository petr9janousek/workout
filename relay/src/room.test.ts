import { describe, expect, it } from 'vitest';
import { changed, handleRoom, LIMITS, presence, welcome } from './room.ts';

// Durable Object storage, as far as the room uses it.
function memory() {
  const map = new Map<string, unknown>();
  return {
    async get<T>(k: string) { return map.get(k) as T; },
    async put(k: string, v: unknown) { map.set(k, v); },
    async delete(k: string) { map.delete(k); },
    async list<T>({ prefix }: { prefix: string }) { return new Map([...map].filter(([k]) => k.startsWith(prefix))) as Map<string, T>; },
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

  it('tells a live connection everything first, then each change and who comes and goes', async () => {
    const s = memory();
    await handleRoom(s, 'PUT', 'a', 'hi', 1000);
    expect(JSON.parse(await welcome(s, ['a'], 2000))).toEqual({ type: 'slots', now: 2000, slots: { a: { data: 'hi', at: 1000 } }, here: ['a'] });
    expect(JSON.parse(changed('b', { data: 'yo', at: 3000 }, 3000))).toEqual({ type: 'slot', now: 3000, slot: 'b', box: { data: 'yo', at: 3000 } });
    expect(JSON.parse(presence('b', false, 4000))).toEqual({ type: 'here', now: 4000, slot: 'b', here: false });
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
