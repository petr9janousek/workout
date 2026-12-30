import { useData } from '../data/DataProvider.tsx';
import { createBackup, saveFile, shareFile, backupName, savesByDownload } from '../data/backup.ts';

// Returns save(how): makes a backup file of everything and keeps it on the
// phone (how 'save': Downloads, or the share sheet on iPhones) or sends it
// somewhere (how 'send': the share sheet), then remembers when. Resolves to a
// message to show, or null if the user cancelled. Call it straight from a tap
// (iPhones need that).
export function useSaveBackup() {
  const { exercises, workouts, plans, settings, actions } = useData();

  return async function save(how: 'save' | 'send' = 'save') {
    try {
      // Built from what's in memory, so the share sheet opens straight after the tap.
      const backup = createBackup({ exercises, workouts, plans, settings });
      const done = how === 'send' ? await shareFile(backup, backupName(), 'Workout backup') : await saveFile(backup, backupName(), 'Workout backup');
      if (!done) return null;
      actions.setSetting('lastBackup', new Date().toISOString());
      return how === 'save' && savesByDownload() ? 'Backup saved to Downloads.' : 'Backup created.';
    } catch (err) {
      return `Backup failed: ${(err as Error).message}`;
    }
  };
}
