import { useEffect, useState } from 'react';
import BackButton from '../../components/ui/BackButton.tsx';
import QrCode from '../../components/ui/QrCode.tsx';
import ScanCode from '../../components/ui/ScanCode.tsx';
import { ask } from '../../components/ui/Dialog.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { createBackup, readBackup } from '../../data/backup.ts';
import { newCode, cleanCode, saveCopy, listCopies, openCopy, forget } from '../../data/vault.ts';
import { useAutoBackupStatus, backUpNow } from '../../hooks/useAutoBackup.ts';
import { formatDate, formatTime } from '../../model/format.ts';
import { back } from '../../hooks/useRoute.ts';
import type { FormEvent } from 'react';
import type { Copy, CopyKind } from '../../data/vault.ts';

// Backups on the relay, opened only by a recovery code (data/vault.js). Loaded
// only when Settings → Backup shows them.
//   AutoBackup     the part of Settings → Backup: on / off, the code
//   RestoreScreen  #/settings/restore: a code (typed, filled in, scanned) → a copy → restored
//   MoveScreen     #/settings/move: a one-time code for the new phone to scan

const when = (t: string | number) => {
  const iso = new Date(t).toISOString(); // ISO text or ms
  return `${formatDate(iso)}, ${formatTime(iso)}`;
};
const BACKUP = 'backup'; // QR codes: { kind, v: 1, code }
const MOVE = 'move';
type Found = { kind: CopyKind; code: string; copies: Copy[] };

export function AutoBackup() {
  const data = useData();
  const { settings, actions } = data;
  const status = useAutoBackupStatus();
  const [showCode, setShowCode] = useState(false);
  const code = settings.autoBackup;

  async function turnOn() {
    const fresh = newCode();
    actions.setSetting('autoBackup', fresh);
    setShowCode(true);
    await backUpNow(fresh, data, actions);
  }

  async function turnOff() {
    if (!(await ask('Turn off automatic backup? Its copies online are deleted too. Your data on this phone stays.', { ok: 'Turn off', danger: true }))) return;
    forget(BACKUP, code!).catch(() => {}); // gone in a year anyway if offline now
    actions.setSetting('autoBackup', null);
    actions.setSetting('autoBackupAt', null);
    setShowCode(false);
  }

  if (!code) {
    return (
      <div className="auto-backup">
        <h4>Automatic backup</h4>
        <p className="muted small">After each workout, a locked copy goes online. Only your recovery code opens it: no account, and nobody else can read it.</p>
        <button className="btn btn-secondary btn-wide" onClick={turnOn}>Turn on</button>
      </div>
    );
  }
  return (
    <div className="auto-backup">
      <h4>Automatic backup: on</h4>
      <p className="small">
        {status.saving ? 'Saving…' : settings.autoBackupAt ? `Saved ${when(settings.autoBackupAt)}` : 'Not saved yet'}
        {status.error && !status.saving && <span className="warn-text"> · {status.error}</span>}
      </p>
      {showCode ? (
        <CodePanel code={code} onDone={() => setShowCode(false)} />
      ) : (
        <div className="auto-backup-actions">
          <button className="btn-text small-link" onClick={() => setShowCode(true)}>Show my recovery code</button>
          <button className="btn-text small-link muted" onClick={turnOff}>Turn off</button>
        </div>
      )}
    </div>
  );
}

// The recovery code, and ways to keep it: the phone's passwords, a
// screenshot of the QR code, copying it.
function CodePanel({ code, onDone }: { code: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="code-panel">
      <p className="small">
        <strong>Your recovery code.</strong> Keep it safe: save it to your passwords, take a screenshot, or copy it to a note. On any phone, Settings → Backup → Restore with a code brings
        everything back. Without it, nobody can open the backup.
      </p>
      <p className="recovery-code" aria-label={`Recovery code ${code}`}>{code}</p>
      <QrCode data={{ kind: BACKUP, v: 1, code }} label="Your recovery code as a QR code" />
      {/* Submitting a username + password form is what makes phones offer to save it. */}
      <form className="code-save" method="post" action="about:blank" target="code-sink">
        <input className="visually-hidden" name="username" autoComplete="username" value="Pumpking backup" readOnly tabIndex={-1} aria-hidden="true" />
        <input className="visually-hidden" type="password" name="password" autoComplete="new-password" value={code} readOnly tabIndex={-1} aria-hidden="true" />
        <button className="btn btn-secondary" type="submit">Save password</button>
        <button className="btn btn-secondary" type="button" onClick={copy}>{copied ? 'Copied ✓' : 'Copy'}</button>
      </form>
      <iframe name="code-sink" title="" hidden />
      <button className="btn btn-primary btn-wide" onClick={onDone}>I've kept it</button>
    </div>
  );
}

// Restoring: the code (typed, filled in by the phone's passwords, or
// scanned), then which copy, then everything is replaced.
export function RestoreScreen() {
  const { actions } = useData();
  const [typed, setTyped] = useState('');
  const [scanning, setScanning] = useState(false);
  const [found, setFound] = useState<Found | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function find(kind: CopyKind, code: string) {
    setBusy(true);
    setMessage('');
    try {
      let copies = await listCopies(kind, code);
      if (!copies.length && kind === BACKUP) {
        copies = await listCopies(MOVE, code); // a code from Move to a new phone, typed
        if (copies.length) kind = MOVE;
      }
      if (!copies.length) throw new Error(kind === MOVE ? 'Nothing waiting for this code (it lasts a day). Make a new one on the old phone.' : 'No backup for this code.');
      setFound({ kind, code, copies });
      setPicked(copies[0].at);
      setScanning(false);
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const code = cleanCode(typed);
    if (!code) return setMessage('A recovery code has 16 letters and numbers, like K7X4-QM2D-9HTR-B3PZ.');
    find(BACKUP, code);
  }

  async function scanned(scannedData: unknown) {
    const data = scannedData as { kind?: string; code?: string } | null;
    if ((data?.kind !== BACKUP && data?.kind !== MOVE) || !cleanCode(data.code)) throw new Error("That's not a backup code. On the old phone: Settings → Backup.");
    await find(data.kind, cleanCode(data.code)!);
  }

  async function restore() {
    if (!found) return;
    const copy = found.copies.find((c) => c.at === picked)!;
    if (!(await ask(`Restore the copy from ${when(copy.at)}? Everything currently in the app will be replaced.`, { ok: 'Restore', danger: true }))) return;
    setBusy(true);
    try {
      const data = readBackup(JSON.stringify(await openCopy(found.kind, found.code, copy.at)));
      await actions.restore(data);
      if (found.kind === BACKUP) actions.setSetting('autoBackup', found.code); // goes on backing up there
      else forget(MOVE, found.code).catch(() => {});
      setMessage(`Restored ${data.workouts.length} workouts.`);
      setFound(null);
      setTyped('');
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <BackButton label="Settings" fallback={['settings']} />
      <section className="card">
        <h3>Restore with a code</h3>
        {!found ? (
          <>
            <p className="muted small">Your recovery code from Automatic backup, or the code on your old phone (Settings → Backup → Move to a new phone): type it or scan it.</p>
            <form className="code-form" onSubmit={submit}>
              <input className="visually-hidden" name="username" autoComplete="username" defaultValue="Pumpking backup" tabIndex={-1} aria-hidden="true" />
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                placeholder="XXXX-XXXX-XXXX-XXXX"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                aria-label="Recovery code"
                className="search code-input"
              />
              <button className="btn btn-primary" type="submit" disabled={busy}>Find</button>
            </form>
            {scanning ? (
              <ScanCode onData={scanned} />
            ) : (
              <button className="btn btn-secondary btn-wide" onClick={() => setScanning(true)}>Scan a code</button>
            )}
          </>
        ) : (
          <>
            <p className="muted small">Which copy? The newest is usually right; the older ones are there in case something went wrong.</p>
            <div className="copy-list" role="radiogroup" aria-label="Copies">
              {found.copies.map((c, i) => (
                <label key={c.at} className="copy-row">
                  <input type="radio" name="copy" checked={picked === c.at} onChange={() => setPicked(c.at)} />
                  <span>{when(c.at)}</span>
                  {i === 0 && <span className="badge info">Newest</span>}
                </label>
              ))}
            </div>
            <button className="btn btn-primary btn-wide" onClick={restore} disabled={busy}>Restore</button>
          </>
        )}
        {message && <p className="message">{message}</p>}
      </section>
    </div>
  );
}

// The old phone: everything, locked with a one-time code, for a day; the new
// phone scans it (Restore with a code → Scan a code).
export function MoveScreen() {
  const data = useData();
  const [code, setCode] = useState<string | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    const fresh = newCode();
    saveCopy(MOVE, fresh, createBackup(data))
      .then(() => setCode(fresh))
      .catch((err: Error) => setProblem(err.message));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <BackButton label="Settings" fallback={['settings']} />
      <section className="card qr-card">
        <h3>Move to a new phone</h3>
        {problem ? (
          <p className="message">{problem}</p>
        ) : !code ? (
          <p className="link-waiting">
            <span className="spinner" aria-hidden="true" />
            Getting it ready…
          </p>
        ) : (
          <>
            <QrCode data={{ kind: MOVE, v: 1, code }} label="Code for the new phone" />
            <p className="recovery-code small-code">{code}</p>
            <p className="muted small center">
              On the new phone: open the app → Settings → Backup → Restore with a code → Scan a code. It works for a day, then it's deleted.
            </p>
          </>
        )}
        <button className="btn btn-secondary btn-wide" onClick={() => back('settings')}>Done</button>
      </section>
    </div>
  );
}
