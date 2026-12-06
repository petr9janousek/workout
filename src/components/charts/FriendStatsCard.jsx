import CardTitle from '../ui/CardTitle.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { progressStats } from '../../model/together.js';
import { DAY } from '../../model/calendar.js';
import { formatChange } from '../../model/format.js';

// On a friend's tab in Progress: their numbers next to yours, a column each
// (theirs in their colour). stats: what their phone shares (together.js
// progressStats), age: how long ago it was written (ms).
const ROWS = [
  ['This week', (s) => `${s.week.days}/${s.week.goal}`],
  ['Weekly goal streak', (s) => `${s.streak} wk`],
  ['Active days, last 30', (s) => s.activeDays30],
  ['Active minutes this week', (s) => s.activeMinutes],
  ['Strength, last 4 weeks', (s) => (s.strength == null ? '–' : formatChange(s.strength))],
  ['Records, last 30 days', (s) => s.records30],
];

export default function FriendStatsCard({ name, color, stats, age }) {
  const { workouts, settings, activePlan, exercisesById } = useData();
  const columns = [
    { id: 'friend', name, color, stats },
    { id: 'me', name: 'You', color: 'var(--accent)', stats: progressStats({ workouts, settings, activePlan, exercisesById }) },
  ];

  return (
    <section className="card friends-stats">
      <CardTitle
        title={`${name} and you`}
        hint={`${name}'s numbers come from their phone whenever they open the app. Strength: how much the best set of each exercise changed, compared with the 4 weeks before.`}
      />
      <table>
        <thead>
          <tr>
            <th scope="col"><span className="visually-hidden">What</span></th>
            {columns.map((c) => (
              <th key={c.id} scope="col" style={{ color: c.color }}>{c.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([label, show]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {columns.map((c) => (
                <td key={c.id}>{show(c.stats)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {age > 2 * DAY && <p className="muted small">{name}'s numbers are from {Math.round(age / DAY)} days ago.</p>}
    </section>
  );
}
