import { useEffect, useRef } from 'react';
import { createStore } from '../../hooks/store.ts';

// The app's own yes/no question and notice, in place of the browser's
// confirm() and alert(). iPhones' Safari sometimes stops showing those (after
// going back and forth in the app's history): confirm() then answers "no" at
// once without showing anything, so e.g. Finish workout did nothing.
//   if (!(await ask('Delete this workout permanently?', { ok: 'Delete', danger: true }))) return;
//   await tell('Finish or discard the workout in progress first.');
// One at a time; <DialogHost /> (in App.jsx) shows it.

interface Question {
  message: string;
  ok: string;
  cancel: string | null; // null: a notice, OK only
  danger: boolean;
  resolve: (yes: boolean) => void;
}
const open = createStore<Question | null>(null);

export function ask(message: string, { ok = 'OK', cancel = 'Cancel' as string | null, danger = false } = {}) {
  open.get()?.resolve(false); // a newer question replaces an open one
  return new Promise<boolean>((resolve) => open.set({ message, ok, cancel, danger, resolve }));
}

export function tell(message: string) {
  return ask(message, { cancel: null });
}

export function DialogHost() {
  const dialog = open.use();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), [dialog]); // for screen readers and keyboards, without a ring on a button
  if (!dialog) return null;
  const answer = (yes: boolean) => {
    open.set(null);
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
