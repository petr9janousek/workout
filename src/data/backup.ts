// Backups: all data in one JSON file the user keeps (Files, Google Drive…).

import { migrate, SCHEMA_VERSION } from './migrations.ts';
import { settingsToList } from '../model/settings.ts';
import { DAY } from '../model/calendar.ts';
import type { Exercise, Plan, SettingRow, Settings, Workout } from '../model/types.ts';

export interface Backup {
  app: 'workout';
  version: number;
  exportedAt: string;
  exercises: Exercise[];
  workouts: Workout[];
  plans?: Plan[];
  settings: SettingRow[];
}

// The backup object for { exercises, workouts, plans, settings } (settings as an object).
export function createBackup({ exercises, workouts, plans, settings }: { exercises: Exercise[]; workouts: Workout[]; plans?: Plan[]; settings: Partial<Settings> }): Backup {
  return {
    app: 'workout',
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    exercises,
    workouts,
    plans,
    settings: settingsToList(settings),
  };
}

// What changed since the last automatic backup is judged by this: the
// backup without what changes by itself (when it was made, reminders put off).
const NOT_CHANGES = ['lastBackup', 'autoBackupAt', 'installHintHidden', 'backupReminderHidden'];
export function backupContent(backup: Backup) {
  const { exportedAt, ...rest } = backup; // eslint-disable-line @typescript-eslint/no-unused-vars
  return JSON.stringify({ ...rest, settings: rest.settings.filter((s) => !NOT_CHANGES.includes(s.key)) });
}

// Backup file text → up-to-date data, or an Error if it isn't a backup.
// Older backups are converted by migrate().
export function readBackup(text: string) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a Workout backup.');
  }
  if (data?.app === 'workout' && data.kind === 'plan') {
    throw new Error('This is a plan, not a backup. Import it in Workout → Plans.');
  }
  if (!data || data.app !== 'workout' || !Array.isArray(data.workouts) || !Array.isArray(data.exercises)) {
    throw new Error('This file is not a Workout backup.');
  }
  return migrate(data);
}

// Time for a backup reminder? After 3+ workouts, if there's never been a
// backup or the last one is over two weeks old.
export function backupDue(lastBackup: string | null | undefined, finishedCount: number, now = Date.now()) {
  if (finishedCount < 3) return false;
  return !lastBackup || now - Date.parse(lastBackup) > 14 * DAY;
}

// Keeping a file on the phone (backups, photos): a plain download where that
// lands in Downloads (Android, computers). On iPhones the share sheet instead:
// its "Save to Files" is how files are kept there, and downloads from a home
// screen app don't always work. Resolves to false if the share sheet was
// closed. `name` without the extension. Call it straight from a tap.
export const savesByDownload = () => !/iPhone|iPad|iPod/i.test(navigator.userAgent);

export function saveFile(data: unknown, name: string, title?: string): Promise<boolean> {
  if (!savesByDownload()) return shareFile(data, name, title);
  download(new File([JSON.stringify(data, null, 1)], `${name}.json`, { type: 'application/json' }));
  return Promise.resolve(true);
}

// File names with today's date: workout-backup-2026-12-30.
export const datedName = (name: string) => `${name}-${new Date().toISOString().slice(0, 10)}`;
export const backupName = () => datedName('workout-backup');

// Sending a file somewhere (to a friend, Messenger, mail…): the share sheet
// where available, otherwise a normal download. Resolves to false if the
// user closed the share sheet. Call it straight from a tap: phones only
// allow sharing then.
//
// Shared as .txt: Chrome on Android refuses to share .json files
// ("Permission denied"), but text files are allowed everywhere. The content
// is the same JSON, and restoring accepts both.
export async function shareFile(data: unknown, name: string, title?: string) {
  const text = JSON.stringify(data, null, 1);
  const file = new File([text], `${name}.txt`, { type: 'text/plain' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return true;
    } catch (err) {
      if ((err as Error).name === 'AbortError') return false; // closed the share sheet
      // Sharing refused: fall back to a download below.
    }
  }
  download(new File([text], `${name}.json`, { type: 'application/json' }));
  return true;
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
