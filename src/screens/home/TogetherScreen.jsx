import { useMemo, useState } from 'react';
import BackButton from '../../components/ui/BackButton.jsx';
import QrCode from '../../components/ui/QrCode.jsx';
import ScanCode from '../../components/ui/ScanCode.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { shareFile } from '../../data/backup.js';
import { openTab, TAB_LABELS } from '../../hooks/useRoute.js';
import { makePass } from '../../model/partner.js';
import LinkFriend from './LinkFriend.jsx';
import JoinFriend from './JoinFriend.jsx';
import { ask } from '../../components/ui/Dialog.jsx';

// Train together, the pages behind the buttons on Home (TogetherActions) and
// in Settings → Friends (from: which tab, for Back):
//   #/home/together/link                link a friend for two phones (together.js)
//   #/home/together/join/<friend id>    join a linked friend's workout
//   #/home/together/code/<day id|none>  one phone: your code for the other phone (partner.js)
//   #/home/together/get                 one phone: after training, get your workout from their phone
export default function TogetherScreen({ path = [], from = 'home' }) {
  const [page, id] = path;
  if (page === 'link') return <LinkFriend from={from} />;
  if (page === 'join') return <JoinFriend friendId={id} />;
  if (page === 'get') return <GetWorkout from={from} />;
  return <ShowCode dayId={page === 'code' && id !== 'none' ? id : null} from={from} />;
}

function ShowCode({ dayId, from }) {
  const { settings, activePlan, workouts, exercisesById, actions } = useData();
  const day = activePlan?.days.find((d) => d.id === dayId) || null;
  const [name, setName] = useState(settings.name);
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
        <section className="card welcome-step">
          <h3>Your name first</h3>
          <p className="muted small">So the other phone shows whose sets are whose. You only do this once.</p>
          <input className="search" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name or nickname" aria-label="Your name" />
          <button className="btn btn-primary btn-wide" disabled={!name.trim()} onClick={() => actions.setSetting('name', name.trim())}>
            Show my code
          </button>
        </section>
      )}
    </div>
  );
}

function GetWorkout({ from }) {
  const { settings, actions } = useData();

  async function receive(data) {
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
