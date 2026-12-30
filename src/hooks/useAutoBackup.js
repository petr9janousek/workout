import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useData } from '../data/DataProvider.jsx';
import { createBackup, backupContent } from '../data/backup.js';
import { saveCopy } from '../data/vault.js';
import { relayReady } from '../data/relay.js';

// Automatic backup (Settings → Backup): with it on (settings.autoBackup holds
// the recovery code), a locked copy goes to the relay a few seconds after
// something changes: a finished workout, a plan, a setting. Not during a
// workout (only once it's finished), and at most once a minute. Mounted once,
// in App.
//   const status = useAutoBackupStatus(); // { saving, error } for Settings
const WAIT = 5000; // after the last change
const EVERY = 60000; // at most this often
const SENT = 'autoBackup.sent'; // what was last saved (localStorage), so an unchanged app doesn't save again

let status = { saving: false, error: null };
const listeners = new Set();
function setStatus(next) {
  status = { ...status, ...next };
  listeners.forEach((l) => l());
}
export const useAutoBackupStatus = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => status,
  );

const hash = (text) => {
  let h = 2166136261; // FNV-1a: enough to notice a change
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return `${text.length}:${(h >>> 0).toString(36)}`;
};
const sent = () => {
  try {
    return localStorage.getItem(SENT);
  } catch {
    return null;
  }
};

export function useAutoBackup() {
  const { exercises, workouts, plans, settings, activeWorkout, actions } = useData();
  const lastTry = useRef(0);
  const code = settings?.autoBackup;

  useEffect(() => {
    if (!code || !relayReady || !workouts || activeWorkout) return undefined;
    const backup = createBackup({ exercises, workouts, plans, settings });
    const mark = `${code}|${hash(backupContent(backup))}`;
    if (mark === sent()) return undefined;
    const wait = Math.max(WAIT, lastTry.current + EVERY - Date.now());
    const timer = setTimeout(async () => {
      if (mark === sent()) return; // saved meanwhile (turning it on)
      lastTry.current = Date.now();
      setStatus({ saving: true });
      try {
        await saveCopy('backup', code, backup);
        try {
          localStorage.setItem(SENT, mark);
        } catch {
          // without it, it just saves again next time
        }
        actions.setSetting('autoBackupAt', new Date().toISOString());
        setStatus({ saving: false, error: null });
      } catch (err) {
        setStatus({ saving: false, error: err.message });
      }
    }, wait);
    return () => clearTimeout(timer);
  }, [code, exercises, workouts, plans, settings, activeWorkout, actions]);
}

// Right away (turning it on): the first copy, and whether it worked.
export async function backUpNow(code, data, actions) {
  setStatus({ saving: true });
  try {
    const backup = createBackup(data);
    await saveCopy('backup', code, backup);
    try {
      localStorage.setItem(SENT, `${code}|${hash(backupContent(backup))}`);
    } catch {
      // fine
    }
    actions.setSetting('autoBackupAt', new Date().toISOString());
    setStatus({ saving: false, error: null });
  } catch (err) {
    setStatus({ saving: false, error: err.message });
  }
}
