import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useData } from '../../data/DataProvider.jsx';
import { readBackup, saveFile, savesByDownload } from '../../data/backup.js';
import { usePhotoCount, loadPhotos, photosFile, restorePhotos } from '../../data/photos.js';
import { useSaveBackup } from '../../hooks/useSaveBackup.js';
import { isStoragePersisted } from '../../data/db.js';
import { formatDate } from '../../model/format.js';
import { ask } from '../../components/ui/Dialog.jsx';
import { relayReady } from '../../data/relay.js';
import { go } from '../../hooks/useRoute.js';

const AutoBackup = lazy(() => import('./BackupOnline.jsx').then((m) => ({ default: m.AutoBackup })));

// Save all data to a file, or restore from one. With the relay: automatic
// backup, restoring with a recovery code, moving to a new phone (BackupOnline).
// Progress photos have a file of their own (big; restoring it adds them, it
// doesn't replace anything).
export default function BackupSettings() {
  const { settings, actions } = useData();
  const saveBackup = useSaveBackup();
  const [message, setMessage] = useState('');
  const [persisted, setPersisted] = useState(null);
  const fileInput = useRef(null);
  const photoInput = useRef(null);
  const photoCount = usePhotoCount();

  useEffect(() => {
    isStoragePersisted().then(setPersisted);
  }, []);

  async function save(how) {
    const result = await saveBackup(how);
    if (result) setMessage(result);
  }

  async function restore(event) {
    const file = event.target.files[0];
    event.target.value = ''; // so choosing the same file again still works
    if (!file) return;
    try {
      const data = readBackup(await file.text());
      if (!(await ask(`Restore ${data.workouts.length} workouts from this backup? Everything currently in the app will be replaced.`, { ok: 'Restore', danger: true }))) return;
      await actions.restore(data);
      setMessage('Backup restored.');
    } catch (err) {
      setMessage(`Could not restore: ${err.message}`);
    }
  }

  async function savePhotos() {
    const date = new Date().toISOString().slice(0, 10);
    await saveFile(await photosFile(await loadPhotos()), `workout-photos-${date}`, 'Progress photos');
  }

  async function restoreMorePhotos(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      const added = await restorePhotos(await file.text());
      setMessage(added ? `${added} photo${added === 1 ? '' : 's'} added.` : 'These photos are already here.');
    } catch (err) {
      setMessage(`Could not restore: ${err.message}`);
    }
  }

  return (
    <section className="card">
      <h3>Backup</h3>
      <p className="muted small">
        Your workouts live only on this phone, and removing the app's icon deletes them. Now and then, save a backup{' '}
        {savesByDownload() ? 'file (it goes to Downloads)' : <>to <strong>Files or iCloud Drive</strong></>}.
      </p>
      <p className="small backup-status">
        Last backup: {settings.lastBackup ? formatDate(settings.lastBackup) : 'never'}
        {persisted != null && (
          <>
            <br />
            Storage: {persisted ? 'protected ✓' : 'not protected (install the app)'}
          </>
        )}
      </p>
      <div className="actions">
        <button className="btn btn-primary btn-wide" onClick={() => save('save')}>Save backup</button>
        <button className="btn btn-secondary btn-wide" onClick={() => fileInput.current.click()}>Restore from backup</button>
      </div>
      {savesByDownload() && (
        <button className="btn-text small-link backup-send" onClick={() => save('send')}>
          Or send it somewhere (Drive, mail…)
        </button>
      )}

      {relayReady && (
        <>
          <Suspense fallback={null}>
            <AutoBackup />
          </Suspense>
          <div className="actions">
            <button className="btn btn-secondary btn-wide" onClick={() => go('settings', 'restore')}>Restore with a code</button>
            <button className="btn btn-secondary btn-wide" onClick={() => go('settings', 'move')}>Move to a new phone</button>
          </div>
        </>
      )}
      <input ref={fileInput} type="file" accept="application/json,.json,text/plain,.txt" hidden onChange={restore} />

      <h4 className="backup-photos-title">Progress photos</h4>
      <p className="muted small">
        Not in the backup above, they're big. {photoCount ? `${photoCount} on this phone.` : 'None on this phone.'}
      </p>
      <div className="actions">
        {photoCount > 0 && <button className="btn btn-secondary btn-wide" onClick={savePhotos}>Save photos</button>}
        <button className="btn btn-secondary btn-wide" onClick={() => photoInput.current.click()}>Restore photos</button>
      </div>
      <input ref={photoInput} type="file" accept="application/json,.json,text/plain,.txt" hidden onChange={restoreMorePhotos} />
      {message && <p className="message">{message}</p>}

    </section>
  );
}
