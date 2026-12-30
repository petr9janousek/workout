import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import BackButton from '../../components/ui/BackButton.tsx';
import QrCode from '../../components/ui/QrCode.tsx';
import ScanCode from '../../components/ui/ScanCode.tsx';
import Icon from '../../components/ui/Icon.tsx';
import Segmented from '../../components/ui/Segmented.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { loadLocal, saveLocal } from '../../data/local.ts';
import { newKey, newPairId, readFriend, writeSlot } from '../../data/relay.ts';
import { useFriend } from '../../hooks/useFriend.ts';
import { back, TAB_LABELS } from '../../hooks/useRoute.ts';
import { freeColor, makeLinkCode, newFriend, readLinkCode, slotData } from '../../model/together.ts';
import { DAY } from '../../model/calendar.ts';
import { shareFile } from '../../data/backup.ts';
import NameStep from './NameStep.tsx';
import type { Tab } from '../../hooks/useRoute.ts';
import type { Friend } from '../../model/types.ts';

// Linking a friend for training together on two phones (together.js), once:
// one phone shows its code, the other scans it, and both remember each other.
// (The friends linked so far are in Settings → Friends.)
// #/home/together/link or #/settings/together/link (from: the tab it's in)
export default function LinkFriend({ from = 'home' }: { from?: Tab }) {
  const { settings, actions } = useData();
  const [mode, setMode] = useState<'code' | 'scan'>('code');
  const [linked, setLinked] = useState<Friend | null>(null); // the friend just linked

  function keep(friend: Friend) {
    friend = { ...friend, sentName: settings.name, color: freeColor(settings.linkedFriends) }; // the link sent your name
    actions.setSetting('linkedFriends', [...settings.linkedFriends.filter((f) => f.id !== friend.id), friend]);
    actions.setSetting('togetherWith', friend.id);
    setLinked(friend);
  }

  return (
    <div className="together link-friend">
      <BackButton label={TAB_LABELS[from]} fallback={[from]} />
      <h1>Link a friend</h1>
      <p className="lead">Once, then you start together with one tap, each on your own phone. One of you shows the code, the other scans it.</p>
      <p className="muted small">You also see a few of each other's progress numbers in Progress (this week, streak, records). Each of you can turn that off in Settings → Friends.</p>

      {!settings.name ? (
        <NameStep why="So your friend's phone shows who you are." />
      ) : linked ? (
        <section className="card link-done">
          <span className="link-done-icon"><Icon name="check" size={28} /></span>
          <h2>Linked with {linked.name}</h2>
          <p className="muted small">Next time: Start together, under Start on Home. {linked.name}'s Join button then says “Join {settings.name}”.</p>
          <button className="btn btn-primary btn-wide" onClick={() => back(from)}>Done</button>
        </section>
      ) : (
        <>
          <Segmented
            label="Show or scan"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'code', label: 'My code', icon: 'qr' },
              { value: 'scan', label: 'Scan theirs', icon: 'scan' },
            ]}
          />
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
const WEEK = 7 * DAY;
type Pairing = Pick<Friend, 'pair' | 'key' | 'slot'> & { made: number };
function pendingPairing() {
  const saved = loadLocal<Pairing>(PENDING_KEY);
  return saved && Date.now() - saved.made < WEEK ? saved : null;
}
const setPending = (pairing: Pairing | null) => saveLocal(PENDING_KEY, pairing);

// Home: a code shown earlier that someone has scanned since → linked.
export function useWaitingLink() {
  const { settings, actions } = useData();
  const link = useEffectEvent((pairing: Pairing, name: string) => {
    if (settings.linkedFriends.some((f) => f.id === pairing.pair)) return;
    setPending(null);
    const friend = { ...newFriend({ ...pairing, name }), sentName: settings.name, color: freeColor(settings.linkedFriends) };
    actions.setSetting('linkedFriends', [...settings.linkedFriends, friend]);
    actions.setSetting('togetherWith', pairing.pair);
  });
  useEffect(() => {
    const pairing = pendingPairing();
    if (!pairing) return;
    readFriend(pairing)
      .then((read) => read?.data?.name && link(pairing, read.data.name))
      .catch(() => {});
  }, []);
}

// Your code. The friend's phone writes its name to the pair after scanning,
// and this page notices (useFriend: live).
function MyCode({ name, onLinked }: { name: string; onLinked: (friend: Friend) => void }) {
  const [pairing] = useState<Pairing>(() => pendingPairing() || { pair: newPairId(), key: newKey(), slot: 'a', made: Date.now() });
  const code = useMemo(() => makeLinkCode({ ...pairing, name }), [pairing, name]);
  const { read, offline } = useFriend(pairing);
  const theirName = read?.data?.name;
  const linked = useEffectEvent(() => {
    setPending(null);
    onLinked(newFriend({ ...pairing, name: theirName! }));
  });

  useEffect(() => {
    setPending(pairing);
    writeSlot(pairing, slotData({ name })).catch(() => {});
  }, [pairing, name]);
  useEffect(() => {
    if (theirName) linked();
  }, [theirName]);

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

function ScanTheirs({ name, known, onLinked }: { name: string; known: Friend[]; onLinked: (friend: Friend) => void }) {
  async function receive(data: unknown) {
    const code = readLinkCode(data as Parameters<typeof readLinkCode>[0]);
    if (known.some((f) => f.pair === code.pair)) throw new Error(`You're already linked with ${code.name}.`);
    const friend = newFriend({ ...code, slot: 'b' });
    try {
      await writeSlot(friend, slotData({ name }));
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
