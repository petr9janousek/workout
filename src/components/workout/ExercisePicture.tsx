import BodyFigure from '../charts/BodyFigure.tsx';
import { pictureFor } from '../../model/pictures.ts';
import type { MuscleId, Muscles } from '../../model/types.ts';

// The small picture in front of an exercise in a list: its drawing
// (pictures.ts), or, without one, its main muscle on the muscle figure.
export default function ExercisePicture({ name, muscles }: { name: string; muscles: Muscles }) {
  const drawing = pictureFor(name);
  return (
    <span className="exercise-picture" aria-hidden="true">
      {drawing ? <Drawing drawing={drawing} /> : <MuscleClose muscles={muscles} />}
    </span>
  );
}

// Each kind of line: [colour, width, a gap around it (between body parts, like the muscle map)].
const LINES: Record<string, [string, number, boolean?]> = {
  limb: ['body', 4.4, true],
  main: ['main', 4.4, true],
  help: ['help', 4.4, true],
  torso: ['body', 7.4, true],
  'torso-main': ['main', 7.4, true],
  'spot-main': ['main', 3.8],
  'spot-help': ['help', 3.6],
  gear: ['gear', 2.2],
  pad: ['gear', 4],
  cable: ['gear', 1.2],
};

function Drawing({ drawing }: { drawing: string }) {
  return (
    <svg viewBox="0 0 48 48">
      {drawing.split(' | ').map((part, i) => {
        const [kind, ...points] = part.split(' ');
        const [x, y] = points[0].split(',').map(Number);
        if (kind === 'head') return <circle key={i} cx={x} cy={y} r="4" className="fill-body" />;
        if (kind === 'dot') return <circle key={i} cx={x} cy={y} r="2.3" className="fill-gear" />;
        if (kind === 'plate') {
          return (
            <g key={i}>
              <circle cx={x} cy={y} r="5.6" className="fill-gap" />
              <circle cx={x} cy={y} r="4.2" fill="none" className="line-gear" strokeWidth="2.1" />
              <circle cx={x} cy={y} r="1.2" className="fill-gear" />
            </g>
          );
        }
        if (kind.startsWith('dumbbell')) {
          return (
            <path
              key={i}
              d={`M${x - 3.4},${y - 2} v4 M${x + 3.4},${y - 2} v4 M${x - 3},${y} h6`}
              transform={kind === 'dumbbell-up' ? `rotate(90 ${x} ${y})` : undefined}
              className="line-gear"
              strokeWidth="2.6"
            />
          );
        }
        const [colour, width, gap] = LINES[kind];
        return (
          <g key={i}>
            {gap && <polyline points={points.join(' ')} className="line-gap" strokeWidth={width + 1.7} />}
            <polyline points={points.join(' ')} className={`line-${colour}`} strokeWidth={width} />
          </g>
        );
      })}
    </svg>
  );
}

const ON_THE_BACK: MuscleId[] = ['rearDelts', 'triceps', 'traps', 'lats', 'lowerBack', 'glutes', 'hamstrings', 'calves'];
const LEGS: MuscleId[] = ['glutes', 'quads', 'hamstrings', 'adductors', 'calves'];

// The half of the muscle figure (front or back, upper or lower) with the
// exercise's main muscle.
function MuscleClose({ muscles }: { muscles: Muscles }) {
  const main = (Object.keys(muscles) as MuscleId[]).sort((a, b) => muscles[b] - muscles[a])[0];
  return (
    <BodyFigure
      levelOf={(m) => (!muscles[m] ? 0 : muscles[m] === 1 ? 4 : 2)}
      closeUp={{ side: ON_THE_BACK.includes(main) ? 'back' : 'front', half: LEGS.includes(main) ? 'lower' : 'upper' }}
      label=""
    />
  );
}
