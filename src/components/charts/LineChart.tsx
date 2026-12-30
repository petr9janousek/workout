import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { formatShortDate, formatDate, formatNumber } from '../../model/format.ts';

// A small line chart drawn with SVG. Tap or drag on it to see each value.
// points: [{ date, value }] oldest first. Points are spaced by date, so a
// two-week gap looks like one.
// onRemove(point): optional; the tapped point then gets a Remove button.
export interface ChartPoint {
  date: string;
  value: number;
  key?: string; // which entry it is (for onRemove)
}

export default function LineChart<P extends ChartPoint>({ points, unit, onRemove }: { points: P[]; unit: string; onRemove?: (point: P) => void }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<number | null>(null);

  const W = 340, H = 200;
  const pad = { top: 16, right: 14, bottom: 26, left: 40 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  const values = points.map((p) => p.value);
  let min = Math.min(...values);
  let max = Math.max(...values);
  // Don't let the axis dip below zero, unless the values do (assisted exercises).
  const allPositive = min >= 0;
  if (min === max) { min -= 5; max += 5; }
  const span = max - min;
  min = allPositive ? Math.max(0, min - span * 0.15) : min - span * 0.15;
  max = max + span * 0.15;

  const times = points.map((p) => Date.parse(p.date));
  const t0 = times[0], timeSpan = times[times.length - 1] - t0;
  const x = (i: number) => pad.left + (timeSpan > 0 ? ((times[i] - t0) / timeSpan) * innerW : innerW / 2);
  const y = (v: number) => pad.top + innerH - ((v - min) / (max - min)) * innerH;
  const ticks = niceTicks(min, max, 4);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join(' ');

  // Find the point nearest to where the finger is.
  function handlePointer(e: PointerEvent<SVGSVGElement>) {
    const rect = svgRef.current!.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    points.forEach((_, i) => {
      if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    });
    setActive(best);
  }

  const a = active != null ? points[active] : null;
  if (!points.length) return null;

  return (
    <div className="chart">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Progress chart"
        onPointerDown={handlePointer}
        onPointerMove={(e) => e.buttons && handlePointer(e)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} />
            <text className="axis" x={pad.left - 6} y={y(t) + 4} textAnchor="end">{t}</text>
          </g>
        ))}
        <text className="axis" x={x(0)} y={H - 6} textAnchor={points.length === 1 ? 'middle' : 'start'}>
          {formatShortDate(points[0].date)}
        </text>
        {points.length > 1 && (
          <text className="axis" x={x(points.length - 1)} y={H - 6} textAnchor="end">
            {formatShortDate(points[points.length - 1].date)}
          </text>
        )}

        {a && <line className="crosshair" x1={x(active!)} x2={x(active!)} y1={pad.top} y2={pad.top + innerH} />}
        <path className="line" d={path} />
        {points.map((p, i) => (
          <circle key={i} className={i === active ? 'dot active' : 'dot'} cx={x(i)} cy={y(p.value)} r={i === active ? 6 : 4} />
        ))}
      </svg>
      <p className="chart-readout">
        {a ? (
          <>
            <strong>{formatNumber(a.value)} {unit}</strong> <span className="muted">· {formatDate(a.date)}</span>
            {onRemove && (
              <button
                className="btn-text small-link readout-remove"
                onClick={() => {
                  setActive(null);
                  onRemove(a);
                }}
              >
                Remove
              </button>
            )}
          </>
        ) : (
          <span className="muted small">Tap the chart to see values</span>
        )}
      </p>
    </div>
  );
}

// Round, evenly spaced numbers for the axis (e.g. 40, 50, 60).
function niceTicks(min: number, max: number, count: number) {
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!; // 10 × mag always is
  const ticks: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max; t += step) ticks.push(Math.round(t * 100) / 100);
  return ticks;
}
