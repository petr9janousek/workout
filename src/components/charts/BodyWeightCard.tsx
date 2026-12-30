import { useState } from 'react';
import LineChart from './LineChart.tsx';
import { NumberInput } from '../ui/NumberInput.tsx';
import CardTitle from '../ui/CardTitle.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { logBodyWeight, bodyWeightChange } from '../../model/bodyWeight.ts';
import { dayKey } from '../../model/calendar.ts';
import { formatDate, formatNumber, formatSigned } from '../../model/format.ts';

// Body weight in Progress (can be turned off in Settings): note today's
// weight, see the trend. One entry per day; saving again replaces today's.
export default function BodyWeightCard() {
  const { settings, actions } = useData();
  const list = settings.bodyWeights || [];
  const today = dayKey(new Date());
  const todays = list.find((e) => e.date === today);
  const [value, setValue] = useState(todays?.weight ?? null);
  const change = bodyWeightChange(list, 30);
  const asDate = (key: string) => `${key}T12:00`; // a calendar day, read as midday so time zones can't shift it

  const save = () => value != null && actions.setSetting('bodyWeights', logBodyWeight(list, today, value));
  const remove = (date: string) => actions.setSetting('bodyWeights', logBodyWeight(list, date, null));
  const unsaved = value != null && value !== todays?.weight;

  return (
    <section className="card body-weight">
      <CardTitle
        title="Body weight"
        hint="Weigh at the same time of day, e.g. in the morning. It goes up and down by a kilo or two from day to day, so watch the line, not single days. One entry per day; saving again replaces it. Tap a point on the chart to see it or remove it. You can turn this card off in Settings. Losing weight? Food decides most of it; keep training, so what you lose is fat and not muscle."
      />
      <span className="small muted">Today, {formatDate(asDate(today))}</span>
      <div className="body-weight-row">
        <NumberInput value={value} onChange={setValue} decimal placeholder={list.length ? formatNumber(list.at(-1)!.weight) : 'kg'} label="Today's body weight" />
        <span className="muted">kg</span>
        <button className="btn btn-primary" onClick={save} disabled={!unsaved}>
          {todays && !unsaved ? 'Saved ✓' : todays ? 'Update' : 'Save'}
        </button>
      </div>

      {list.length > 0 && (
        <LineChart unit="kg" points={list.map((e) => ({ date: asDate(e.date), value: e.weight, key: e.date }))} onRemove={(point) => remove(point.key)} />
      )}
      {change != null && <p className="small">Last 30 days: {change === 0 ? 'no change' : formatSigned(change, 'kg')}</p>}
    </section>
  );
}
