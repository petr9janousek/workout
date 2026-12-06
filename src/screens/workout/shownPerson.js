import { setSessionState, useSessionState } from '../../hooks/useSessionState.js';

// Whose page is on screen in a workout ('me', a partner's id, or 'friend'),
// kept while you look at other screens (useSessionState). Screens that add
// someone to the workout show their page with showPerson.
const personKey = (workoutId) => `workout.${workoutId}.person`;
export const showPerson = (workoutId, person) => setSessionState(personKey(workoutId), person);
export const useShownPerson = (workoutId) => useSessionState(personKey(workoutId), 'me');
