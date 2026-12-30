import { useState } from 'react';
import { useData } from '../../data/DataProvider.tsx';

// "Your name first": before linking or training with someone, so their phone
// shows who you are. Saves it (settings.name); the screen then moves on.
//   why: one line on what it's for; button: the button's words
export default function NameStep({ why, button = 'Continue' }: { why: string; button?: string }) {
  const { settings, actions } = useData();
  const [name, setName] = useState(settings.name);
  return (
    <section className="card welcome-step">
      <h3>Your name first</h3>
      <p className="muted small">{why} You only do this once.</p>
      <input className="search" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name or nickname" aria-label="Your name" />
      <button className="btn btn-primary btn-wide" disabled={!name.trim()} onClick={() => actions.setSetting('name', name.trim())}>
        {button}
      </button>
    </section>
  );
}
