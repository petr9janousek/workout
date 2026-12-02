import CardTitle from '../ui/CardTitle.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { useFriendsOnce } from '../../hooks/useFriend.js';
import { friendColor, progressStats } from '../../model/together.js';
import { DAY } from '../../model/calendar.js';

// Progress: you next to the linked friends who share their progress numbers
// with you (together.js progressStats; they send them from their Home), one
// column each in their colour. Only shown when at least one friend does.
const ROWS = [
  ['This week', (s) => `${s.week.days}/${s.week.goal}`],
  ['Weekly goal streak', (s) => `${s.streak} wk`],
  ['Active days, last 30', (s) => s.activeDays30],
  ['Active minutes this week', (s) => s.activeMinutes],
  ['Strength, last 4 weeks', (s) => (s.strength == null ? '–' : `${s.strength >= 0 ? '+' : '−'}${Math.abs(Math.round(s.strength * 100))}%`)],
  ['Records, last 30 days', (s) => s.records30],
];

export default function FriendsStatsCard() {
  const { workouts, settings, activePlan, exercisesById } = useData();
  const friends = settings.linkedFriends;
  const reads = useFriendsOnce(friends);
  const sharing = friends.filter((f) => reads[f.id]?.stats?.v === 1);
  if (!sharing.length) return null;

  const columns = [
    { id: 'me', name: 'You', color: 'var(--accent)', stats: progressStats({ workouts, settings, activePlan, exercisesById }) },
    ...sharing.map((f) => ({ id: f.id, name: f.name, color: friendColor(f, friends), stats: reads[f.id].stats, age: reads[f.id].statsAge })),
  ];
  const old = columns.filter((c) => c.age > 2 * DAY);

  return (
    <section className="card friends-stats">
      <CardTitle
        title="You and friends"
        hint="The friends who share their progress with you (Settings → Friends). Their numbers come from their phone whenever they open the app. Strength: how much the best set of each exercise changed, compared with the 4 weeks before."
      />
      <div className="friends-stats-scroll">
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
      </div>
      {old.map((c) => (
        <p key={c.id} className="muted small">{c.name}'s numbers are from {Math.round(c.age / DAY)} days ago.</p>
      ))}
    </section>
  );
}
