// Tests for vault.js: recovery codes and locking backups (the relay part is
// tested in relay/src/vault.test.js).

import { describe, it, expect } from 'vitest';
import { newCode, cleanCode, lock, unlock } from './vault.js';

describe('Backup recovery codes', () => {
  it('makes codes of 16 letters and digits in groups of four', () => {
    const code = newCode();
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/);
    expect(newCode()).not.toBe(code);
  });

  it('accepts a code typed any way, and refuses what is not one', () => {
    expect(cleanCode('k7x4 qm2d-9htr b3pz')).toBe('K7X4-QM2D-9HTR-B3PZ');
    expect(cleanCode('K7X4-QM2D-9HTR-B3PO')).toBe('K7X4-QM2D-9HTR-B3P0'); // O read as 0
    expect(cleanCode('K7X4-QM2D-9HTR')).toBe(null);
    expect(cleanCode('K7X4-QM2D-9HTR-B3PU')).toBe(null); // U is never used
  });

  it('locks a backup so only its code opens it', async () => {
    const code = newCode();
    const data = { app: 'workout', workouts: [{ id: 'w1', note: 'Leg day ✓' }] };
    const text = await lock(data, code);
    expect(text).not.toContain('Leg day');
    expect(await unlock(text, code)).toEqual(data);
    await expect(unlock(text, newCode())).rejects.toThrow("doesn't open");
  });
});
