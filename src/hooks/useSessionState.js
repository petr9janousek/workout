import { useState } from 'react';

// State that outlives the screen showing it, until the app is closed: whose
// page a workout shows while you look at Progress, a running stopwatch.
// Named by a key; not saved anywhere (that's useRemembered).
//   const [value, setValue] = useSessionState(key, initial);
//   setSessionState(key, value)   from elsewhere, before the screen opens
//   firstTimeThisSession(key)     true once per key: something to do only once
const memory = new Map();

export const setSessionState = (key, value) => memory.set(key, value);

export function firstTimeThisSession(key) {
  if (memory.has(key)) return false;
  memory.set(key, true);
  return true;
}

export function useSessionState(key, initial) {
  const [value, setValue] = useState(() => (memory.has(key) ? memory.get(key) : initial));
  function update(next) {
    memory.set(key, next);
    setValue(next);
  }
  return [value, update];
}
