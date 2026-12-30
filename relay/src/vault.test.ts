import { describe, expect, it } from 'vitest';
import { handleVault, VAULT_LIMITS } from './vault.ts';
import type { VaultStore } from './vault.ts';

// Durable Object storage, as far as the vault uses it.
function memory() {
  const map = new Map<string, unknown>();
  return {
    async get<T>(k: string) { return map.get(k) as T; },
    async put(k: string, v: unknown) { map.set(k, v); },
    async delete(k: string) { map.delete(k); },
    async deleteAll() { map.clear(); },
    async list<T>({ prefix }: { prefix: string }) { return new Map([...map].filter(([k]) => k.startsWith(prefix))) as Map<string, T>; },
  };
}
const minute = 60 * 1000;
// The list of copies (GET without a time).
const copiesOf = async (s: VaultStore, kind: string, now: number) =>
  ((await handleVault(s, kind, 'GET', null, null, now)) as { copies: { at: number; size: number }[] }).copies;

describe('The relay vault (backups)', () => {
  it('keeps the newest 3 backups, newest first', async () => {
    const s = memory();
    for (let i = 1; i <= 4; i++) await handleVault(s, 'backup', 'PUT', null, `copy ${i}`, i * minute);
    const copies = await copiesOf(s, 'backup', 5 * minute);
    expect(copies.map((c) => c.at)).toEqual([4, 3, 2].map((i) => i * minute));
    expect(await handleVault(s, 'backup', 'GET', String(3 * minute), null, 5 * minute)).toEqual({ data: 'copy 3', at: 3 * minute });
  });

  it('keeps one copy for moving to a new phone', async () => {
    const s = memory();
    await handleVault(s, 'move', 'PUT', null, 'old', minute);
    await handleVault(s, 'move', 'PUT', null, 'new', 2 * minute);
    expect(await copiesOf(s, 'move', 3 * minute)).toEqual([{ at: 2 * minute, size: 3 }]);
  });

  it('refuses saving too often, too big, and copies that are not there', async () => {
    const s = memory();
    await handleVault(s, 'backup', 'PUT', null, 'one', minute);
    await expect(handleVault(s, 'backup', 'PUT', null, 'two', minute + 5000)).rejects.toMatchObject({ status: 429 });
    await expect(handleVault(s, 'backup', 'PUT', null, 'x'.repeat(VAULT_LIMITS.bytes + 1), 9 * minute)).rejects.toMatchObject({ status: 413 });
    await expect(handleVault(s, 'backup', 'GET', '123', null, 9 * minute)).rejects.toMatchObject({ status: 404 });
    await expect(handleVault(s, 'nope', 'GET', null, null, 9 * minute)).rejects.toMatchObject({ status: 404 });
  });

  it('forgets everything when asked', async () => {
    const s = memory();
    await handleVault(s, 'backup', 'PUT', null, 'one', minute);
    await handleVault(s, 'backup', 'DELETE', null, null, 2 * minute);
    expect(await copiesOf(s, 'backup', 3 * minute)).toEqual([]);
  });
});
