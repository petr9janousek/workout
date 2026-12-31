// Exercise names: are two of them the same exercise? Used wherever exercises
// are matched by name: how-tos, pictures, search, plan files, a friend's or
// partner's workout. So "OHP", "Military press" and "Overhead press" are one.
//
// Only names for the very same exercise belong in OTHER_NAMES, because their
// history is then shared ("Seated leg curl" is not a "Leg curl").
// Capitals, hyphens, plurals, word order and the short forms in WORDS below
// need no entry: "DB rows" and "Row, dumbbell" are both "Dumbbell row".

const OTHER_NAMES: Record<string, string> = {
  'Ab wheel rollout': 'ab wheel, ab rollout, ab roller',
  'Arnold press': 'dumbbell Arnold press',
  'Assisted dip': 'assisted dip machine',
  'Assisted pull-up': 'assisted pull-up machine',
  'Back extension': 'hyperextension, 45 degree back extension, roman chair back extension',
  'Band pull-apart': 'pull-apart, resistance band pull-apart',
  'Band-assisted pull-up': 'band pull-up, banded pull-up, resistance band pull-up',
  'Barbell curl': 'barbell biceps curl, standing barbell curl',
  'Barbell row': 'bent-over row, bent-over barbell row',
  'Bench dip': 'triceps bench dip, chair dip',
  'Bench press': 'bench, barbell bench, barbell bench press, barbell chest press',
  'Bodyweight squat': 'air squat',
  'Bulgarian split squat': 'Bulgarian squat, dumbbell Bulgarian split squat, rear foot elevated split squat',
  'Cable crunch': 'kneeling cable crunch, rope crunch',
  'Cable curl': 'cable biceps curl, standing cable curl',
  'Cable fly': 'cable crossover, cable chest fly, standing cable fly',
  'Cable lateral raise': 'cable side raise, cable side lateral raise',
  'Cable overhead triceps extension': 'overhead cable extension, rope overhead triceps extension',
  'Cable pull-through': 'pull-through, rope pull-through',
  'Cable woodchop': 'woodchop, woodchopper, cable woodchopper',
  'Calf raise': 'standing calf raise, heel raise',
  'Chest-supported row': 'chest-supported dumbbell row, incline dumbbell row',
  'Clamshell': 'clam',
  'Close-grip bench press': 'close-grip bench, close-grip barbell bench press',
  'Close-grip pulldown': 'close-grip lat pulldown, V-bar pulldown',
  'Concentration curl': 'dumbbell concentration curl',
  'Crunch': 'ab crunch, floor crunch',
  'Dead hang': 'bar hang',
  'Deadlift': 'barbell deadlift, conventional deadlift',
  'Decline bench press': 'decline bench, decline press, decline barbell press, decline barbell bench press',
  'Diamond push-up': 'close-grip push-up, triceps push-up',
  'Dip': 'parallel bar dip, chest dip, bodyweight dip',
  'Dumbbell bench press': 'dumbbell bench, dumbbell chest press',
  'Dumbbell curl': 'biceps curl, dumbbell biceps curl, standing dumbbell curl, alternating dumbbell curl',
  'Dumbbell fly': 'dumbbell chest fly',
  'Dumbbell row': 'single-arm dumbbell row',
  'Dumbbell shoulder press': 'seated dumbbell shoulder press, dumbbell overhead press, seated dumbbell overhead press',
  'EZ bar curl': 'EZ curl, EZ bar biceps curl',
  'EZ bar skullcrusher': 'skullcrusher, lying triceps extension, barbell skullcrusher, EZ bar triceps extension',
  'Face pull': 'cable face pull, rope face pull',
  "Farmer's carry": "farmer's walk, dumbbell farmer's carry",
  'Front raise': 'dumbbell front raise',
  'Front squat': 'barbell front squat',
  'Glute bridge': 'bodyweight glute bridge, hip bridge',
  'Glute kickback': 'cable glute kickback',
  'Goblet squat': 'dumbbell goblet squat, kettlebell goblet squat',
  'Good morning': 'barbell good morning',
  'Hack squat': 'hack squat machine',
  'Hammer curl': 'dumbbell hammer curl',
  'Hanging leg raise': 'hanging straight leg raise',
  'Hip abduction': 'hip abduction machine, seated hip abduction, hip abductor, abductor machine',
  'Hip adduction': 'hip adduction machine, seated hip adduction, hip adductor, adductor machine',
  'Hip thrust': 'barbell hip thrust',
  'Hollow hold': 'hollow body hold',
  'Incline bench press': 'incline press, incline bench, incline barbell press, incline barbell bench press',
  'Incline dumbbell curl': 'incline biceps curl, incline dumbbell biceps curl',
  'Incline dumbbell fly': 'incline fly, incline chest fly',
  'Incline dumbbell press': 'incline dumbbell bench, incline dumbbell bench press, incline dumbbell chest press',
  'Incline machine chest press': 'incline machine press, incline chest press',
  'Inverted row': 'bodyweight row, Australian pull-up',
  'Inverted skullcrusher': 'bodyweight skullcrusher, bodyweight triceps extension',
  'Kettlebell swing': 'Russian kettlebell swing',
  'Lat pulldown': 'pulldown, cable pulldown, cable lat pulldown, wide-grip pulldown, wide-grip lat pulldown',
  'Lateral raise': 'side raise, side lateral raise, dumbbell lateral raise, dumbbell side raise, standing lateral raise',
  'Leg curl': 'lying leg curl, prone leg curl, hamstring curl, lying hamstring curl, leg curl machine',
  'Leg extension': 'quad extension, seated leg extension, leg extension machine',
  'Leg press': 'leg press machine, 45 degree leg press',
  'Leg press calf raise': 'calf press, leg press calf press',
  'Leg raise': 'lying leg raise',
  'Lunge': 'forward lunge, dumbbell lunge',
  'Machine chest press': 'chest press, seated chest press, seated machine chest press',
  'Machine crunch': 'ab machine, ab crunch machine',
  'Machine lateral raise': 'side raise machine',
  'Machine row': 'seated machine row',
  'Machine shoulder press': 'machine overhead press, seated machine shoulder press',
  'Nordic curl': 'Nordic hamstring curl',
  'Overhead press': 'OHP, military press, barbell overhead press, barbell shoulder press, standing overhead press',
  'Overhead triceps extension': 'dumbbell overhead triceps extension, dumbbell triceps extension, overhead extension, French press',
  'Pallof press': 'cable Pallof press',
  'Pec deck': 'machine fly, machine chest fly, butterfly, pec fly, pec fly machine',
  'Plank': 'front plank, forearm plank, elbow plank',
  'Plate pinch hold': 'plate pinch, plate hold',
  'Preacher curl': 'EZ bar preacher curl, barbell preacher curl, Scott curl',
  'Push-up': 'press-up',
  'Reverse curl': 'barbell reverse curl, EZ bar reverse curl',
  'Reverse fly': 'rear delt fly, rear delt raise, dumbbell reverse fly, bent-over reverse fly, bent-over lateral raise, rear lateral raise, bent-over rear delt fly',
  'Reverse lunge': 'dumbbell reverse lunge, backward lunge',
  'Reverse pec deck': 'machine reverse fly, rear delt machine, rear delt fly machine, reverse butterfly, reverse machine fly',
  'Reverse wrist curl': 'barbell reverse wrist curl',
  'Romanian deadlift': 'barbell Romanian deadlift',
  'Russian twist': 'weighted Russian twist',
  'Seated cable row': 'cable row, seated row',
  'Seated dumbbell lateral raise': 'seated lateral raise, seated side raise',
  'Seated leg curl': 'seated hamstring curl, seated leg curl machine',
  'Shoulder external rotation': 'external rotation, cable external rotation, cable shoulder external rotation',
  'Shrug': 'dumbbell shrug',
  'Single-leg Romanian deadlift': 'single-leg deadlift, dumbbell single-leg Romanian deadlift',
  'Sit-up': 'ab sit-up',
  'Smith machine bench press': 'Smith bench press, Smith machine bench',
  'Smith machine squat': 'Smith squat',
  'Squat': 'back squat, barbell squat, barbell back squat',
  'Step-up': 'dumbbell step-up, box step-up',
  'Straight-arm pulldown': 'cable pullover, lat pullover, cable lat pullover, straight-arm cable pulldown, straight-arm lat pulldown',
  'Sumo deadlift': 'barbell sumo deadlift',
  'T-bar row': 'landmine row',
  'Trap bar deadlift': 'hex bar deadlift',
  'Triceps kickback': 'dumbbell kickback, dumbbell triceps kickback',
  'Triceps pushdown': 'pushdown, cable pushdown, rope pushdown, triceps rope pushdown, cable triceps pushdown, triceps pressdown, cable triceps extension',
  'Underhand pulldown': 'underhand lat pulldown, reverse-grip pulldown, reverse-grip lat pulldown',
  'Upright row': 'barbell upright row',
  'Walking lunge': 'dumbbell walking lunge',
  'Wrist curl': 'barbell wrist curl',
};

// Short forms and other spellings of one word ('' = says nothing).
const WORDS: Record<string, string> = {
  db: 'dumbbell', dumbell: 'dumbbell', bb: 'barbell', kb: 'kettlebell', rdl: 'romanian deadlift',
  one: 'single', '1': 'single', flye: 'fly', flie: 'fly', calve: 'calf', abdominal: 'ab', deltoid: 'delt',
  flat: '', the: '', a: '', with: '', on: '', and: '',
};
// Written as one word or two: "pull up", "pullup".
const PAIRS = /\b(pull|push|press|chin|sit|step|cross|roll|skull|dead|bird|wood|kick) (up|down|over|through|apart|out|crusher|lift|bug|dog|chop|chopper|back)\b/g;

// The words of a name, without capitals, punctuation and plurals ("press"
// stays "press"). Letters of any alphabet count.
const plainWords = (name: string | null | undefined) =>
  String(name ?? '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((w) => (/(ss|ch)es$/.test(w) ? w.slice(0, -2) : w.length > 2 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));

const standardWords = (name: string | null | undefined) =>
  plainWords(name)
    .map((w) => WORDS[w] ?? w)
    .filter(Boolean)
    .join(' ')
    .replace(PAIRS, '$1$2')
    .split(' ')
    .filter(Boolean);

// How it's spelled doesn't matter any more, but other names still differ.
const spelling = (name: string | null | undefined) => standardWords(name).sort().join(' ') || String(name ?? '').trim().toLowerCase();

// Every known exercise's names, the main one first.
export const EXERCISE_NAMES = Object.entries(OTHER_NAMES).map(([name, others]) => [name, ...others.split(', ')]);
const BY_SPELLING = new Map(EXERCISE_NAMES.flatMap((names) => names.map((n) => [spelling(n), names] as const)));
const namesOf = (name: string | null | undefined) => BY_SPELLING.get(spelling(name)) ?? [String(name ?? '')];

// The name the app uses for an exercise: "OHP" → "Overhead press". Your own
// exercises keep theirs.
export const mainName = (name: string | null | undefined) => namesOf(name)[0];

// For comparing: the same for every name of the same exercise.
export const nameKey = (name: string | null | undefined) => spelling(mainName(name));

// Does this one name match a search? Part of it as typed ("dumb"), or every
// word typed, in any order ("curls db" finds "Dumbbell curl").
function matches(name: string, query: string) {
  const q = query.trim().toLowerCase();
  if (name.toLowerCase().includes(q)) return true;
  const typed = plainWords(q).join('');
  if (!typed) return false;
  const words = standardWords(name);
  return plainWords(name).join('').includes(typed) || standardWords(q).every((w) => words.some((n) => n.startsWith(w)));
}

// The name a search finds an exercise by: its own, else another name of it
// ("military" finds "Overhead press" as "military press"), else null.
export function foundAs(name: string, query: string): string | null {
  if (matches(name, query)) return name;
  if (query.trim().length < 3) return null;
  return namesOf(name).find((other) => matches(other, query)) ?? null;
}
