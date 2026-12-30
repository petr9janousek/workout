import HabitCard from '../../components/charts/HabitCard.tsx';
import MuscleCard from '../../components/charts/MuscleCard.tsx';
import FriendStatsCard from '../../components/charts/FriendStatsCard.tsx';
import { habitFromShared } from '../../model/calendar.ts';
import { marksFromShared } from '../../model/together.ts';
import type { FriendRead } from '../../data/relay.ts';
import type { Friend } from '../../model/types.ts';

// A linked friend's page in Progress, in the same order as yours: their
// training habit with the calendar (in their colour), their muscles this week, then their
// numbers next to yours. All from what their phone shares with you
// (together.ts progressStats), never their workouts.
// read: what readFriend() returned (undefined while it's coming, null for nothing).
export default function FriendProgress({ friend, color, read }: { friend: Friend; color: string; read: FriendRead | null | undefined }) {
  const { name } = friend;
  if (read === undefined) return <p className="empty">Getting {name}'s progress…</p>;
  const stats = read?.stats;
  if (stats?.v !== 1) {
    return (
      <section className="card">
        <p className="muted small friend-progress-none">
          Nothing from {name} yet. Their progress shows here once they open the app, if they share it with you (Settings → Friends on
          their phone).
        </p>
      </section>
    );
  }

  return (
    <>
      {stats.days ? (
        <div style={{ '--accent': color }}>
          <HabitCard habit={habitFromShared(stats)} marks={marksFromShared(stats.days)} />
        </div>
      ) : (
        <p className="muted small">{name}'s app is an older version: their calendar and muscles show once they update it.</p>
      )}
      {stats.muscles && (
        <MuscleCard
          id="friend"
          title="Muscles: last 7 days"
          sets={stats.muscles}
          scale="week"
          body={stats.body}
          note="Sets per muscle in the last 7 days. Helping muscles count as ½ a set."
        />
      )}
      <FriendStatsCard name={name} color={color} stats={stats} age={read!.statsAge!} />
    </>
  );
}
