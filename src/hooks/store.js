import { useSyncExternalStore } from 'react';

// A value kept outside React that screens follow: whoever shows it updates
// when it changes. For things that aren't app data (that's DataProvider):
// the open dialog, the photos, the automatic backup's status.
//   const dialog = createStore(null);
//   dialog.get()   dialog.set(value)   dialog.set((old) => new)
//   const value = dialog.use();   // in a component
export function createStore(initial) {
  let value = initial;
  const listeners = new Set();
  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return {
    get: () => value,
    set(next) {
      value = typeof next === 'function' ? next(value) : next;
      listeners.forEach((l) => l());
    },
    use: () => useSyncExternalStore(subscribe, () => value),
  };
}
