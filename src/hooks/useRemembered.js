import { useState } from 'react';
import { loadLocal, saveLocal } from '../data/local.js';

// Like useState, but remembered on this phone between visits (local.js).
// For small conveniences only (e.g. a folded card); real data goes in the database.
export function useRemembered(key, initial) {
  const [value, setValue] = useState(() => loadLocal(key, initial));
  function update(next) {
    setValue(next);
    saveLocal(key, next);
  }
  return [value, update];
}
