import { HEAD, figureFor } from './bodyShapes.ts';
import { useData } from '../../data/DataProvider.tsx';
import type { Shape } from './bodyShapes.ts';
import type { MuscleId, Settings } from '../../model/types.ts';

// The front + back body drawing. Used by the muscle map (colours by sets)
// and the muscle picker (colours by main / helping).
//   levelOf(muscleId) → 0–4: how strongly to colour it (heat-0 … heat-4)
//   onTap(muscleId):   optional; makes muscles tappable
//   selected:          a muscle to outline
//   captions:          show "Front" / "Back" under the figures
//   label:             what a screen reader says for the picture
//   body:              'female' / 'male'; without it, Settings → About you
//   back:              false: only the front view
export default function BodyFigure({
  levelOf,
  onTap,
  selected,
  captions = true,
  label,
  body,
  back = true,
  closeUp,
}: {
  levelOf: (muscle: MuscleId) => number;
  onTap?: (muscle: MuscleId) => void;
  selected?: MuscleId | null;
  captions?: boolean;
  label: string;
  body?: Settings['body'];
  back?: boolean;
  closeUp?: { side: 'front' | 'back'; half: 'upper' | 'lower' };
}) {
  const { settings } = useData();
  const shapes = figureFor(body ?? settings.body);

  function half(shapes: Shape[], lines: string[], mirror: boolean) {
    return (
      <g transform={mirror ? 'translate(120,0) scale(-1,1)' : undefined}>
        {shapes.map((s, i) =>
          s.muscle ? (
            <path
              key={i}
              d={s.d}
              className={`body-muscle heat-${levelOf(s.muscle)}${selected === s.muscle ? ' selected' : ''}${onTap ? ' tappable' : ''}`}
              onClick={onTap ? () => onTap(s.muscle!) : undefined}
            />
          ) : (
            <path key={i} d={s.d} className="body-skin" />
          ),
        )}
        {lines.map((d, i) => <path key={`l${i}`} d={d} className="body-line" />)}
      </g>
    );
  }

  const hair = (d: string | null) => d && [false, true].map((mirror) => (
    <path key={String(mirror)} d={d} className="body-hair" transform={mirror ? 'translate(120,0) scale(-1,1)' : undefined} />
  ));

  const figure = (parts: Shape[], lines: string[], offsetX: number, caption: string, hairBehind: string | null, hairOver: string | null) => (
    <g transform={`translate(${offsetX},0)`}>
      {hair(hairBehind)}
      <path d={HEAD} className="body-skin" />
      {half(parts, lines, false)}
      {half(parts, lines, true)}
      {hair(hairOver)}
      {captions && caption && <text x="60" y="216" className="body-caption" textAnchor="middle">{caption}</text>}
    </g>
  );

  if (closeUp) {
    return (
      <svg viewBox={`10 ${closeUp.half === 'upper' ? 1 : 96} 100 100`}>
        {closeUp.side === 'front' ? figure(shapes.front, shapes.frontLines, 0, '', shapes.hairFront, null) : figure(shapes.back, shapes.backLines, 0, '', null, shapes.hairBack)}
      </svg>
    );
  }

  return (
    <svg viewBox={`0 0 ${back ? 250 : 120} ${captions ? 220 : 208}`} role="img" aria-label={label}>
      {figure(shapes.front, shapes.frontLines, 0, 'Front', shapes.hairFront, null)}
      {back && figure(shapes.back, shapes.backLines, 130, 'Back', null, shapes.hairBack)}
    </svg>
  );
}
