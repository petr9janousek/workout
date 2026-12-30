import { useEffect, useEffectEvent, useState } from 'react';
import { useRemembered } from '../../hooks/useRemembered.ts';
import Icon from '../../components/ui/Icon.tsx';
import FriendAvatar from '../../components/ui/FriendAvatar.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { relayReady } from '../../data/relay.ts';
import { sharingWith, stopSharing, useFriend, useNamesInStep, useSendMyName, useShareStats } from '../../hooks/useFriend.ts';
import { go } from '../../hooks/useRoute.ts';
import { pickFriend, trainingNow } from '../../model/together.ts';
import { showPerson } from '../workout/shownPerson.ts';
import { useWaitingLink } from './LinkFriend.tsx';
import type { Plan, PlanDay } from '../../model/types.ts';

// Train together on two phones (together.ts), on Home: right under the plan
// card's Start, a section that folds open (remembered):
//   folded:  "Train together / With Anna"; while Anna is training,
//            "Anna is training now" with an orange Join next to it
//   open:    "With Anna ▾" (tap: your other friends, Link a friend), then
//            two buttons for the same day:
//              Start together: your workout starts; Anna's phone then says "Join <you>"
//              Join:           orange while Anna is training (Start together turns grey)
// Without a linked friend just "Train together? Link a friend". Nothing
// without the relay (training on one phone starts in the workout itself:
// Train together there).
//   plan, day: what Start together starts (none: an empty workout)
type StartProps = { plan?: Plan | null; day?: PlanDay | null };

export default function TogetherStart(props: StartProps) {
  return relayReady ? <TogetherWith {...props} /> : null;
}

function TogetherWith({ plan = null, day = null }: StartProps) {
  const { settings, actions } = useData();
  const friends = settings.linkedFriends;
  const friend = pickFriend(friends, settings.togetherWith);
  const [open, setOpen] = useRemembered('home.together.open', false);
  const [picking, setPicking] = useState(false);
  const { read } = useFriend(friend);
  useNamesInStep(friend, read);
  const invite = trainingNow(read); // the friend is training: Join them

  if (!friend) {
    return (
      <button className="btn-text small-link center-link together-link" onClick={() => go('home', 'together', 'link')}>
        <Icon name="link" size={16} /> Train together? Link a friend
      </button>
    );
  }

  function start() {
    const together = { friendId: friend.id };
    const workout = day ? actions.startPlanDay(plan!, day, { together }) : actions.startWorkout(null, { together });
    showPerson(workout.id, 'me');
  }
  const join = () => go('home', 'together', 'join', friend.id);
  function pick(id: string) {
    actions.setSetting('togetherWith', id);
    setPicking(false);
  }

  return (
    <div className="together-start">
      <div className="together-fold">
        <button className="together-fold-head" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="together-fold-icon"><Icon name="people" size={20} /></span>
          <span className="together-fold-text">
            <strong>Train together</strong>
            {invite ? <span className="together-live small">{friend.name} is training now</span> : <span className="muted small">With {friend.name}, each on your own phone</span>}
          </span>
          <span className={open ? 'chevron down open' : 'chevron down'}>
            <Icon name="down" size={18} />
          </span>
        </button>
        {invite && !open && (
          <button className="btn btn-primary btn-small" onClick={join}>Join</button>
        )}
      </div>

      {open && (
        <div className="together-open">
          <button className="together-with" aria-expanded={picking} onClick={() => setPicking(!picking)}>
            <FriendAvatar friend={friend} friends={friends} live={Boolean(invite)} />
            <span className="together-with-text">
              With <strong>{friend.name}</strong>
            </span>
            <Icon name={picking ? 'up' : 'down'} size={18} />
          </button>

          {picking && (
            <div className="together-pick">
              {friends.map((f) => (
                <button key={f.id} className="together-pick-row" aria-pressed={f.id === friend.id} onClick={() => pick(f.id)}>
                  <FriendAvatar friend={f} friends={friends} />
                  <span>{f.name}</span>
                  {f.id === friend.id && <Icon name="check" size={18} />}
                </button>
              ))}
              <button className="together-pick-row link" onClick={() => go('home', 'together', 'link')}>
                <span className="friend-avatar add" aria-hidden="true"><Icon name="plus" size={16} /></span>
                <span>Link a friend</span>
              </button>
            </div>
          )}

          <div className="together-buttons">
            <button className={invite ? 'btn btn-secondary' : 'btn btn-primary'} onClick={start}>Start together</button>
            <button className={invite ? 'btn btn-primary' : 'btn btn-secondary'} onClick={join}>
              {invite ? `Join ${friend.name}` : 'Join'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Home's housekeeping for linked friends (with the relay):
// - a workout shared earlier that ended without telling the friend (the app
//   was closed): tell them now, so their Join button stops saying "Join"
// - a code shown earlier that someone has scanned since: linked
// - a new name of yours, and your progress numbers: to your friends
export function useTogetherHome() {
  const { settings } = useData();
  const tidyUp = useEffectEvent(() => {
    const id = sharingWith();
    if (id) stopSharing(settings.linkedFriends.find((f) => f.id === id), settings.name);
  });
  useEffect(() => {
    if (relayReady) tidyUp();
  }, []);
  useWaitingLink();
  useSendMyName();
  useShareStats();
}
