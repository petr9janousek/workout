import { useEffect, useRef, useSyncExternalStore } from 'react';

// The app's own yes/no question and notice, in place of the browser's
// confirm() and alert(). iPhones' Safari sometimes stops showing those (after
// going back and forth in the app's history): confirm() then answers "no" at
// once without showing anything, so e.g. Finish workout did nothing.
//   if (!(await ask('Delete this workout permanently?', { ok: 'Delete', danger: true }))) return;
//   await tell('Finish or discard the workout in progress first.');
// One at a time; <DialogHost /> (in App.jsx) shows it.

let current = null; // { message, ok, cancel, danger, resolve }
const listeners = new Set();
const set = (next) => {
  current = next;
  listeners.forEach((l) => l());
};

export function ask(message, { ok = 'OK', cancel = 'Cancel', danger = false } = {}) {
  current?.resolve(false); // a newer question replaces an open one
  return new Promise((resolve) => set({ message, ok, cancel, danger, resolve }));
}

export function tell(message) {
  return ask(message, { cancel: null });
}

export function DialogHost() {
  const dialog = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => current,
  );
  const box = useRef(null);
  useEffect(() => box.current?.focus(), [dialog]); // for screen readers and keyboards, without a ring on a button
  if (!dialog) return null;
  const answer = (yes) => {
    set(null);
    dialog.resolve(yes);
  };
  return (
    <div className="dialog-backdrop" onClick={() => answer(false)}>
      <div ref={box} tabIndex={-1} className="dialog card" role="alertdialog" aria-modal="true" aria-label={dialog.message} onClick={(e) => e.stopPropagation()}>
        <p>{dialog.message}</p>
        <div className="dialog-buttons">
          {dialog.cancel && (
            <button className="btn btn-secondary" onClick={() => answer(false)}>
              {dialog.cancel}
            </button>
          )}
          <button className={dialog.danger ? 'btn btn-danger' : 'btn btn-primary'} onClick={() => answer(true)}>
            {dialog.ok}
          </button>
        </div>
      </div>
    </div>
  );
}
