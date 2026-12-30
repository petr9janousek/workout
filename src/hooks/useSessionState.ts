import { useState } from 'react';

// State that outlives the screen showing it, until the app is closed: whose
// page a workout shows while you look at Progress, a running stopwatch.
// Named by a key; not saved anywhere (that's useRemembered).
//   const [value, setValue] = useSessionState(key, initial);
//   setSessionState(key, value)   from elsewhere, before the screen opens
//   firstTimeThisSession(key)     true once per key: something to do only once
const memory = new Map<string, unknown>();

export const setSessionState = (key: string, value: unknown) => memory.set(key, value);

export function firstTimeThisSession(key: string) {
  if (memory.has(key)) return false;
  memory.set(key, true);
  return true;
}

export function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => (memory.has(key) ? (memory.get(key) as T) : initial));
  function update(next: T) {
    memory.set(key, next);
    setValue(next);
  }
  return [value, update] as const;
}
