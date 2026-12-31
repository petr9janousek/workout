import Icon from '../ui/Icon.tsx';
import { tipsFor, videoSearchUrl } from '../../model/tips.ts';

// Three cues and the most common mistake, plus a video search.
// tips: { cues, avoid }; by default the exercise's own (tips.ts).
export default function HowTo({ exercise, tips = tipsFor(exercise) }: { exercise: { name: string }; tips?: { cues: string[]; avoid: string } | null }) {
  return (
    <section className="card how-to">
      <h3>How to do it</h3>
      {tips ? (
        <>
          <ol className="how-to-cues">
            {tips.cues.map((cue) => (
              <li key={cue}>{cue}</li>
            ))}
          </ol>
          <p className="how-to-avoid">
            <strong>Avoid:</strong> {tips.avoid.charAt(0).toLowerCase() + tips.avoid.slice(1)}
          </p>
        </>
      ) : (
        <p className="muted small">No tips for exercises you added yourself, but your own notes show up during workouts.</p>
      )}
      <a className="video-link" href={videoSearchUrl(exercise)} target="_blank" rel="noreferrer">
        <Icon name="play" size={18} /> Watch how it's done
        <span className="muted small"> (YouTube)</span>
      </a>
    </section>
  );
}
