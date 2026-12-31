// A small picture for an exercise: the pose, what it's done with, and the
// muscles in the muscle map's reds. Written as text, drawn by
// ExercisePicture.tsx on a 48 × 48 grid, back to front:
//   limb / torso        body parts (a line through the points)
//   main / help         the same width as a limb, for the main and helping muscles
//   torso-main          the same width as the torso
//   spot-main / -help   a muscle on top of a body part
//   gear / pad / cable  equipment: normal, thick and thin lines
//   head, dot (a pulley), plate (a barbell from its end), dumbbell (-up): one point each
//
// An exercise finds its picture by name (names.ts), like its how-to, but a
// little looser: "Alternating hammer curl" gets the hammer curl. It has to be
// the same movement with the same equipment: no picture (the muscle figure is
// shown instead) is better than a wrong one.

import { nameKey } from './names.ts';

// Poses shared by several drawings. From the front:
const STAND = 'limb 22,29 20,43 | limb 26,29 28,43 | torso 24,18 24,27 | head 24,8';
const LOWER = 'limb 22,32 21,43 | limb 26,32 27,43 | torso 24,21 24,30 | head 24,12'; // room for the arms overhead
const SEATED = 'gear 24,36 24,45 | gear 17,45 31,45 | torso 24,18 24,27 | head 24,8 | limb 21,30 16,33 16,43 | limb 27,30 32,33 32,43 | gear 18.5,36 29.5,36';
const TRAPS = 'spot-help 22,15.5 26,15.5';
const HAND_ON_HIP = 'limb 19,17 15,23 19,28';
const DUMBBELLS_OUT = 'limb 15,17 8,18 | limb 33,17 40,18 | main 19,16 14,17 | main 29,16 34,17 | dumbbell 6.5,18 | dumbbell 41.5,18';
const LATS = 'spot-main 21.5,21 23,28 | spot-main 26.5,21 25,28';
const PULLED_LATS = 'spot-main 21.5,19 23,27 | spot-main 26.5,19 25,27';
const PULLED_UP = `limb 12,14 13,5 | limb 36,14 35,5 | help 19,19 12,14 | help 29,19 36,14 | torso 24,20 24,29 | ${PULLED_LATS} | head 24,10.5`;
// From the side, facing right:
const AT_CABLE = 'limb 14,29 16,36 14,43 18,43 | torso 14,18 14,27 | head 15,8';
const ON_BENCH = 'gear 4,35.5 31,35.5 | gear 9,35.5 9,44 | gear 27,35.5 27,44 | limb 28,30 38,27 39,43 43,43 | torso 14,30 27,30 | head 6,29';
const ON_INCLINE = 'gear 6,21 20,36 34,36 | gear 13,29 13,44 | gear 30,36 30,44 | limb 26,31 37,30 38,43 42,43 | torso 14,21 24,31 | torso-main 14.5,21.5 18,25 | head 8,14 | help 16.5,21 18,15 | limb 18.3,14 19,10';
const ON_SEAT = 'gear 9,14 13,34 27,34 | gear 19,34 19,44';
const BENT_OVER = 'limb 11,24 20,32 15,43 20,43 | limb 31,17 25,8 27,29 | torso 10,23 32,17 | torso-main 17,21.1 23,19.5 | spot-help 30.5,17.4 32,17 | head 41,13.5';
const FOREARM_ON_THIGH = 'gear 7,34 21,34 | gear 14,34 14,44 | limb 14,30 28,31 28,43 32,43 | torso 13,28 16,18 | head 19,9 | limb 16,19 17,26';
const FLOOR = 'gear 3,44 45,44';

// name (and exercises that look the same): the drawing
const PICTURES: Record<string, string> = {
  'Ab wheel rollout':
    `${FLOOR} | limb 13,40 4,40 | limb 13,39.5 18,33 | torso 19,32 30,29 | torso-main 20.5,31.6 25.5,30.2 | limb 30.5,29 39,36.5 | head 37,25.5 | plate 40.5,38`,
  'Arnold press':
    `${STAND} | limb 13.5,25 14,17 | limb 34.5,25 34,17 | main 19,17 13.5,24.5 | main 29,17 34.5,24.5 | dumbbell-up 14,13.5 | dumbbell-up 34,13.5`,
  'Assisted dip':
    'gear 7,28 15,28 | gear 8,28 8,45 | gear 33,28 41,28 | gear 40,28 40,45 | limb 22,29 21,38 | limb 26,29 27,38 | torso 24,18 24,27 | spot-help 21.8,18.5 22,20.5 | spot-help 26.2,18.5 26,20.5 | head 24,8 | limb 10,20 11,26 | limb 38,20 37,26 | main 19,17 10.5,19 | main 29,17 37.5,19 | pad 16,42 32,42',
  'Assisted pull-up, assisted chin-up':
    `gear 5,4 43,4 | gear 33,43 44,43 44,4 | ${PULLED_UP} | limb 22,32 21,38 | limb 26,32 27,38 | pad 15,43 33,43`,
  'Back extension':
    'gear 4,44 32,44 | gear 24,34 24,44 | gear 5,36 11,42 | limb 8,39 20,28 | torso 20.5,27.5 31,18 | torso-main 22.5,25.7 26,22.6 | spot-help 19.5,28.5 20.5,27.5 | head 37,12.5 | limb 31,19 33,25 28,25 | pad 20,34 27,30',
  'Band pull-apart':
    `${STAND} | ${TRAPS} | limb 15,17 8,17 | limb 33,17 40,17 | main 19,16.5 14,17 | main 29,16.5 34,17 | gear 6,15.5 24,21.5 42,15.5`,
  'Band-assisted pull-up':
    `gear 4,4 44,4 | gear 16.8,4 21,43 | gear 31.2,4 27,43 | ${PULLED_UP} | limb 22,32 22,40 | limb 26,32 26,40 | gear 20.5,43.5 27.5,43.5`,
  'Barbell curl, EZ bar curl':
    'limb 20,29 22,36 20,43 24,43 | torso 20,18 20,27 | head 21,8 | help 23,26 32,20 | main 21,18 23,25.5 | plate 35,18',
  'Barbell row':
    `${BENT_OVER} | plate 27.5,32`,
  'Bench dip':
    'gear 3,29 15,29 | gear 6,29 6,44 | gear 12,29 12,44 | limb 22,32 33,35 44,42 | torso 21,20 21,30 | spot-help 21,20 21,21 | head 22.5,10 | limb 11,20 13,27 | main 20,19.5 12,19.5',
  'Bench press':
    `${ON_BENCH} | torso-main 14,30 19,30 | help 17,28 17,21 | limb 17,20 17,13 | plate 17,9`,
  'Bicycle crunch':
    `${FLOOR} | limb 27,38 44,33 | limb 26,37 27,25 38,27 | torso 24,37.5 15,30 | torso-main 21.5,35.6 17.5,32.2 | head 10.5,21.5 | limb 16,29 23,21 14,17`,
  'Bird dog':
    `${FLOOR} | limb 14,25 14,39 6,39 | limb 13,24 3,21 | limb 30,25 30,39 | torso 15,24 29,24 | torso-main 18,24 23,24 | spot-help 13,24 14.5,24 | head 36,26.5 | limb 30,22.5 42,18`,
  'Bodyweight squat':
    'limb 29,30 24,43 30,43 | torso 14,30 20,18.5 | spot-main 13.4,31 14.4,29 | main 16,31 29,30 | head 25,10.5 | limb 21,19 36,19',
  'Bulgarian split squat':
    'gear 2,35 11,35 | gear 6.5,35 6.5,44 | limb 19,30 17,41 7,32 | limb 33,30 32,43 37,43 | torso 20,27 22,18 | spot-main 18.8,29.4 19.4,27.4 | main 21,30 33,30 | head 24,8.5 | limb 22,19 21,26',
  'Cable crunch':
    'gear 43,3 43,44 | limb 18,41 6,41 | limb 17,40 14,31 | torso 14,29 24,22 | torso-main 15.5,28 20,24.8 | head 31.5,26 | cable 42,5 31,19 | dot 42,5 | limb 25,22 29,17 33,20',
  'Cable curl':
    'gear 44,3 44,44 | gear 38,44 46,44 | limb 15,29 17,36 15,43 19,43 | torso 15,18 15,27 | head 16,8 | help 18,26 27,20 | main 16,18 18,25.5 | cable 43,41 29,19 | dot 43,41 | gear 27,16.5 31,21.5',
  'Cable fly':
    `gear 3,3 3,44 | gear 45,3 45,44 | ${STAND} | spot-main 21.8,18.5 22,20.5 | spot-main 26.2,18.5 26,20.5 | limb 13,20 9,14 | limb 35,20 39,14 | help 19,17 13,20 | help 29,17 35,20 | cable 3,6 9,13 | cable 45,6 39,13 | dot 3,6 | dot 45,6`,
  'Cable lateral raise':
    `gear 4,3 4,44 | gear 2,44 9,44 | ${STAND} | ${TRAPS} | ${HAND_ON_HIP} | limb 33,17 40,18 | main 29,16 34,17 | cable 5,41 40,18 | dot 5,41 | gear 39,15.5 42,20`,
  'Cable overhead triceps extension':
    'gear 4,3 4,44 | limb 25,32 27,38 25,43 29,43 | torso 25,22 25,30 | head 28,13 | cable 5,41 14,18 | dot 5,41 | limb 20,10 14,16 | main 24,21 20,10.5 | gear 11,16 17,19',
  'Cable pull-through':
    'gear 4,3 4,44 | cable 5,40 24,33 | limb 17,28 22,35 19,43 24,43 | help 17,28 21.5,34.5 | torso 16,25 31,18 | spot-main 14.8,27 16,24.8 | head 38,13.5 | limb 30.5,19.5 25,32 | dot 5,40',
  'Cable woodchop':
    `gear 4,3 4,44 | ${STAND} | spot-main 21.7,23.5 22.2,27.5 | spot-main 26.3,23.5 25.8,27.5 | cable 5,5 34,27 | dot 5,5 | limb 20,18 33,27 | limb 28.5,17 35,26`,
  'Calf raise, machine calf raise':
    'gear 12,45 36,45 | limb 21,22 22,31 | torso 21,13.5 21,19.5 | head 22,4.5 | main 22,30.5 20.5,37.5 | limb 20.5,38.5 26.5,41.5 | limb 21,14 22.5,22.5',
  'Chest-supported row':
    'gear 12,42 34,22 | gear 19,36 19,45 | gear 13,45 26,45 | limb 15,33 8,38 5,43 | limb 28,18 19,12 22,33 | torso 15,31 28,18 | torso-main 18.5,27.5 23,23 | spot-help 27,19 28.3,17.7 | head 35,12.5 | dumbbell 25,36',
  'Chin-up':
    `gear 8,4 40,4 | limb 14.5,16 17,5 | limb 33.5,16 31,5 | torso 24,20 24,29 | ${PULLED_LATS} | main 19,20 14.5,16 | main 29,20 33.5,16 | head 24,10.5 | limb 22,32 22,43 | limb 26,32 26,43`,
  'Clamshell':
    `${FLOOR} | limb 28,39 37,34 42,40 | torso 15,38 27,38 | limb 35,24.5 42,38 | main 28,36 34.5,25 | head 7,33 | limb 15,37 21,32`,
  'Close-grip bench press':
    `${ON_BENCH} | spot-help 14,29 17.5,29 | main 17,27 17,21 | limb 17,20 17,13 | plate 17,9`,
  'Concentration curl':
    'gear 5,35 20,35 | gear 12,35 12,44 | limb 13,32 28,32 28,43 32,43 | torso 12,29 19,18 | head 25,10.5 | help 25.5,28.5 34,21 | main 20,19 25,28 | dumbbell 36.5,19',
  'Crunch':
    `${FLOOR} | limb 26,38 34,27 38,40 42,40 | torso 24,37.5 15,31 | torso-main 21.5,35.8 17.5,33 | head 11,22.5 | limb 16,30 22,24`,
  'Dead bug':
    `${FLOOR} | limb 14,35 4,25 | torso 14,37 27,37 | torso-main 18,37 24,37 | head 6.5,36 | limb 16,35 16,21 | limb 29,37 43,33 | limb 28.5,35.5 31,24 41,24`,
  'Dead hang':
    `gear 5,4 43,4 | limb 19.5,20 17,13 | limb 28.5,20 31,13 | ${LOWER} | spot-help 21.5,21 23,28 | spot-help 26.5,21 25,28 | main 17,13 15.5,5 | main 31,13 32.5,5`,
  'Deadlift':
    'limb 23,31 18,43 23,43 | main 12,29 22.5,31 | torso 11,27 25,15 | torso-main 13,25.3 17,21.9 | head 32,10 | limb 25,17 26,33 | plate 26,37',
  'Decline bench press':
    'gear 4,40 30,29 | gear 9,38 9,44 | gear 26,31 26,44 | limb 27,25.5 36,21 41,31 | torso 13,31 25,26 | torso-main 13.5,31 17,29.4 | head 6,35 | help 16,28.5 16,21 | limb 16,20 16,13 | plate 16,9 | dot 37,30',
  'Diamond push-up':
    `${FLOOR} | limb 5,40 19,34 | torso 19,33.5 31,28 | spot-help 27.5,29.6 30,28.5 | head 38,24 | main 32,29 32.5,34 | limb 32.5,34.5 32.5,40`,
  'Dip, triceps dip':
    'gear 7,28 15,28 | gear 11,28 11,45 | gear 33,28 41,28 | gear 37,28 37,45 | limb 22,29 21,40 | limb 26,29 27,40 | torso 24,18 24,27 | spot-help 21.8,18.5 22,20.5 | spot-help 26.2,18.5 26,20.5 | head 24,8 | limb 10,20 11,26 | limb 38,20 37,26 | main 19,17 10.5,19 | main 29,17 37.5,19',
  'Donkey kick':
    `${FLOOR} | limb 14,25 14,39 6,39 | help 13,24 6,20 | limb 5,19 7,9 | limb 30,25 30,39 | torso 15,24 29,24 | spot-main 13,24 15,24 | head 37,21`,
  'Dumbbell bench press':
    `${ON_BENCH} | torso-main 14,30 19,30 | help 17,28 17,21 | limb 17,20 17,14 | dumbbell 17,11`,
  'Dumbbell curl':
    `${STAND} | help 17,26.5 9.5,21.5 | help 31,26.5 38.5,21.5 | main 19,17 17,25.5 | main 29,17 31,25.5 | dumbbell 8,19.5 | dumbbell 40,19.5`,
  'Dumbbell fly, Incline dumbbell fly':
    'gear 18,3 30,3 30,36 18,36 18,3 | limb 21,30 15,35 15,43 | limb 27,30 33,35 33,43 | torso 24,18 24,27 | spot-main 21.8,18.5 22,20.5 | spot-main 26.2,18.5 26,20.5 | head 24,8 | limb 11,18 6,12 | limb 37,18 42,12 | help 19,17 11.5,18 | help 29,17 36.5,18 | dumbbell 6,9 | dumbbell 42,9',
  'Dumbbell pullover':
    'gear 9,35.5 36,35.5 | gear 14,35.5 14,44 | gear 32,35.5 32,44 | limb 33,30 41,27 42,43 45,43 | torso 19,30 32,30 | torso-main 21,30 26,30 | head 11,29 | limb 20,27 6,20 | dumbbell-up 5,16',
  'Dumbbell Romanian deadlift':
    'limb 16,35 14,43 19,43 | torso 12,24 29,17 | spot-main 11.5,25.5 12.5,24 | main 11.5,27 15.5,34 | head 37,13 | limb 29,18 28,31 | dumbbell 28,35',
  'Dumbbell row':
    'gear 5,37 36,37 | gear 9,37 9,44 | gear 32,37 32,44 | limb 13,24 19,34 17,43 21,43 | limb 33,19 33,33 | limb 12,24 13,33.5 5,33.5 | limb 29,17 21,9 23.5,27 | torso 12,22.5 32,17 | torso-main 18,20.9 24,19.2 | spot-help 30.5,17.4 32,17 | head 40.5,14 | dumbbell 23.5,30',
  'Dumbbell shoulder press':
    `${SEATED} | limb 10,17 11,9 | limb 38,17 37,9 | help 15,16.5 10,17 | help 33,16.5 38,17 | main 19,16 15,16.5 | main 29,16 33,16.5 | dumbbell 11,6 | dumbbell 37,6`,
  'EZ bar skullcrusher':
    `${ON_BENCH} | limb 18,18 10,17 | main 17,29 18,18 | plate 8,17`,
  'Face pull':
    `gear 44,3 44,44 | ${AT_CABLE} | spot-help 13.5,16.5 13.5,20 | limb 23,20 25,13 | main 15,17.5 22,20 | cable 43,11 25,11.5 | dot 43,11 | gear 25,8 25,15`,
  "Farmer's carry":
    'limb 21,29 18,36 11,41 | limb 23,29 29,35 29,43 34,43 | torso 22,18 22,27 | head 23,8 | limb 22,19 22,23 | main 22,23 22,28 | dumbbell 22,31',
  'Front raise':
    'limb 18,29 20,36 18,43 22,43 | torso 18,18 18,27 | head 19,8 | limb 26,18 34,17.5 | main 19,18 25,18 | dumbbell-up 37,17.5',
  'Front squat':
    'limb 29,30 24,43 30,43 | torso 15,30 18,18.5 | spot-main 14.4,31 15.2,29 | main 17,31 29,30 | head 20,8.5 | limb 19,19 29,20 25,16 | plate 26,14',
  'Glute bridge':
    `${FLOOR} | limb 35,26 36,40 40,40 | help 26,29 34.5,26 | torso 13,37 24,30 | torso-main 22.5,31 25,29.4 | head 6,37 | limb 14,38.5 23,40`,
  'Glute kickback':
    'gear 41,8 41,44 | limb 20,28 22,36 20,43 24,43 | limb 9,32 2,30 | help 18,28 10,32 | torso 19,26 29,16 | spot-main 17.6,27.5 19.5,25.5 | head 34,9.5 | limb 29,17.5 39,22',
  'Goblet squat':
    'limb 29,30 24,43 30,43 | torso 15,30 19,18.5 | spot-main 14.4,31 15.2,29 | main 17,31 29,30 | head 22,8.5 | limb 20,19 23,26 28,22 | dumbbell-up 29,18.5',
  'Good morning':
    'limb 16,35 14,43 19,43 | help 11.5,27 15.5,34 | torso 12,24 29,17 | torso-main 14.5,23 20,20.7 | head 37,14 | limb 29,18 31,24 26,14 | plate 26,11',
  'Hack squat':
    'gear 4,12 26,43 44,43 | gear 40,43 45,34 | limb 33,27 36,38 | limb 34.5,40 39.5,34 | torso 14,18 21,28 | spot-help 21,28.5 22,29.8 | head 13,8 | main 23,30 32.5,26.5 | limb 15,18 23,20',
  'Hammer curl':
    `${STAND} | help 17,26.5 9.5,21.5 | help 31,26.5 38.5,21.5 | main 19,17 17,25.5 | main 29,17 31,25.5 | dumbbell-up 8.5,20 | dumbbell-up 39.5,20`,
  'Hanging knee raise':
    'gear 8,4 36,4 | limb 20,18 21,5 | torso 20,20 20,29 | torso-main 20,23 20,27 | head 24.5,13 | limb 21,31 32,28 33,38',
  'Hanging leg raise':
    'gear 8,4 36,4 | limb 20,18 21,5 | torso 20,20 20,29 | torso-main 20,23 20,27 | head 24.5,13 | limb 21,31 31,29 41,28',
  'Hip abduction':
    'gear 24,36 24,45 | gear 17,45 31,45 | limb 19,17 16,24 20,28 | limb 29,17 32,24 28,28 | torso 24,18 24,27 | head 24,8 | limb 12,32 12,43 | limb 36,32 36,43 | main 21,30 12,32 | main 27,30 36,32 | gear 19,36 29,36 | pad 6.5,29 6.5,36 | pad 41.5,29 41.5,36',
  'Hip adduction':
    'gear 24,36 24,45 | gear 17,45 31,45 | limb 19,17 16,24 20,28 | limb 29,17 32,24 28,28 | torso 24,18 24,27 | head 24,8 | limb 12,32 12,43 | limb 36,32 36,43 | main 21,30 12,32 | main 27,30 36,32 | gear 19,36 29,36 | pad 16.8,36 16.8,41 | pad 31.2,36 31.2,41',
  'Hip thrust':
    'gear 4,31 14,31 14,43 4,43 4,31 | limb 38,27 38,43 43,43 | help 28,27 37,27 | torso 12,26 25,26 | torso-main 23,27 26,27 | head 4.5,22 | plate 25,17.5',
  'Hollow hold':
    `${FLOOR} | limb 14,34 3,26 | limb 28,38.5 44,32 | torso 15,35.5 27,39 | torso-main 18.5,36.5 23.5,38 | head 10.5,27.5`,
  'Incline bench press':
    `${ON_INCLINE} | plate 19,6.5`,
  'Incline dumbbell curl':
    'gear 6,21 20,36 34,36 | gear 13,29 13,44 | gear 30,36 30,44 | limb 26,31 37,30 38,43 42,43 | torso 14,21 24,31 | head 8,14 | help 18.5,30.5 28,25 | main 16,21 18,29.5 | dumbbell 30.5,23.5',
  'Incline dumbbell press':
    `${ON_INCLINE} | dumbbell 19,7`,
  'Incline machine chest press':
    `${ON_SEAT} | gear 34,10 42,20 42,44 | limb 19,31 31,31 32,43 36,43 | torso 15,19 18,30 | torso-main 15.6,21 16.6,25 | head 14,9.5 | help 17,20.5 25,18 | limb 25.5,18 33,12 | gear 32,9 36,14`,
  'Incline push-up':
    'gear 32,31 45,31 | gear 35,31 35,44 | gear 42,31 42,44 | limb 6,42 17,30 | torso 17.5,29.5 27,19 | torso-main 24.3,22 27,19 | head 32.5,13 | help 28,20.5 31.5,24 | limb 32,24.5 35.5,28',
  'Inverted row':
    `${FLOOR} | gear 17,11 17,44 | limb 26,34 43,41 | torso 14,28.5 25,33.5 | torso-main 16,29.4 21,31.7 | head 6.5,25 | help 16,26.5 17,20 | limb 17,19 17,13 | dot 17,11`,
  'Inverted skullcrusher':
    'gear 43,24 43,44 | limb 5,41 19,34 | torso 19,33.5 29,28.5 | head 35,31 | limb 35,20 42,23 | main 29.5,27 34.5,20.5 | dot 43,23',
  'Kettlebell swing':
    'limb 15,36 14,43 18,43 | main 14,30 15.5,35.5 | torso 13,19 13,28 | spot-main 11.6,28 12,26 | head 15,9 | limb 14,19 30,18 | gear 33,22 33,17 39,17 39,22 | plate 36,24',
  'Lat pulldown':
    `cable 24,2 24,15 | ${SEATED} | ${LATS} | limb 11,25 10,16 | limb 37,25 38,16 | help 19,18 11.5,24.5 | help 29,18 36.5,24.5 | gear 5,17 9,14.5 39,14.5 43,17`,
  'Lateral raise':
    `${STAND} | ${TRAPS} | ${DUMBBELLS_OUT}`,
  'Leg curl':
    'gear 4,33 32,33 | gear 9,33 9,44 | gear 27,33 27,44 | limb 12,29 9,37 | torso 13,28 25,28 | head 6,25 | limb 37,29 39,19 | main 27,28.5 36.5,29 | gear 36,34 44,21 | dot 43,19',
  'Leg extension':
    `${ON_SEAT} | torso 15,19 17,29 | head 15,9.5 | limb 29,31 40,26 41,22 | main 18.5,30.5 28.5,31 | limb 15.5,20 19,28 | dot 36.5,23`,
  'Leg press':
    'gear 4,24 12,41 24,41 | gear 28,44 45,27 | limb 27,24 36,20 | torso 10,25 16,36 | main 18,36 26.5,24.5 | spot-help 15.5,36.5 17.5,36.5 | head 8,16 | pad 33.5,12 41,25 | plate 42,13',
  'Leg press calf raise':
    'gear 4,24 12,41 24,41 | gear 28,44 45,27 | limb 18,35 26,28 | torso 10,25 16,36 | head 8,16 | main 26,28 33.5,21.5 | limb 34,21 35,14.5 | pad 34,8 42,21 | plate 42,10',
  'Leg raise':
    `${FLOOR} | limb 13,38 21,40 | torso 13,37 25,37 | torso-main 17,37 23,37 | head 5.5,36 | limb 26.5,35.5 33,23 36,12`,
  'Lunge, Reverse lunge, Walking lunge, bodyweight lunge':
    'limb 20,30 15,40 5,42 | limb 33,31 32,43 37,43 | torso 20,27 21,18 | spot-main 18.8,29.4 19.4,27.4 | main 21,30 33,31 | head 22,8.5 | limb 21,19 21,26',
  'Machine chest press':
    `${ON_SEAT} | gear 36,20 42,20 42,44 | limb 19,31 31,31 32,43 36,43 | torso 15,19 18,30 | torso-main 15.6,21 16.6,25 | head 14,9.5 | help 17,20.5 25,21 | limb 26,21 34,20 | gear 36,16.5 36,23.5`,
  'Machine crunch':
    `${ON_SEAT} | gear 32,8 42,8 42,44 | limb 19,31 31,31 32,43 36,43 | torso 17,30 22,19 | torso-main 17.7,28.5 20,23.5 | head 27,11 | limb 23,20 30,24 32,15 | gear 32,8 32,18`,
  'Machine lateral raise':
    `gear 24,2 24,30 | gear 9,12 16,4 32,4 39,12 | gear 24,34 24,45 | gear 17,45 31,45 | torso 24,18 24,27 | head 24,9 | ${TRAPS} | limb 21,30 16,33 16,43 | limb 27,30 32,33 32,43 | gear 18.5,36 29.5,36 | limb 15,17 10,18 11,23 | limb 33,17 38,18 37,23 | main 19,16 14,17 | main 29,16 34,17 | pad 6,13 11,12.6 | pad 37,12.6 42,13`,
  'Machine row':
    'gear 7,36 21,36 | gear 14,36 14,44 | gear 42,8 42,44 | gear 30,27 42,27 | limb 14,33 27,33 29,43 33,43 | limb 14,21 8,28 28,27 | torso 14,21 14,31 | torso-main 14,24 14,28 | spot-help 14,19.5 14,20.5 | head 15,11 | pad 22,17 22,24 | gear 29,23 29,31',
  'Machine shoulder press':
    `gear 24,2 24,30 | gear 11,7 15,3 33,3 37,7 | ${SEATED} | limb 10,17 11,9 | limb 38,17 37,9 | help 15,16.5 10,17 | help 33,16.5 38,17 | main 19,16 15,16.5 | main 29,16 33,16.5 | gear 7,7.5 15,7.5 | gear 33,7.5 41,7.5`,
  'Mountain climber':
    `${FLOOR} | limb 4,40 17,33 | torso 18,32 31,26 | limb 19,33 29,38 22,41 | torso-main 20.5,30.8 26,28.3 | head 38,22 | limb 32,27 33,40`,
  'Nordic curl':
    `${FLOOR} | limb 19,40 6,40 | torso 26,29 33,18 | head 38,9.5 | limb 33,20 40,27 | main 19,39.5 25,31 | pad 5,35.5 10,35.5`,
  'Overhead press':
    `limb 14,13 15,6 | limb 34,13 33,6 | ${LOWER} | help 16.5,17 14,13 | help 31.5,17 34,13 | main 19.5,20 16.5,17.5 | main 28.5,20 31.5,17.5 | gear 3,4.5 45,4.5 | pad 7,2 7,7 | pad 41,2 41,7`,
  'Overhead triceps extension':
    'limb 21,32 23,38 21,43 25,43 | torso 21,22 21,30 | head 24,13 | limb 16,10 10,16 | main 20,21 16,10.5 | dumbbell-up 9,18',
  'Pallof press':
    `gear 4,3 4,44 | ${STAND} | spot-main 21.7,24 22.2,27.5 | spot-main 26.3,24 25.8,27.5 | limb 19,17 15,23 22,21 | limb 29,17 33,23 26,21 | cable 5,21 23,21 | dot 5,21 | gear 24,18 24,24`,
  'Pec deck':
    `gear 24,2 24,30 | gear 12,8 12,4 36,4 36,8 | ${SEATED} | spot-main 21.8,18.5 22,20.5 | spot-main 26.2,18.5 26,20.5 | limb 12,18 12,9 | limb 36,18 36,9 | help 19,17 12.5,18.5 | help 29,17 35.5,18.5 | pad 16.5,8 16.5,14 | pad 31.5,8 31.5,14`,
  'Plank':
    'gear 3,44 45,44 | limb 28,32 43,39 | torso 15,28 28,32.5 | torso-main 20,29.7 26,31.8 | head 8,24 | limb 15,29 14,39 6,39',
  'Plate pinch hold':
    `${STAND} | limb 29,17 33,23 33,29 | limb 19,17 15,23 | main 15,23 14,29 | plate 13,34`,
  'Preacher curl':
    'gear 6,36 18,36 | gear 12,36 12,44 | gear 27,33 27,44 | limb 12,33 21,38 20,43 24,43 | torso 13,20 12,31 | head 15,10.5 | pad 20,25 31,35 | help 27.5,28.5 34,19 | main 14,19 26.5,28 | plate 36,16',
  'Pull-up':
    `gear 4,4 44,4 | ${PULLED_UP} | limb 22,32 22,43 | limb 26,32 26,43`,
  'Push-up':
    `${FLOOR} | limb 5,40 19,34 | torso 19,33.5 31,28 | torso-main 27.5,29.6 31,28 | head 38,24 | help 32,29 32.5,34 | limb 32.5,34.5 32.5,40`,
  'Reverse curl':
    'limb 20,29 22,36 20,43 24,43 | torso 20,18 20,27 | head 21,8 | main 23,26 32,20 | help 21,18 23,25.5 | plate 35,18',
  'Reverse fly':
    'limb 11,24 20,32 15,43 20,43 | torso 10,23 30,17 | spot-help 24,18.8 26,18.2 | head 39,13.5 | limb 28,9 25,5 | main 29.5,16.5 28.3,10 | dumbbell 24,4',
  'Reverse pec deck':
    `gear 24,2 24,30 | gear 7,13 7,4 41,4 41,13 | ${SEATED} | ${TRAPS} | limb 15,17 8,17 | limb 33,17 40,17 | main 19,16.5 14,17 | main 29,16.5 34,17 | gear 7,13 7,21 | gear 41,13 41,21`,
  'Reverse wrist curl':
    `${FOREARM_ON_THIGH} | main 17,26 29,26 | limb 30,26 32,28 | plate 36,30`,
  'Romanian deadlift, stiff-leg deadlift':
    'limb 16,35 14,43 19,43 | torso 12,24 29,17 | spot-main 11.5,25.5 12.5,24 | main 11.5,27 15.5,34 | head 37,13 | limb 29,18 28,31 | plate 28,35',
  'Russian twist':
    `${FLOOR} | limb 19,38 31,31 40,38 | torso 18,37 13,26 | torso-main 17,34.8 14.7,29.8 | head 11.5,16.5 | limb 14,26 25,26 | plate 28,23`,
  'Seated cable row':
    'gear 44,8 44,44 | gear 7,38 22,38 | gear 14,38 14,44 | limb 15,34 27,31 36,37 | limb 15,23 7,28 22,27 | torso 14,22 14,32 | torso-main 14,25 14,29 | spot-help 14,20.5 14,21.5 | head 15.5,12 | pad 38,32 38,41 | cable 43,27 24,27 | dot 43,27 | gear 24,24 24,30',
  'Seated calf raise':
    'gear 5,34 19,34 | gear 12,34 12,44 | gear 30,45 43,45 | limb 14,31 27,30 | torso 13,19 13,29 | head 14.5,9.5 | main 27.5,31 27,37.5 | limb 27.5,38.5 34,41.5 | limb 14,20 20,26 | gear 26,25.5 42,25.5 | pad 24,25.5 30,25.5 | plate 41,25.5',
  'Seated dumbbell lateral raise':
    `${SEATED} | ${TRAPS} | ${DUMBBELLS_OUT}`,
  'Seated leg curl':
    `${ON_SEAT} | torso 15,19 17,29 | head 15,9.5 | limb 29,31 33,42 29,43.5 | main 18.5,30.5 28.5,31 | limb 15.5,20 19,28 | gear 23,26 30,26 | gear 30,31 42,31 42,44 | dot 28.5,40`,
  'Shoulder external rotation':
    `gear 4,3 4,44 | ${STAND} | ${TRAPS} | ${HAND_ON_HIP} | cable 5,24 39,23 | limb 29,18 30,25 39,23 | main 29,17 29.8,21 | dot 5,24`,
  'Shrug':
    `${STAND} | limb 18,17 15,24 | limb 30,17 33,24 | help 15,24 13.5,29 | help 33,24 34.5,29 | main 19,16.5 24,14.5 29,16.5 | dumbbell 12.5,32 | dumbbell 35.5,32`,
  'Side plank':
    `${FLOOR} | limb 28,34 43,40 | limb 16,29 16,40 10,40 | torso 16,28 28,34 | torso-main 20,30 25.5,32.7 | head 9.5,22.5 | limb 17,27 22,14`,
  'Single-leg Romanian deadlift':
    'limb 18,24 4,22 | limb 21,34 20,43 25,43 | main 20,26 21,34 | torso 19,23.5 32,21 | spot-main 18,24 20,23.7 | head 40,18.5 | limb 32,23 32,32 | dumbbell 32,35',
  'Sit-up':
    `${FLOOR} | limb 17,39 29,28 33,40 37,40 | torso 15,38 18,26 | torso-main 15.7,35 17,30 | head 20,16.5 | limb 18,26 27,23`,
  'Smith machine bench press':
    `gear 17,2 17,30 | ${ON_BENCH} | torso-main 14,30 19,30 | help 17,28 17,21 | limb 17,20 17,13 | plate 17,9`,
  'Smith machine squat':
    'gear 16,2 16,44 | limb 29,30 24,43 30,43 | torso 14,30 20,18.5 | spot-main 13.4,31 14.4,29 | main 16,31 29,30 | head 27,11 | limb 21,19 26,24 | plate 16,13',
  'Squat':
    'limb 29,30 24,43 30,43 | torso 14,30 20,18.5 | spot-main 13.4,31 14.4,29 | main 16,31 29,30 | head 27,11 | limb 21,19 26,24 | plate 16,13',
  'Step-up':
    'gear 26,34 41,34 41,44 26,44 26,34 | limb 19,29 17,43 21,43 | limb 32,24 31,31 35,31 | torso 19,26 22,17 | spot-main 17.8,28.2 18.6,26.4 | main 20,28 31.5,24 | head 24,8 | limb 22,18 18,25',
  'Straight-arm pulldown':
    `gear 44,3 44,44 | ${AT_CABLE} | torso-main 14,20 14,25 | limb 15,18 28,23 | cable 43,5 29,22 | dot 43,5 | gear 27,19.5 30.5,25.5`,
  'Sumo deadlift':
    'limb 9,34 9,43 | limb 39,34 39,43 | main 21,28 9.5,33 | main 27,28 38.5,33 | torso 24,17 24,26 | head 24,7.5 | limb 19.5,17 20,33 | limb 28.5,17 28,33 | gear 4,36 44,36 | pad 4,31.5 4,40.5 | pad 44,31.5 44,40.5',
  'Superman':
    `${FLOOR} | limb 17,38 4,32 | torso 18,38.5 30,37 | torso-main 19.5,38.3 24,37.8 | spot-help 17,38.6 18,38.5 | limb 31,36 44,32.5 | head 36.5,27.5`,
  'T-bar row':
    `gear 43,43 27,30 | ${BENT_OVER} | plate 33,34.5`,
  'Trap bar deadlift':
    'limb 27,31 20,43 25,43 | main 15,30 26.5,31 | torso 14,28 23,15 | torso-main 15.6,25.7 18.5,21.5 | head 29,8.5 | gear 14,37 34,37 | limb 23,17 24,34 | plate 24,38',
  'Triceps kickback':
    'limb 12,24 20,32 15,43 20,43 | torso 11,24 30,17 | head 38.5,13.5 | limb 17,15 6,16 | main 29,16.5 18,14.5 | dumbbell-up 5,16',
  'Triceps pushdown':
    `gear 27,3 42,3 42,44 | ${AT_CABLE} | limb 15,26 25,31 | main 15,18 15,26 | cable 27,4 27,31 | dot 27,4 | gear 23.5,32.5 30,31`,
  'Underhand pulldown, Close-grip pulldown':
    `cable 24,2 24,15 | ${SEATED} | ${LATS} | limb 16,26 18,16 | limb 32,26 30,16 | help 19,18 16,25.5 | help 29,18 32,25.5 | gear 13,14.5 35,14.5`,
  'Upright row':
    `${STAND} | ${TRAPS} | gear 7,22.5 41,22.5 | pad 7,19.5 7,25.5 | pad 41,19.5 41,25.5 | limb 12,14 18.5,21.5 | limb 36,14 29.5,21.5 | main 19,17 12,14 | main 29,17 36,14`,
  'Wall sit':
    'gear 9,4 9,44 44,44 | torso 15,17 15,29 | spot-help 14.8,31 16,31 | head 15.5,8 | limb 30,31.5 30,41 34,41 | main 18,31 29.5,31 | limb 16,18 22,26',
  'Wrist curl':
    `${FOREARM_ON_THIGH} | main 17,26 29,26 | limb 30,26 33,23 | plate 35,20`,
};

// Words that change how it's held, not what the picture shows.
const DETAILS = new Set(['wide', 'medium', 'grip', 'single', 'arm', 'alternating', 'standing']);

const BY_KEY = new Map(Object.entries(PICTURES).flatMap(([names, drawing]) => names.split(', ').map((name) => [nameKey(name), drawing] as const)));

// The drawing for an exercise's name, or null.
export function pictureFor(name: string | null | undefined) {
  const key = nameKey(name);
  const withoutDetails = key.split(' ').filter((word) => !DETAILS.has(word)).join(' ');
  return BY_KEY.get(key) ?? BY_KEY.get(nameKey(withoutDetails)) ?? null;
}
