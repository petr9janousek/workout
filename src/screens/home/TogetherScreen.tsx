import { useMemo } from 'react';
import BackButton from '../../components/ui/BackButton.tsx';
import QrCode from '../../components/ui/QrCode.tsx';
import ScanCode from '../../components/ui/ScanCode.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { shareFile } from '../../data/backup.ts';
import NameStep from './NameStep.tsx';
import { openTab, TAB_LABELS } from '../../hooks/useRoute.ts';
import { makePass } from '../../model/partner.ts';
import LinkFriend from './LinkFriend.tsx';
import JoinFriend from './JoinFriend.tsx';
import { ask } from '../../components/ui/Dialog.tsx';
import type { Tab } from '../../hooks/useRoute.ts';
import type { HandOver, Pass } from '../../model/partner.ts';

// Train together, the pages behind the buttons on Home (TogetherActions) and
// in Settings → Friends (from: which tab, for Back):
//   #/home/together/link                link a friend for two phones (together.js)
//   #/home/together/join/<friend id>    join a linked friend's workout
//   #/home/together/code/<day id|none>  one phone: your code for the other phone (partner.js)
//   #/home/together/get                 one phone: after training, get your workout from their phone
export default function TogetherScreen({ path = [], from = 'home' }: { path?: string[]; from?: Tab }) {
  const [page, id] = path;
  if (page === 'link') return <LinkFriend from={from} />;
  if (page === 'join') return <JoinFriend friendId={id} />;
  if (page === 'get') return <GetWorkout from={from} />;
  return <ShowCode dayId={page === 'code' && id !== 'none' ? id : null} from={from} />;
}

function ShowCode({ dayId, from }: { dayId: string | null; from: Tab }) {
  const { settings, activePlan, workouts, exercisesById } = useData();
  const day = activePlan?.days.find((d) => d.id === dayId) || null;
  // Made again only when the data changes (a new code would be drawn too).
  // It uses the saved name, not the one being typed.
  const pass = useMemo(
    () => settings.name && makePass({ name: settings.name, settings, exercisesById, workouts, plan: day && activePlan, day }),
    [settings, exercisesById, workouts, activePlan, day],
  );

  return (
    <div className="together">
      <BackButton label={TAB_LABELS[from]} fallback={[from]} />
      <h1>My code</h1>

      {pass ? (
        <>
          <p className="lead">
            On their phone: <strong>Train together → Start together</strong>, then scan this.
          </p>
          <section className="card qr-card">
            <QrCode data={pass} label="Your code for the other phone" />
            <p className="muted small center">
              {settings.name} · {day ? day.name : 'following their workout'}
            </p>
            <button className="btn-text small-link center-link" onClick={() => shareFile({ app: 'workout', ...pass }, 'workout-partner', 'My workout code')}>
              Can't scan? Send it as a file
            </button>
          </section>
        </>
      ) : (
        <NameStep why="So the other phone shows whose sets are whose." button="Show my code" />
      )}
    </div>
  );
}

function GetWorkout({ from }: { from: Tab }) {
  const { settings, actions } = useData();

  async function receive(scanned: unknown) {
    const data = scanned as HandOver | Pass;
    if (data.kind === 'pass') throw new Error("That's a code for starting together. Scan the one their phone shows after finishing.");
    if (data.to && settings.name && data.to.toLowerCase() !== settings.name.toLowerCase()) {
      if (!(await ask(`This workout is for ${data.to}. Save it on this phone anyway?`, { ok: 'Save' }))) throw new Error('Not saved.');
    }
    const workout = actions.importWorkout(data);
    openTab('home', 'done', workout.id); // its summary, with Done going Home
  }

  return (
    <div className="together">
      <BackButton label={TAB_LABELS[from]} fallback={[from]} />
      <h1>Get my workout</h1>
      <p className="lead">On their phone, after finishing: open your workout's code, and point this camera at it.</p>
      <ScanCode onData={receive} />
    </div>
  );
}
