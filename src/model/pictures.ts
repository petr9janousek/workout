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
// An exercise finds its picture by name, like its how-to (tips.ts), but a
// little looser, so many of your own get one too ("EZ bar curl" → barbell
// curl). It has to be the same movement with the same equipment: no picture
// (the muscle figure is shown instead) is better than a wrong one.

import { nameWords } from './exercises.ts';

// Poses shared by several drawings. From the front:
const STAND = 'limb 22,29 20,43 | limb 26,29 28,43 | torso 24,18 24,27 | head 24,8';
const LOWER = 'limb 22,32 21,43 | limb 26,32 27,43 | torso 24,21 24,30 | head 24,12'; // room for the arms overhead
const SEATED = 'gear 24,36 24,45 | gear 17,45 31,45 | torso 24,18 24,27 | head 24,8 | limb 21,30 16,33 16,43 | limb 27,30 32,33 32,43 | gear 18.5,36 29.5,36';
const TRAPS = 'spot-help 22,15.5 26,15.5';
const HAND_ON_HIP = 'limb 19,17 15,23 19,28';
const DUMBBELLS_OUT = 'limb 15,17 8,18 | limb 33,17 40,18 | main 19,16 14,17 | main 29,16 34,17 | dumbbell 6.5,18 | dumbbell 41.5,18';
const LATS = 'spot-main 21.5,21 23,28 | spot-main 26.5,21 25,28';
const PULLED_UP = 'limb 12,14 13,5 | limb 36,14 35,5 | help 19,19 12,14 | help 29,19 36,14 | torso 24,20 24,29 | spot-main 21.5,19 23,27 | spot-main 26.5,19 25,27 | head 24,10.5';
// From the side, facing right:
const AT_CABLE = 'limb 14,29 16,36 14,43 18,43 | torso 14,18 14,27 | head 15,8';
const ON_BENCH = 'gear 4,35.5 31,35.5 | gear 9,35.5 9,44 | gear 27,35.5 27,44 | limb 28,30 38,27 39,43 43,43 | torso 14,30 27,30 | head 6,29';
const ON_INCLINE = 'gear 6,21 20,36 34,36 | gear 13,29 13,44 | gear 30,36 30,44 | limb 26,31 37,30 38,43 42,43 | torso 14,21 24,31 | torso-main 14.5,21.5 18,25 | head 8,14 | help 16.5,21 18,15 | limb 18.3,14 19,10';
const ON_SEAT = 'gear 9,14 13,34 27,34 | gear 19,34 19,44';
const BENT_OVER = 'limb 11,24 20,32 15,43 20,43 | limb 31,17 25,8 27,29 | torso 10,23 32,17 | torso-main 17,21.1 23,19.5 | spot-help 30.5,17.4 32,17 | head 41,13.5';
const FOREARM_ON_THIGH = 'gear 7,34 21,34 | gear 14,34 14,44 | limb 14,30 28,31 28,43 32,43 | torso 13,28 16,18 | head 19,9 | limb 16,19 17,26';
const FLOOR = 'gear 3,44 45,44';

// name (and other names for it): the drawing
const PICTURES: Record<string, string> = {
  'arnold press, dumbbell arnold press':
    `${STAND} | limb 13.5,25 14,17 | limb 34.5,25 34,17 | main 19,17 13.5,24.5 | main 29,17 34.5,24.5 | dumbbell-up 14,13.5 | dumbbell-up 34,13.5`,
  'assisted pull-up, assisted pull-up machine, assisted chin-up':
    `gear 5,4 43,4 | gear 33,43 44,43 44,4 | ${PULLED_UP} | limb 22,32 21,38 | limb 26,32 27,38 | pad 15,43 33,43`,
  'band pull-apart, resistance band pull-apart':
    `${STAND} | ${TRAPS} | limb 15,17 8,17 | limb 33,17 40,17 | main 19,16.5 14,17 | main 29,16.5 34,17 | gear 6,15.5 24,21.5 42,15.5`,
  'barbell curl, barbell biceps curl, ez bar curl, ez curl':
    'limb 20,29 22,36 20,43 24,43 | torso 20,18 20,27 | head 21,8 | help 23,26 32,20 | main 21,18 23,25.5 | plate 35,18',
  'barbell row, bent over row, barbell bent over row':
    `${BENT_OVER} | plate 27.5,32`,
  'bench press, barbell bench press, barbell bench':
    `${ON_BENCH} | torso-main 14,30 19,30 | help 17,28 17,21 | limb 17,20 17,13 | plate 17,9`,
  'bird dog':
    `${FLOOR} | limb 14,25 14,39 6,39 | limb 13,24 3,21 | limb 30,25 30,39 | torso 15,24 29,24 | torso-main 18,24 23,24 | spot-help 13,24 14.5,24 | head 36,26.5 | limb 30,22.5 42,18`,
  'bulgarian split squat, bulgarian squat':
    'gear 2,35 11,35 | gear 6.5,35 6.5,44 | limb 19,30 17,41 7,32 | limb 33,30 32,43 37,43 | torso 20,27 22,18 | spot-main 18.8,29.4 19.4,27.4 | main 21,30 33,30 | head 24,8.5 | limb 22,19 21,26',
  'cable curl, cable biceps curl':
    'gear 44,3 44,44 | gear 38,44 46,44 | limb 15,29 17,36 15,43 19,43 | torso 15,18 15,27 | head 16,8 | help 18,26 27,20 | main 16,18 18,25.5 | cable 43,41 29,19 | dot 43,41 | gear 27,16.5 31,21.5',
  'cable fly, cable flye, cable chest fly, cable crossover':
    `gear 3,3 3,44 | gear 45,3 45,44 | ${STAND} | spot-main 21.8,18.5 22,20.5 | spot-main 26.2,18.5 26,20.5 | limb 13,20 9,14 | limb 35,20 39,14 | help 19,17 13,20 | help 29,17 35,20 | cable 3,6 9,13 | cable 45,6 39,13 | dot 3,6 | dot 45,6`,
  'cable lateral raise, cable side raise':
    `gear 4,3 4,44 | gear 2,44 9,44 | ${STAND} | ${TRAPS} | ${HAND_ON_HIP} | limb 33,17 40,18 | main 29,16 34,17 | cable 5,41 40,18 | dot 5,41 | gear 39,15.5 42,20`,
  'cable pull-through':
    'gear 4,3 4,44 | cable 5,40 24,33 | limb 17,28 22,35 19,43 24,43 | help 17,28 21.5,34.5 | torso 16,25 31,18 | spot-main 14.8,27 16,24.8 | head 38,13.5 | limb 30.5,19.5 25,32 | dot 5,40',
  'calf raise, standing calf raise, machine calf raise':
    'gear 12,45 36,45 | limb 21,22 22,31 | torso 21,13.5 21,19.5 | head 22,4.5 | main 22,30.5 20.5,37.5 | limb 20.5,38.5 26.5,41.5 | limb 21,14 22.5,22.5',
  'crunch, sit-up, ab crunch':
    `${FLOOR} | limb 26,38 34,27 38,40 42,40 | torso 24,37.5 15,31 | torso-main 21.5,35.8 17.5,33 | head 11,22.5 | limb 16,30 22,24`,
  'dead bug':
    `${FLOOR} | limb 14,35 4,25 | torso 14,37 27,37 | torso-main 18,37 24,37 | head 6.5,36 | limb 16,35 16,21 | limb 29,37 43,33 | limb 28.5,35.5 31,24 41,24`,
  'dead hang, bar hang':
    `gear 5,4 43,4 | limb 19.5,20 17,13 | limb 28.5,20 31,13 | ${LOWER} | spot-help 21.5,21 23,28 | spot-help 26.5,21 25,28 | main 17,13 15.5,5 | main 31,13 32.5,5`,
  'deadlift, barbell deadlift, conventional deadlift':
    'limb 23,31 18,43 23,43 | main 12,29 22.5,31 | torso 11,27 25,15 | torso-main 13,25.3 17,21.9 | head 32,10 | limb 25,17 26,33 | plate 26,37',
  'dip, chest dip, triceps dip, parallel bar dip':
    'gear 7,28 15,28 | gear 11,28 11,45 | gear 33,28 41,28 | gear 37,28 37,45 | limb 22,29 21,40 | limb 26,29 27,40 | torso 24,18 24,27 | spot-help 21.8,18.5 22,20.5 | spot-help 26.2,18.5 26,20.5 | head 24,8 | limb 10,20 11,26 | limb 38,20 37,26 | main 19,17 10.5,19 | main 29,17 37.5,19',
  'dumbbell bench press, dumbbell chest press':
    `${ON_BENCH} | torso-main 14,30 19,30 | help 17,28 17,21 | limb 17,20 17,14 | dumbbell 17,11`,
  'dumbbell curl, dumbbell biceps curl, biceps curl':
    `${STAND} | help 17,26.5 9.5,21.5 | help 31,26.5 38.5,21.5 | main 19,17 17,25.5 | main 29,17 31,25.5 | dumbbell 8,19.5 | dumbbell 40,19.5`,
  'dumbbell row, bent over dumbbell row, dumbbell bent over row':
    `${BENT_OVER} | dumbbell 27.5,32`,
  'dumbbell shoulder press, dumbbell overhead press, seated dumbbell shoulder press':
    `${SEATED} | limb 10,17 11,9 | limb 38,17 37,9 | help 15,16.5 10,17 | help 33,16.5 38,17 | main 19,16 15,16.5 | main 29,16 33,16.5 | dumbbell 11,6 | dumbbell 37,6`,
  'ez bar skullcrusher, skullcrusher, skull crusher, ez bar skull crusher, barbell skullcrusher, lying triceps extension':
    `${ON_BENCH} | limb 18,18 10,17 | main 17,29 18,18 | plate 8,17`,
  'face pull, cable face pull, rope face pull':
    `gear 44,3 44,44 | ${AT_CABLE} | spot-help 13.5,16.5 13.5,20 | limb 23,20 25,13 | main 15,17.5 22,20 | cable 43,11 25,11.5 | dot 43,11 | gear 25,8 25,15`,
  'farmer\'s carry, farmer carry, farmer\'s walk, farmer walk, dumbbell farmer\'s carry':
    'limb 21,29 18,36 11,41 | limb 23,29 29,35 29,43 34,43 | torso 22,18 22,27 | head 23,8 | limb 22,19 22,23 | main 22,23 22,28 | dumbbell 22,31',
  'glute bridge, bodyweight glute bridge':
    `${FLOOR} | limb 35,26 36,40 40,40 | help 26,29 34.5,26 | torso 13,37 24,30 | torso-main 22.5,31 25,29.4 | head 6,37 | limb 14,38.5 23,40`,
  'glute kickback, cable glute kickback':
    'gear 41,8 41,44 | limb 20,28 22,36 20,43 24,43 | limb 9,32 2,30 | help 18,28 10,32 | torso 19,26 29,16 | spot-main 17.6,27.5 19.5,25.5 | head 34,9.5 | limb 29,17.5 39,22',
  'hammer curl, dumbbell hammer curl':
    `${STAND} | help 17,26.5 9.5,21.5 | help 31,26.5 38.5,21.5 | main 19,17 17,25.5 | main 29,17 31,25.5 | dumbbell-up 8.5,20 | dumbbell-up 39.5,20`,
  'hanging leg raise, hanging knee raise':
    'gear 8,4 36,4 | limb 20,18 21,5 | torso 20,20 20,29 | torso-main 20,23 20,27 | head 24.5,13 | limb 21,31 31,29 41,28',
  'hip abduction, hip abduction machine, machine hip abduction, seated hip abduction':
    'gear 24,36 24,45 | gear 17,45 31,45 | limb 19,17 16,24 20,28 | limb 29,17 32,24 28,28 | torso 24,18 24,27 | head 24,8 | limb 12,32 12,43 | limb 36,32 36,43 | main 21,30 12,32 | main 27,30 36,32 | gear 19,36 29,36 | pad 6.5,29 6.5,36 | pad 41.5,29 41.5,36',
  'hip thrust, barbell hip thrust':
    'gear 4,31 14,31 14,43 4,43 4,31 | limb 38,27 38,43 43,43 | help 28,27 37,27 | torso 12,26 25,26 | torso-main 23,27 26,27 | head 4.5,22 | plate 25,17.5',
  'incline bench press, barbell incline bench press, incline barbell press':
    `${ON_INCLINE} | plate 19,6.5`,
  'incline dumbbell press, incline dumbbell bench press':
    `${ON_INCLINE} | dumbbell 19,7`,
  'incline machine chest press, machine incline press, incline chest press':
    `${ON_SEAT} | gear 34,10 42,20 42,44 | limb 19,31 31,31 32,43 36,43 | torso 15,19 18,30 | torso-main 15.6,21 16.6,25 | head 14,9.5 | help 17,20.5 25,18 | limb 25.5,18 33,12 | gear 32,9 36,14`,
  'inverted skullcrusher':
    'gear 43,24 43,44 | limb 5,41 19,34 | torso 19,33.5 29,28.5 | head 35,31 | limb 35,20 42,23 | main 29.5,27 34.5,20.5 | dot 43,23',
  'lat pulldown, cable lat pulldown, cable pulldown, wide grip lat pulldown':
    `cable 24,2 24,15 | ${SEATED} | ${LATS} | limb 11,25 10,16 | limb 37,25 38,16 | help 19,18 11.5,24.5 | help 29,18 36.5,24.5 | gear 5,17 9,14.5 39,14.5 43,17`,
  'lateral raise, dumbbell lateral raise, side raise, dumbbell side raise, side lateral raise':
    `${STAND} | ${TRAPS} | ${DUMBBELLS_OUT}`,
  'leg curl, lying leg curl, machine leg curl, hamstring curl':
    'gear 4,33 32,33 | gear 9,33 9,44 | gear 27,33 27,44 | limb 12,29 9,37 | torso 13,28 25,28 | head 6,25 | limb 37,29 39,19 | main 27,28.5 36.5,29 | gear 36,34 44,21 | dot 43,19',
  'leg extension, machine leg extension, seated leg extension':
    `${ON_SEAT} | torso 15,19 17,29 | head 15,9.5 | limb 29,31 40,26 41,22 | main 18.5,30.5 28.5,31 | limb 15.5,20 19,28 | dot 36.5,23`,
  'leg press, machine leg press':
    'gear 4,24 12,41 24,41 | gear 28,44 45,27 | limb 27,24 36,20 | torso 10,25 16,36 | main 18,36 26.5,24.5 | spot-help 15.5,36.5 17.5,36.5 | head 8,16 | pad 33.5,12 41,25 | plate 42,13',
  'leg raise, lying leg raise':
    `${FLOOR} | limb 13,38 21,40 | torso 13,37 25,37 | torso-main 17,37 23,37 | head 5.5,36 | limb 26.5,35.5 33,23 36,12`,
  'lunge, walking lunge, dumbbell lunge, bodyweight lunge, reverse lunge, forward lunge':
    'limb 20,30 15,40 5,42 | limb 33,31 32,43 37,43 | torso 20,27 21,18 | spot-main 18.8,29.4 19.4,27.4 | main 21,30 33,31 | head 22,8.5 | limb 21,19 21,26',
  'machine chest press, chest press, chest press machine, seated chest press':
    `${ON_SEAT} | gear 36,20 42,20 42,44 | limb 19,31 31,31 32,43 36,43 | torso 15,19 18,30 | torso-main 15.6,21 16.6,25 | head 14,9.5 | help 17,20.5 25,21 | limb 26,21 34,20 | gear 36,16.5 36,23.5`,
  'machine lateral raise, machine side raise':
    `gear 24,2 24,30 | gear 9,12 16,4 32,4 39,12 | gear 24,34 24,45 | gear 17,45 31,45 | torso 24,18 24,27 | head 24,9 | ${TRAPS} | limb 21,30 16,33 16,43 | limb 27,30 32,33 32,43 | gear 18.5,36 29.5,36 | limb 15,17 10,18 11,23 | limb 33,17 38,18 37,23 | main 19,16 14,17 | main 29,16 34,17 | pad 6,13 11,12.6 | pad 37,12.6 42,13`,
  'overhead press, barbell overhead press, military press, barbell shoulder press, ohp':
    `limb 14,13 15,6 | limb 34,13 33,6 | ${LOWER} | help 16.5,17 14,13 | help 31.5,17 34,13 | main 19.5,20 16.5,17.5 | main 28.5,20 31.5,17.5 | gear 3,4.5 45,4.5 | pad 7,2 7,7 | pad 41,2 41,7`,
  'overhead triceps extension, dumbbell overhead triceps extension, dumbbell overhead extension':
    'limb 21,32 23,38 21,43 25,43 | torso 21,22 21,30 | head 24,13 | limb 16,10 10,16 | main 20,21 16,10.5 | dumbbell-up 9,18',
  'pallof press, cable pallof press':
    `gear 4,3 4,44 | ${STAND} | spot-main 21.7,24 22.2,27.5 | spot-main 26.3,24 25.8,27.5 | limb 19,17 15,23 22,21 | limb 29,17 33,23 26,21 | cable 5,21 23,21 | dot 5,21 | gear 24,18 24,24`,
  'plank, front plank, forearm plank, elbow plank':
    'gear 3,44 45,44 | limb 28,32 43,39 | torso 15,28 28,32.5 | torso-main 20,29.7 26,31.8 | head 8,24 | limb 15,29 14,39 6,39',
  'plate pinch hold, plate pinch':
    `${STAND} | limb 29,17 33,23 33,29 | limb 19,17 15,23 | main 15,23 14,29 | plate 13,34`,
  'pull-up, wide grip pull-up':
    `gear 4,4 44,4 | ${PULLED_UP} | limb 22,32 22,43 | limb 26,32 26,43`,
  'push-up, press-up':
    `${FLOOR} | limb 5,40 19,34 | torso 19,33.5 31,28 | torso-main 27.5,29.6 31,28 | head 38,24 | help 32,29 32.5,34 | limb 32.5,34.5 32.5,40`,
  'reverse wrist curl, barbell reverse wrist curl':
    `${FOREARM_ON_THIGH} | main 17,26 29,26 | limb 30,26 32,28 | plate 36,30`,
  'romanian deadlift, barbell romanian deadlift, rdl, barbell rdl':
    'limb 16,35 14,43 19,43 | torso 12,24 29,17 | spot-main 11.5,25.5 12.5,24 | main 11.5,27 15.5,34 | head 37,13 | limb 29,18 28,31 | plate 28,35',
  'seated cable row, cable row, seated row, close grip seated cable row':
    'gear 44,8 44,44 | gear 7,38 22,38 | gear 14,38 14,44 | limb 15,34 27,31 36,37 | limb 15,23 7,28 22,27 | torso 14,22 14,32 | torso-main 14,25 14,29 | spot-help 14,20.5 14,21.5 | head 15.5,12 | pad 38,32 38,41 | cable 43,27 24,27 | dot 43,27 | gear 24,24 24,30',
  'seated dumbbell lateral raise':
    `${SEATED} | ${TRAPS} | ${DUMBBELLS_OUT}`,
  'shoulder external rotation, external rotation, cable external rotation, band external rotation':
    `gear 4,3 4,44 | ${STAND} | ${TRAPS} | ${HAND_ON_HIP} | cable 5,24 39,23 | limb 29,18 30,25 39,23 | main 29,17 29.8,21 | dot 5,24`,
  'shrug, dumbbell shrug':
    `${STAND} | limb 18,17 15,24 | limb 30,17 33,24 | help 15,24 13.5,29 | help 33,24 34.5,29 | main 19,16.5 24,14.5 29,16.5 | dumbbell 12.5,32 | dumbbell 35.5,32`,
  'side plank':
    `${FLOOR} | limb 28,34 43,40 | limb 16,29 16,40 10,40 | torso 16,28 28,34 | torso-main 20,30 25.5,32.7 | head 9.5,22.5 | limb 17,27 22,14`,
  'single-leg romanian deadlift, single-leg rdl, dumbbell single-leg romanian deadlift':
    'limb 18,24 4,22 | limb 21,34 20,43 25,43 | main 20,26 21,34 | torso 19,23.5 32,21 | spot-main 18,24 20,23.7 | head 40,18.5 | limb 32,23 32,32 | dumbbell 32,35',
  'squat, barbell squat, back squat, barbell back squat':
    'limb 29,30 24,43 30,43 | torso 14,30 20,18.5 | spot-main 13.4,31 14.4,29 | main 16,31 29,30 | head 27,11 | limb 21,19 26,24 | plate 16,13',
  'step-up, dumbbell step-up, box step-up':
    'gear 26,34 41,34 41,44 26,44 26,34 | limb 19,29 17,43 21,43 | limb 32,24 31,31 35,31 | torso 19,26 22,17 | spot-main 17.8,28.2 18.6,26.4 | main 20,28 31.5,24 | head 24,8 | limb 22,18 18,25',
  'straight-arm pulldown, straight-arm cable pulldown, lat cable pullover, cable pullover, cable lat pullover':
    `gear 44,3 44,44 | ${AT_CABLE} | torso-main 14,20 14,25 | limb 15,18 28,23 | cable 43,5 29,22 | dot 43,5 | gear 27,19.5 30.5,25.5`,
  'triceps pushdown, cable triceps pushdown, triceps rope pushdown, triceps pressdown, cable pushdown':
    `gear 27,3 42,3 42,44 | ${AT_CABLE} | limb 15,26 25,31 | main 15,18 15,26 | cable 27,4 27,31 | dot 27,4 | gear 23.5,32.5 30,31`,
  'underhand pulldown, underhand lat pulldown, reverse grip lat pulldown, close grip lat pulldown':
    `cable 24,2 24,15 | ${SEATED} | ${LATS} | limb 16,26 18,16 | limb 32,26 30,16 | help 19,18 16,25.5 | help 29,18 32,25.5 | gear 13,14.5 35,14.5`,
  'wrist curl, barbell wrist curl':
    `${FOREARM_ON_THIGH} | main 17,26 29,26 | limb 30,26 33,23 | plate 35,20`,
};

// Words that change how it's held, not what the picture shows.
const DETAILS = new Set(['wide', 'medium', 'grip', 'single', 'one', 'arm', 'alternating', 'standing', 'flat']);
const SHORT: Record<string, string> = { db: 'dumbbell', bb: 'barbell' };

// "Cable curls (standing)" and "Standing cable curl" are both "cable curl".
const movement = (name: string | null | undefined) =>
  nameWords(name)
    .map((w) => SHORT[w] || w)
    .filter((w) => !DETAILS.has(w))
    .sort()
    .join(' ');

const BY_MOVEMENT = new Map(Object.entries(PICTURES).flatMap(([names, drawing]) => names.split(', ').map((name) => [movement(name), drawing] as const)));

// The drawing for an exercise's name, or null.
export const pictureFor = (name: string | null | undefined) => BY_MOVEMENT.get(movement(name)) ?? null;
