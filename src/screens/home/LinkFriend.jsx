import { useEffect, useMemo, useState } from 'react';
import BackButton from '../../components/ui/BackButton.jsx';
import QrCode from '../../components/ui/QrCode.jsx';
import ScanCode from '../../components/ui/ScanCode.jsx';
import Icon from '../../components/ui/Icon.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { newKey, newPairId, readFriend, writeSlot } from '../../data/relay.js';
import { back } from '../../hooks/useRoute.js';
import { freeColor, makeLinkCode, newFriend, readLinkCode, slotData } from '../../model/together.js';
import { shareFile } from '../../data/backup.js';

// Linking a friend for training together on two phones (together.js), once:
// one phone shows its code, the other scans it, and both remember each other.
// (The friends linked so far are on the Friends page.)
// #/home/together/link
export default function LinkFriend() {
  const { settings, actions } = useData();
  const [mode, setMode] = useState('code'); // 'code' | 'scan'
  const [linked, setLinked] = useState(null); // the friend just linked
  const [name, setName] = useState(settings.name);

  function keep(friend) {
    friend = { ...friend, sentName: settings.name, color: freeColor(settings.linkedFriends) }; // the link sent your name
    actions.setSetting('linkedFriends', [...settings.linkedFriends.filter((f) => f.id !== friend.id), friend]);
    actions.setSetting('togetherWith', friend.id);
    setLinked(friend);
  }

  return (
    <div className="together link-friend">
      <BackButton label="Home" fallback={['home']} />
      <h1>Link a friend</h1>
      <p className="lead">Once, then you start together with one tap, each on your own phone. One of you shows the code, the other scans it.</p>
      <p className="muted small">You also see a few of each other's progress numbers in Progress (this week, streak, records). Each of you can turn that off in Friends.</p>

      {!settings.name ? (
        <section className="card welcome-step">
          <h3>Your name first</h3>
          <p className="muted small">So your friend's phone shows who you are. You only do this once.</p>
          <input className="search" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name or nickname" aria-label="Your name" />
          <button className="btn btn-primary btn-wide" disabled={!name.trim()} onClick={() => actions.setSetting('name', name.trim())}>
            Continue
          </button>
        </section>
      ) : linked ? (
        <section className="card link-done">
          <span className="link-done-icon"><Icon name="check" size={28} /></span>
          <h2>Linked with {linked.name}</h2>
          <p className="muted small">Next time: Start together, under Start on Home. {linked.name}'s Join button then says “Join {settings.name}”.</p>
          <button className="btn btn-primary btn-wide" onClick={() => back('home')}>Done</button>
        </section>
      ) : (
        <>
          <div className="segmented" role="group" aria-label="Show or scan">
            <button aria-pressed={mode === 'code'} onClick={() => setMode('code')}><Icon name="qr" size={18} /> My code</button>
            <button aria-pressed={mode === 'scan'} onClick={() => setMode('scan')}><Icon name="scan" size={18} /> Scan theirs</button>
          </div>
          {mode === 'code' ? <MyCode name={settings.name} onLinked={keep} /> : <ScanTheirs name={settings.name} known={settings.linkedFriends} onLinked={keep} />}
        </>
      )}

    </div>
  );
}

// Your code's pair is kept on this phone until someone links with it (for a
// week), so the same code still works if you leave this page first, or sent
// it as a file: Home finishes the link later (useWaitingLink).
const PENDING_KEY = 'together.pending';
const WEEK = 7 * 24 * 3600 * 1000;
function pendingPairing() {
  try {
    const saved = JSON.parse(localStorage.getItem(PENDING_KEY));
    if (saved && Date.now() - saved.made < WEEK) return saved;
  } catch {
    // nothing saved, or no storage
  }
  return null;
}
function setPending(pairing) {
  try {
    if (pairing) localStorage.setItem(PENDING_KEY, JSON.stringify(pairing));
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    // no storage: the code works only while its page is open
  }
}

// Home: a code shown earlier that someone has scanned since → linked.
export function useWaitingLink() {
  const { settings, actions } = useData();
  useEffect(() => {
    const pairing = pendingPairing();
    if (!pairing) return;
    readFriend(pairing)
      .then((read) => {
        if (!read?.data?.name || settings.linkedFriends.some((f) => f.id === pairing.pair)) return;
        setPending(null);
        const friend = { ...newFriend({ ...pairing, name: read.data.name }), sentName: settings.name, color: freeColor(settings.linkedFriends) };
        actions.setSetting('linkedFriends', [...settings.linkedFriends, friend]);
        actions.setSetting('togetherWith', pairing.pair);
      })
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

// Your code. The friend's phone writes its name to the pair after scanning,
// and this page notices (every 2 s).
function MyCode({ name, onLinked }) {
  const pairing = useMemo(() => {
    const p = pendingPairing() || { pair: newPairId(), key: newKey(), slot: 'a', made: Date.now() };
    setPending(p);
    return p;
  }, []);
  const code = useMemo(() => makeLinkCode({ ...pairing, name }), [pairing, name]);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let stopped = false;
    let timer = null;
    writeSlot(pairing, slotData({ name, exercisesById: new Map() })).catch(() => {});
    async function look() {
      try {
        const read = await readFriend(pairing);
        setOffline(false);
        if (read?.data?.name && !stopped) {
          setPending(null);
          return onLinked(newFriend({ ...pairing, name: read.data.name }));
        }
      } catch {
        setOffline(true);
      }
      if (!stopped) timer = setTimeout(look, 2000);
    }
    look();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [pairing]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="card qr-card">
      <QrCode data={code} label="Your code for linking" />
      <p className="link-waiting">
        <span className="spinner" aria-hidden="true" />
        {offline ? 'No connection. Waiting for the internet…' : 'Waiting for them to scan it…'}
      </p>
      <p className="muted small center">On their phone: Train together → Link a friend → Scan theirs.</p>
      <button className="btn-text small-link center-link" onClick={() => shareFile({ app: 'workout', ...code }, 'workout-link', 'Link with me')}>
        Not together? Send it as a file
      </button>
    </section>
  );
}

function ScanTheirs({ name, known, onLinked }) {
  async function receive(data) {
    const code = readLinkCode(data);
    if (known.some((f) => f.pair === code.pair)) throw new Error(`You're already linked with ${code.name}.`);
    const friend = newFriend({ ...code, slot: 'b' });
    try {
      await writeSlot(friend, slotData({ name, exercisesById: new Map() }));
    } catch {
      throw new Error('No connection, so the link didn’t go through. Check the internet and scan again.');
    }
    onLinked(friend);
  }
  return (
    <>
      <p className="muted small center">Point the camera at the code on their phone.</p>
      <ScanCode onData={receive} />
    </>
  );
}
