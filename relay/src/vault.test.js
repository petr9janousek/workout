import { describe, expect, it } from 'vitest';
import { handleVault, VAULT_LIMITS } from './vault.js';

// Durable Object storage, as far as the vault uses it.
function memory() {
  const map = new Map();
  return {
    async get(k) { return map.get(k); },
    async put(k, v) { map.set(k, v); },
    async delete(k) { map.delete(k); },
    async deleteAll() { map.clear(); },
    async list({ prefix }) { return new Map([...map].filter(([k]) => k.startsWith(prefix))); },
  };
}
const minute = 60 * 1000;

describe('The relay vault (backups)', () => {
  it('keeps the newest 3 backups, newest first', async () => {
    const s = memory();
    for (let i = 1; i <= 4; i++) await handleVault(s, 'backup', 'PUT', null, `copy ${i}`, i * minute);
    const { copies } = await handleVault(s, 'backup', 'GET', null, null, 5 * minute);
    expect(copies.map((c) => c.at)).toEqual([4, 3, 2].map((i) => i * minute));
    expect(await handleVault(s, 'backup', 'GET', String(3 * minute), null, 5 * minute)).toEqual({ data: 'copy 3', at: 3 * minute });
  });

  it('keeps one copy for moving to a new phone', async () => {
    const s = memory();
    await handleVault(s, 'move', 'PUT', null, 'old', minute);
    await handleVault(s, 'move', 'PUT', null, 'new', 2 * minute);
    expect((await handleVault(s, 'move', 'GET', null, null, 3 * minute)).copies).toEqual([{ at: 2 * minute, size: 3 }]);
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
    expect((await handleVault(s, 'backup', 'GET', null, null, 3 * minute)).copies).toEqual([]);
  });
});
