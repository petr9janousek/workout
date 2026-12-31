import ExerciseFinder from '../../components/workout/ExerciseFinder.tsx';
import Tour from '../../components/ui/Tour.tsx';
import { go } from '../../hooks/useRoute.ts';
import { useRemembered } from '../../hooks/useRemembered.ts';

// The walkthrough's last part (Tour.tsx).
const EXERCISES_TOUR = [
  { target: '.exercise-search', text: 'Find any exercise by name. A name that isn\u2019t here becomes a new exercise of your own.' },
  { target: '.filter-row', text: 'Or pick a muscle to see the exercises for it, the main ones first.' },
  { target: '.finder-item', text: 'Tap an exercise for how to do it: three tips, the common mistake and a video. Your progress on it is one tap further.' },
  { target: '.tabbar .tab:nth-child(4)', text: 'Settings: your name, friends, rest time, how the suggestions work, and backups. Everything is only on this phone, so save a backup now and then.' },
  { target: '.tabbar .tab:nth-child(1)', text: "That's it. Your next workout waits on Home. In Settings you can show this walkthrough again." },
];

// Plans → Exercises (PlansHome): everything in the app, the warm-up moves too.
// Tap an exercise to see how to do it and your progress. The filter is
// remembered.
export default function ExerciseLibrary() {
  const [muscle, setMuscle] = useRemembered<string | null>('library.muscle', null);
  return (
    <>
      <ExerciseFinder
        muscle={muscle}
        onMuscle={setMuscle}
        onPick={(exercise) => go('plans', 'exercise', exercise.id)}
        onOpenMove={(id) => go('plans', 'move', id)}
      />
      <Tour id="exercises" steps={EXERCISES_TOUR} />
    </>
  );
}
