import { useEffect, useRef } from 'react';
import { useData } from '../data/DataProvider.tsx';
import { createBackup, backupContent } from '../data/backup.ts';
import { saveCopy } from '../data/vault.ts';
import { relayReady } from '../data/relay.ts';
import { loadLocal, saveLocal } from '../data/local.ts';
import { createStore } from './store.ts';
import type { Actions } from '../data/DataProvider.tsx';
import type { Backup } from '../data/backup.ts';

// Automatic backup (Settings → Backup): with it on (settings.autoBackup holds
// the recovery code), a locked copy goes to the relay a few seconds after
// something changes: a finished workout, a plan, a setting. Not during a
// workout (only once it's finished), and at most once a minute. Mounted once,
// in App.
//   const { saving, error } = useAutoBackupStatus(); // for Settings
//   backUpNow(code, data, actions)                    // turning it on
const WAIT = 5000; // after the last change
const EVERY = 60000; // at most this often
const SENT = 'autoBackup.sent'; // what was last saved (on this phone), so an unchanged app doesn't save again

const status = createStore<{ saving: boolean; error: string | null }>({ saving: false, error: null });
export const useAutoBackupStatus = status.use;

const hash = (text: string) => {
  let h = 2166136261; // FNV-1a: enough to notice a change
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return `${text.length}:${(h >>> 0).toString(36)}`;
};
const markOf = (code: string, backup: Backup) => `${code}|${hash(backupContent(backup))}`;

async function upload(code: string, backup: Backup, actions: Actions) {
  status.set({ saving: true, error: null });
  try {
    await saveCopy('backup', code, backup);
    saveLocal(SENT, markOf(code, backup));
    actions.setSetting('autoBackupAt', new Date().toISOString());
    status.set({ saving: false, error: null });
  } catch (err) {
    status.set({ saving: false, error: (err as Error).message });
  }
}

export const backUpNow = (code: string, data: Parameters<typeof createBackup>[0], actions: Actions) => upload(code, createBackup(data), actions);

export function useAutoBackup() {
  const { exercises, workouts, plans, settings, activeWorkout, actions } = useData();
  const lastTry = useRef(0);
  const code = settings?.autoBackup;

  useEffect(() => {
    if (!code || !relayReady || !workouts || activeWorkout) return undefined;
    const backup = createBackup({ exercises, workouts, plans, settings });
    if (markOf(code, backup) === loadLocal(SENT)) return undefined;
    const timer = setTimeout(() => {
      if (markOf(code, backup) === loadLocal(SENT)) return; // saved meanwhile (turning it on)
      lastTry.current = Date.now();
      upload(code, backup, actions);
    }, Math.max(WAIT, lastTry.current + EVERY - Date.now()));
    return () => clearTimeout(timer);
  }, [code, exercises, workouts, plans, settings, activeWorkout, actions]);
}
