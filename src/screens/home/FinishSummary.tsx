import WorkoutSummary from '../../components/workout/WorkoutSummary.tsx';
import MuscleCard from '../../components/charts/MuscleCard.tsx';
import Firework from '../../components/ui/Firework.tsx';
import Icon from '../../components/ui/Icon.tsx';
import NotFound from '../../components/ui/NotFound.tsx';
import LinkCard from '../../components/ui/LinkCard.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { back, go, openTab } from '../../hooks/useRoute.ts';
import { workoutMuscleSets } from '../../model/muscles.ts';
import { workoutRecords } from '../../model/records.ts';
import { formatDuration } from '../../model/format.ts';

// Right after Finish: what you did, in one look. Done goes back to Home.
export default function FinishSummary({ workoutId }: { workoutId: string }) {
  const { workouts, exercisesById, settings } = useData();
  const workout = workouts.find((w) => w.id === workoutId && w.finishedAt);

  if (!workout) {
    return <NotFound what="workout" label="Home" fallback={['home']} />;
  }

  const hasRecords = workoutRecords(workout, workouts, exercisesById).length > 0;

  return (
    <div className="finish">
      <header className="finish-head">
        <span className="finish-badge">
          <Icon name="check" size={30} />
          {hasRecords && <Firework />}
        </span>
        <h1>Nice work</h1>
        <p className="muted">
          {workout.name || 'Workout'} · {formatDuration(Date.parse(workout.finishedAt!) - Date.parse(workout.startedAt))}
        </p>
      </header>

      {settings.outbox
        .filter((o) => o.workoutId === workout.id)
        .map((o) => (
          <LinkCard key={o.id} className="hand-over" icon="qr" title={`${o.data.to}'s workout`} sub="Show the code to their phone" onClick={() => go('home', 'send', o.id)} />
        ))}

      <WorkoutSummary workout={workout} />
      <MuscleCard id="finish" title="Muscles worked" sets={workoutMuscleSets(workout, exercisesById)} scale="workout" />

      <div className="actions">
        <button className="btn btn-primary btn-wide" onClick={() => back('home')}>Done</button>
        <button className="btn-text small-link center-link" onClick={() => openTab('progress')}>See it in Progress</button>
      </div>
    </div>
  );
}
