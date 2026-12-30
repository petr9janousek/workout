import { setSessionState, useSessionState } from '../../hooks/useSessionState.ts';

// Whose page is on screen in a workout ('me', a partner's id, or 'friend'),
// kept while you look at other screens (useSessionState). Screens that add
// someone to the workout show their page with showPerson.
const personKey = (workoutId: string) => `workout.${workoutId}.person`;
export const showPerson = (workoutId: string, person: string) => setSessionState(personKey(workoutId), person);
export const useShownPerson = (workoutId: string) => useSessionState(personKey(workoutId), 'me');
