import { useState } from 'react';
import { loadLocal, saveLocal } from '../data/local.ts';

// Like useState, but remembered on this phone between visits (local.ts).
// For small conveniences only (e.g. a folded card); real data goes in the database.
export function useRemembered<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => loadLocal(key, initial));
  function update(next: T) {
    setValue(next);
    saveLocal(key, next);
  }
  return [value, update] as const;
}
