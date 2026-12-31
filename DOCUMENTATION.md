# Workout: developer documentation

How to run, change and publish the app. For what the app is, see the [README](README.md).

**Contents:** [Setup](#1-one-time-setup-on-windows) · [Run](#2-run-it-on-your-computer) · [Publish](#3-put-it-online-free-github-pages) · [Install](#4-install-it-on-the-phones) · [Code](#how-the-code-is-organised) · [Tests](#tests) · [Features in detail](#features-in-detail)

## 1. One-time setup on Windows

You need **Node.js 20.19 or newer** and **Git**. Open a terminal in VS Code (*Terminal → New Terminal*) and check:

```
node -v
git --version
```

If `node -v` shows something older than v20.19 (or "not recognized"), install the **LTS** version from <https://nodejs.org>, then close and reopen VS Code.

> If PowerShell says *"running scripts is disabled on this system"* when you run `npm`, run this once and try again:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

Then, in this folder, download the libraries the project uses (into a `node_modules` folder):

```
npm install
```

## 2. Run it on your computer

```
npm run dev
```

Open the `http://localhost:5173` link it prints. To see it phone-sized in Chrome, press **F12**, then **Ctrl+Shift+M**.

While this runs, every time you save a file the page updates by itself. Stop it with **Ctrl+C**.

**Trying it on a phone during development:** the terminal also prints a `Network:` address like `http://192.168.1.23:5173`. Open that on a phone on the same Wi-Fi. If Windows asks about the firewall, allow access on private networks. This is fine for testing, but it can't be *installed* from there: that needs the real https address from step 3.

**Train together on two phones** needs the relay ([relay/README.md](relay/README.md)) and an https address: phones don't allow the camera or the encryption on a plain `http://192.168…` address. `npm run deploy:test` builds the app with `.env.development.local` (the relay's address) and puts it on the test site, https://workout-test.pages.dev, without touching the real app. On one computer, `npm run dev` in two windows works too (one of them private): link with "Not together? Send it as a file" and "Got a file instead? Open it".

## 3. Put it online (free, GitHub Pages)

The phones need to load the app once from an https address. GitHub hosts it for free. Only the app's code goes there, never your workouts.

1. On <https://github.com>, create a new **public** repository, e.g. `workout`. Don't add a README.
2. In this folder:
   ```
   git init
   git add .
   git commit -m "First version"
   git branch -M main
   git remote add origin https://github.com/YOUR-NAME/workout.git
   git push -u origin main
   ```
3. On GitHub, open the repository → **Settings → Pages**, and under *Build and deployment → Source* choose **GitHub Actions**.
4. Open the **Actions** tab. The *Deploy to GitHub Pages* job runs, and after about a minute the app is live at
   `https://YOUR-NAME.github.io/workout/`

From then on, every `git push` publishes the new version automatically. That's what `.github/workflows/deploy.yml` does.

## 4. Install it on the phones

- **Pixel (Chrome):** open the link → ⋮ menu → **Install app** (or *Add to home screen*).
- **iPhone (Safari, not Chrome):** open the link → **Share** button → **Add to Home Screen**.

Always open it from the home-screen icon. On iPhone, the home-screen app keeps its data separately from Safari, and that's the copy that is protected from automatic clean-up.

**Updates:** after you push, the phones switch to the new version by themselves (when the app goes to the background, or right after opening it; see `src/updates.ts`).

**Backups:** *Settings → Save backup* saves a file you can keep in Files or Google Drive. *Restore from backup* loads it back, for example on a new phone.

---

## How the code is organised

The app is a React app, written in TypeScript (no classes). The code is in three layers. Each layer only uses the layers below it:

```
 screens/  components/  hooks/     what you see: React components (functions that return the screen)
        │  read data with useData(), change it with actions.…
        ▼
 data/                             the store: keeps all data in memory, saves changes to the phone
        │
        ▼
 model/                            the rules: plain data + pure functions, no screen, no database
```

- **model/** is the core: what a workout or a set is, how totals, progress suggestions and muscle counts are worked out. It's all *pure functions*: data in, data out, nothing else. That's what makes it easy to test, and the place to look first when the app calculates something wrong.
- **data/** owns the data. `DataProvider.tsx` loads everything from the phone's database once, keeps it in memory, and saves every change. Any component gets it with `useData()`:
  ```ts
  const { workouts, settings, exercisesById, actions } = useData();
  actions.saveWorkout(workout);
  ```
  Data is never changed in place: changes always build a new object (`{ ...workout, notes }`). React notices changes by checking whether it's a *different object*, so this is how the screen knows to update.
- **screens/** and **components/** are the UI. A component is a function that gets data and returns what to show; React calls it again whenever the data changes.
- **Navigation:** four tabs, each with one job: **Home** (today, and the workout itself while one runs), **Progress** (you over time: calendar, all workouts, exercises), **Plans** (your plans, or with the switch on top every exercise and how to do it) and **Settings** (Friends first, folded). Every screen has its own address after `#` (e.g. `#/progress/workout/<id>/edit`), so the phone's back button works. See `src/hooks/useRoute.ts`; each tab's main file lists its addresses.
- **Where state lives**, from lasting to short: the database (`actions.…`, real data); `useRemembered` (this phone, between visits: a folded card; `data/local.ts`); `useSessionState` (until the app is closed: whose page a workout shows, the stopwatch); `useState` (while the screen is open).
- **Types:** the shapes of the data (a workout, a set, a plan, the settings…) are in `src/model/types.ts`, and every function and component says what it takes. `npm run typecheck` checks it all (the app, its tests and the relay) in a few seconds. `npm run lint` (ESLint) checks what types don't: the rules of React hooks, unused code, common mistakes. `npm run build` runs both first, so a mistake stops the deploy instead of reaching the phones. Data from outside (a backup file, a scanned code, the relay) is checked where it comes in (`readBackup`, `migrate`, `readLinkCode`) before it's treated as typed.
- **Effects** list everything they react to. What an effect only *reads* (the latest settings, a callback) goes in a `useEffectEvent` (React 19.2), so nothing is left out of the list by hand. A value that follows a prop is adjusted while drawing, not in an effect afterwards (`NumberInput`).

```
index.html                 The page the browser loads first; shows errors instead of a blank page
vite.config.ts             Build settings, and the PWA settings (app name, icon, colours, offline)
tsconfig.json              Type checking (strict; relay/ has its own)
eslint.config.ts           Code checks (npm run lint)
public/                    Icons, copied as-is
src/
  main.tsx                 Starting point: starts React and the update checks
  version.ts               The version number (shown in Settings)
  updates.ts               Installs new versions quietly (service worker)
  analytics.ts             Anonymous counts (GoatCounter; the script is in index.html)
  vite-env.d.ts            Types for what the build and index.html provide (VITE_RELAY_URL, window.showStartupError…)
  css-vars.d.ts            Lets style={{ '--person': colour }} pass the type check
  App.tsx                  The frame: current screen + tab bar (+ the rest timer during a workout, a banner if saving fails)
  styles/                  All the look, one file per part: index.css imports them in order (it matters: later wins);
                           base.css (colours and sizes at the top, layout, cards, buttons, shared parts), home, workout, progress,
                           plans, exercises, settings, narrow (small screens), coach, together
  assets/                  Pictures bundled with the app (the welcome photo)

  model/                   ── the rules (pure functions, tested) ──
    types.ts               The data's types: exercise, set, workout, plan, settings, friend… (each with the file that explains it)
    format.ts              Numbers and dates to text (counts with their word, changes as %), typed text to numbers
    ids.ts                 Unique ids
    exercises.ts           Exercises and their 4 types, starter list, guessing the type from the name, finding yours by name
    sets.ts                Sets: creating, showing ("60 kg × 8 @8"), comparing with last time, planned (grey) values
    workouts.ts            Workouts: finishing, totals, history of an exercise
    progression.ts         "What to try next time": reading a session (your weight, reps, level), the two styles, rep ranges
    coach.ts               The coach in Plans: tips from your plan and training (stuck exercises, sets per muscle, tests, RPE), test results, going well
    plans.ts               Plans: days in order, which day is next, starting a plan day, minutes per session
    photos.ts              Progress photos: light, "Week 6", the body weight near a photo (storage: data/photos.ts)
    supersets.ts           Supersets: two exercises back to back (linking, moving a pair as one, what's next after a set)
    planTemplates.ts       The ready-made plans, and the research they're based on (~10 sets per muscle a week)
    extras.ts              Healthy extras: the core / grip / upper back / balance finisher
    planFile.ts            Plan files: sharing a plan with someone, importing one
    partner.ts             Train together: a partner's code (pass), her part of your workout, handing it over, importing it, taking turns, partners' colours
    together.ts            Train together on two phones: linking codes, what a phone shares with its linked friend (its workout, drawn there read-only), who's training
    bodyWeight.ts          Body weight log: one entry per day, the 30-day change
    activities.ts          Other activities (run, swim…): types, effort, what counts as an active day, WHO minutes
    muscles.ts             Which muscles an exercise works, sets per muscle, map colours
    calendar.ts            Days, weeks and months: training days, weekly counts, streaks, weekly goal
    settings.ts            Settings and their defaults, weight jumps (weightStepFor), rest time
    records.ts             Personal records: which sets beat everything before, records in a workout / this week
    tips.ts                How to do the built-in exercises: three cues and the common mistake each
    pictures.ts            Small pictures of exercises in lists, as text, and finding one by name (drawn by ExercisePicture.tsx)
    names.ts               Exercise names: which ones are the same exercise (other names, short forms), and finding one in a search
    catalog.ts             The one list of exercises: yours, and the others the app knows (one per how-to)
    warmup.ts              Warm-up moves and stretches (with how-to), and which ones a workout gets from its muscles
    *.test.ts              Tests (see below); testing.ts builds whole example objects for them

  data/                    ── the data ──
    DataProvider.tsx       The store: loads, keeps and saves all data; useData()
    db.ts                  The phone's database (IndexedDB)
    migrations.ts          Updates data saved by older versions of the app
    backup.ts              Backup files: making, reading, sharing (the format: BACKUP-FORMAT.md)
    sampleData.ts          Sample data for testing (Settings → For testing; only on localhost / npm run dev)
    transfer.ts            Data ⇄ a few hundred bytes for a QR code (JSON, deflated); the channel can change later
    vault.ts               Backups on the relay: recovery codes, locking (PBKDF2 + AES-GCM), saving and opening copies
    relay.ts               The relay for two phones (relay/README.md): encryption, writing your slot, the friend's live
    local.ts               Small things remembered on this phone (localStorage, as JSON; never throws): folded cards, what was seen

  hooks/                   ── small reusable React helpers ──
    useRoute.ts            Navigation and the back button
    useNow.ts              The current time, ticking (timers)
    useRemembered.ts       State remembered on this phone between visits (e.g. folded cards; local.ts)
    useSessionState.ts     State that outlives its screen until the app closes (whose page a workout shows, the stopwatch)
    store.ts               createStore: a value outside React that screens follow (the open dialog, photos, the backup status)
    useAutoBackup.ts       Automatic backup: a locked copy to the relay after changes (vault.ts)
    useSaveBackup.ts       Save a backup file (used by Settings and the reminder on Home)
    useStartWorkout.ts     Start a workout from another screen (plan day, repeat); one at a time
    useWakeLock.ts         Keep the screen on during a workout
    useForgottenWorkout.ts A workout left running finishes by itself, 2 hours after anything last happened in it
    useFriend.ts           Train together on two phones: the friend's slot, live; yours, written as you log

  components/              ── pieces used by several screens ──
    ui/                    Tour (the walkthrough overlay), Icon, ChipGroup (pill buttons), NumberInput (+ ± input), BackButton, Suggestion, FitHeading, Firework, DaysPicker, CardTitle (title + "?" hint), FoldCard (a card that folds open), FriendAvatar (a linked friend's initial in their colour), People (names on top and pages side by side: workouts with partners, Progress with friends),
                           LinkCard (a card that opens another page), NotFound (a deleted plan, exercise or workout),
                           QrCode (show a code), ScanCode (camera, or a file instead; the QR libraries load only when used);
                           sportIcons.ts (activity icons from Tabler Icons, MIT license)
    charts/                BodyFigure (the drawing, + bodyShapes.ts with the female version) used by BodyMap (heat map) and MusclePicker (tap to pick muscles);
                           MuscleCard, LineChart, ExerciseChart (an exercise's chart with its switch); WeekStrip, MonthCalendar, WeeksChart, HabitCard (training habit); BodyWeightCard; FriendStatsCard (a friend's numbers next to yours, on their Progress page)
    workout/               WorkoutEditor → ExerciseCard → CoachLine + SetRow; RestTimer; ExerciseFinder (the list of exercises, for the Exercises tab and ExercisePicker); ExercisePicture; HowTo; CreateExercise; Totals;
                           WorkoutSummary (totals, change since last time, records); SessionRow (a workout or activity in a list);
                           FriendWorkout (a linked friend's workout, read-only); SameAsYou (a partner starts with your exercises);
                           MovesCard (the warm-up / stretching checklist); FriendPage (around a linked friend's page: live or away, messages);
                           TogetherRow (Train together on top of your page); Stopwatch (the big one, from the workout clock); TogetherLive (the shared workout for the
                           whole app: sending, reading, the friend's notes on top)

  screens/                 ── one folder per tab, plus the screens they share ──
    home/                  HomeScreen → Home (today) with PlanCard (the plan's day) and ThisWeek (the news), Welcome (new phone: one screen), FinishSummary (after Finish), TogetherActions (Train together under Start), TogetherScreen (your code, get your workout),
                           LinkFriend (link a friend's phone), JoinFriend (join their workout),
                           HandOverScreen (a partner's finished workout as a code); or the workout
    workout/               ActiveWorkout (the workout in progress, shown on Home; whose page is shown: shownPerson.ts), PartnerJoin (add a training partner)
    progress/              ProgressScreen (you and linked friends side by side; calendar, all workouts) → ExerciseList (exercises that open into a chart), WorkoutDetail, FriendProgress (a friend's page)
    plans/                 PlansScreen → PlansHome (the Plans | Exercises switch) → PlanList (my plans), CoachView (the coach's tips, in Progress → Coach), PlanLibrary (ready-made), NewPlan (my own), PlanOverview, DayEditor
    exercises/             ExerciseLibrary (Plans → Exercises) → ExercisePage (How to page ⇄ Progress page) → ExerciseEditor; MovePage (a warm-up move or stretch)
    activities/            ActivityForm (log or edit an activity), ActivityDetail
    settings/              SettingsScreen (the Settings tab) → FriendsSection (Friends, folded), BackupSettings; Train together pages open here too (TogetherScreen)
```

**Where to change things**

- Colours, sizes, spacing → `src/styles/`. The main colours are at the top of `base.css` (`--accent` is the orange, `--heat-*` the muscle map); each part of the app has its own file.
- Wording on a screen → the matching file in `src/screens/`
- How-to tips for an exercise → `TIPS` in `src/model/tips.ts`
- An exercise's small picture → `PICTURES` in `src/model/pictures.ts` (exercises that look the same go in front, after commas)
- Another name for an exercise → `OTHER_NAMES` in `src/model/names.ts`
- A new exercise in the library → a how-to in `tips.ts`, a picture in `pictures.ts`, its other names in `names.ts` (the tests tell you what's missing)
- How suggestions work → `src/model/progression.ts` (and its tests)
- What the coach recommends, and when → `src/model/coach.ts` (its constants on top, and `coach.test.ts`)
- Which muscles an exercise works → `RULES` in `src/model/muscles.ts`
- Automatic weight jumps → `AUTO_STEPS` in `src/model/settings.ts`; automatic rest → `restTarget` in the same file (which exercises count as big lifts → `isBigLift` in `src/model/exercises.ts`)
- The shape of the female figure → `FEMALE_WIDTH` in `src/components/charts/bodyShapes.ts` (how much narrower or wider the body is at each height)
- The ready-made plans → `PLAN_TEMPLATES` in `src/model/planTemplates.ts`. The tests check every plan gives each main muscle about 10 sets a week (8–13), or what its `focus` says. Run `npm test` after changing one
- The healthy extras → `EXTRAS` in `src/model/extras.ts`
- How long a session is estimated to take → `sessionMinutes` in `src/model/plans.ts`
- The starting list of exercises → `STARTER_EXERCISES` in `src/model/exercises.ts` (only for a fresh install)
- A new setting → add it with its default to `src/model/settings.ts`, then use `settings.yourSetting` and `actions.setSetting('yourSetting', value)`
- App name or icon on the home screen → `vite.config.ts` and the files in `public/`

**How data is stored:** a workout is one record (`Workout` in `src/model/types.ts`):

```ts
{
  id: "…", startedAt: "2026-10-22T18:30:00Z", finishedAt: "…",   // finishedAt: null while in progress
  notes: "",
  entries: [
    { id: "…", exerciseId: "…", suggestion: null,
      sets: [ { id: "…", weight: 60, reps: 8, time: null, rpe: 8, done: true, doneAt: "…" }, … ] }
  ]
}
```

Numbers are numbers; an empty field is `null`. Only ticked ✓ sets count, and unticked ones are dropped when the workout is finished.

**Releasing a new version:** just push. The deploy runs the tests first (a failing test stops it, so a version that would break saved data never reaches the phones), and the phones switch to the new version by themselves. Raise `APP_VERSION` in `src/version.ts` when you want to see which version a phone runs.

**Changing how data is stored:** raise `SCHEMA_VERSION` in `src/data/migrations.ts` and add the conversion to `migrate()`. It runs when the app starts and when a backup is restored, so the phones' existing data and old backup files keep working. Add a test for it in `migrations.test.ts`.

## Tests

```
npm test
```

runs all tests in a second or two and prints what passed. Each test is a short, plain-language scenario, for example *"adds a rep each session, confirms the goal once, then adds weight and goes back to the starting reps"*. The tests sit next to the code they check:

| File | What it checks |
|---|---|
| `model/progression.test.ts` | Reading a session (the weight of most sets, the level from weight × reps + reps left), both styles, rep ranges, even sets, RPE showing reps to spare, heavier by level (up to 3 steps, at most 10%), big jumps for light dumbbells, the safety rules (most sets at RPE 9.5+, dropping reps, an off day, two weak sessions, plateaus), assisted / bodyweight / timed exercises, starting an exercise in today's workout (as grey plans) |
| `model/workouts.test.ts` | Finishing a workout, totals, an exercise's history, the last time of the same plan day, the remembered list of finished workouts; a forgotten workout (when it last saw you, 2 hours later it's forgotten) |
| `model/plans.test.ts` | Which plan day is next, starting a plan day, editing days; every ready-made plan gives each main muscle ~10 sets a week (or what its focus says); more days = shorter sessions; healthy extras rotate and are marked; plans for your body come first |
| `data/sampleData.test.ts` | The sample data looks like real data: current format, exercises exist, ~8 weeks of workouts, a streak, body weight |
| `model/planFile.test.ts` | Sharing a plan: names, sets, extras and muscles survive; the other phone reuses its exercises and creates missing ones; clear messages for wrong files |
| `model/sets.test.ts` | Reading typed numbers ("62,5"), showing sets and grouped set lists, ▲▼ comparisons; planned values: ticking takes them, typing wins, typing plans the empty sets below |
| `model/muscles.test.ts` | Guessing muscles, main and helping muscle names, counting sets per muscle, map colours, searching the exercise library, suggesting a swap for the same muscles |
| `model/catalog.test.ts` | Names of the same exercise (and different ones staying apart), search by any name, yours and the app's as one list, what can be deleted |
| `model/pictures.test.ts` | Finding an exercise's picture by name: other names for the same thing, never another movement or equipment |
| `model/records.test.ts` | Which sets are personal records: heavier, more reps, longer holds, assisted; one trophy per exercise in a workout (the best record set); none the first time; records of a workout and of the last days |
| `model/partner.test.ts` | Train together: her code carries her plan day exactly as her app plans it, enough history for "last time" and trophies, fits one QR code; only ticked sets are handed over; on her phone exercises match by name or are created, her plan day counts, the same workout can't be added twice |
| `model/together.test.ts` | Train together on two phones: link codes read back (and explain wrong ones), the friend picked last, the workout goes as it is (without partners on your phone), it draws on the friend's phone with your exercises and last time, training ends after 4 hours, doing their workout matches exercises by name; friends' colours, the other phone's slot; progress numbers: this week, streak, active days, records, strength against the 4 weeks before |
| `relay/src/room.test.ts` | The relay: each phone's slot keeps its latest text and time, the live messages (all slots and who's connected, a changed slot, a phone coming or going), removing a slot, refusing bad slots, empty or huge texts, more than 8 phones |
| `model/tips.test.ts` | Every exercise the app creates (starter list, plans, extras) has how-to tips |
| `model/bodyWeight.test.ts` | One body weight per day, removing a day, the change over 30 days |
| `model/activities.test.ts` | Activities of 20+ minutes count as active days (one per day), easy / moderate / hard WHO minutes, calendar day kinds, they survive backup and restore |
| `model/settings.test.ts` | Automatic weight jumps, an exercise's own jump, automatic rest (2:00 big lifts, 1:30 the rest) |
| `model/calendar.test.ts` | Weeks start on Monday, training days per week, streaks (rest days don't break them, a missed week does), the weekly goal |
| `data/migrations.test.ts` | Data and backups from older versions still load correctly; a workout in progress survives a backup (grey plans, coach line, name); when to remind about a backup |

Run them before pushing a change to the rules in `model/`. When a test fails, it shows which scenario broke and the expected and actual values. `npm run test:watch` re-runs them on every save while you work.

---

## Features in detail

Everything the app does, roughly newest first. Planned next: see [ROADMAP.md](ROADMAP.md).

- **Not released yet, automatic backup and moving to a new phone** (with the relay): Settings → Backup → **Automatic backup → Turn on** makes a **recovery code** (like `V5WS-8GY3-EEY2-K05D`) and shows it with its QR code, **Save password** (the phone offers to keep it with its passwords) and **Copy**. From then on, a few seconds after something changes (a finished workout, a plan, a setting; not during a workout, at most once a minute), a copy goes to the relay, locked on the phone with a key made from the code: nobody without it can open it. The relay keeps the newest 3. Settings shows when it was last saved; **Show my recovery code**, **Turn off** (deletes the copies). The backup reminder on Home doesn't show while it's on. **Restore with a code** (on any phone, also a new one): type the code (or the phone fills it in from its passwords) or scan its QR code, pick a copy (newest first), restore; the new phone goes on backing up with the same code. **Move to a new phone**: the old phone shows a one-time QR code (and the code as text), good for a day; the new phone scans or types it in Restore with a code. No account anywhere (`data/vault.ts`, `hooks/useAutoBackup.ts`, `screens/settings/BackupOnline.tsx`, `relay/src/vault.ts`).
- **Not released yet, saving backups:** **Save backup** now downloads the file (Android, computers: it lands in Downloads) instead of opening the share sheet; "Or send it somewhere (Drive, mail…)" still opens it. On iPhones it stays the share sheet (its Save to Files is how files are kept there). The photos file the same. The backup reminder on Home and Settings → Backup now say that removing the app's icon deletes the workouts.
- **Not released yet:** one trophy per exercise in a workout (the best of its record sets; it moves to a better set). The trophy is gold again (it had turned green by mistake), and 🎉 on a friend's page sits in a grey button like the others.
- **Not released yet, progress photos.** A **Progress photos** card on your Progress page, under body weight, folded shut each time the app opens (privacy, and the photos load only when it's opened; its number says how many): the first photo and the newest side by side ("First", "Week 6"), **Take a photo**, and All. The camera opens full screen with the front camera (prop the phone up and see yourself; the switch at the top right uses the back one) and a timer (No timer / 5 s / 10 s, with a beep each second; both remembered). Last time's photo shows faintly over the camera, so you stand where you were: same distance, same framing. The first time, dashed lines for head, feet and the middle instead. Then **Retake** or **Save**. The photos page shows the newest big, with the week, date and the body weight logged that day (±3 days), and all photos small underneath, the first on the left and the newest on the right (scrolled to it): tap one to show it (or swipe the big one). **Compare two** shows two side by side, older on the left, with a line to drag across: the one shown, and the first photo until you tap another. **Adjust** (the sliders icon) straightens the photo (±10°, for a phone that leaned), makes it brighter or darker, and warmer or cooler, so photos from different light look alike. The photo itself stays as taken: the adjustments are kept with it and can be reset any time (`components/photos/PhotoView.tsx`). Photos stay on the phone only, in their own place in the database (`data/photos.ts`, `db.ts` version 3), not loaded at start and never sent anywhere. Settings → Backup has their own file (it counts them without loading them): **Save photos** / **Restore photos** (restoring adds the ones missing; nothing is replaced). The photos page and camera load only when opened.
- **Not released yet, exercise pictures, one list.** Exercises in lists have a small picture: the pose, the equipment, and the muscles in the muscle map's reds (`model/pictures.ts`): every one the app knows. Found by name, also for exercises you added yourself when it's the same movement with the same equipment ("EZ bar curl" gets the barbell curl); anything else shows its main muscle on the muscle figure. Add exercise and Swap use the same list as Plans → Exercises (`ExerciseFinder`), so they have the muscle filter and how often you did each too, and an ⓘ that opens the how-to under a row.
- **Not released yet, bigger exercise library, other names.** The app knows 128 exercises (was 59), each with a how-to and a picture: the common machine, cable, dumbbell, bodyweight and core ones. They're **one list** with yours, A to Z (`model/catalog.ts`): tap one to open its page. Looking adds nothing; one of the app's is stored as yours once you put it in a workout or a plan, write a note or edit it. The app's own can't be deleted (they'd still be in the list), only yours, or one you have twice. **Different names for the same exercise are one** (`model/names.ts`): capitals, hyphens, plurals, word order and short forms ("DB rows", "RDL") never matter, and a table lists the real other names ("Military press", "OHP" = Overhead press). So an exercise you already have isn't offered or added again under another name (search, plan files, ready-made plans, a friend's or partner's workout), a search finds it by any of them ("Also called military press"), and yours gets the how-to and picture. Your own names, history, types and muscles stay as they are, and two you already have stay two. Fixed guesses: reverse flies count for the rear shoulders (were chest), close-grip bench for triceps, hanging leg raises are logged as reps (were timed). Settings loads only when opened, so the app starts faster.
- **Not released yet, supersets.** Two exercises done back to back, resting only after both (pairs only). In a plan day, a grey line runs along the pair with a **Superset** chip between the two; **Supersets** by the Exercises heading shows a link chip between every two exercises, with one line saying what a superset is (tap a chip to link them, tap Superset to undo), **Done** hides them. Moving one of a pair up or down moves the pair; inside it, it swaps the two. A new exercise goes after a pair, not between. In a workout, the pair sits in one frame ("Superset · rest after both", with Unlink), its cards a touch lighter. **Superset** under an exercise's sets asks which other exercise of the workout goes with it (the workout isn't always in the right order for it): that one moves right after it. Under each exercise's sets there's now one row: Add set, then Note (today's note opens below it), Swap and Superset; only the bin stays next to the name, so long names fit (on phones under 380 px Note and Swap are icons only). After a set of the first, there's no rest timer: the card above the tabs says "Now: Incline bench press" for 5 seconds and goes away; after the second, the normal rest. A partner doing the same workout on your phone gets each pair the other way round (you on the first while they're on the second), and taking turns passes to them on whichever of the two they have fewer sets of. Ready-made plans pair a few small exercises of different muscles near the end (curls with triceps, lateral raises with triceps, face pulls with curls, leg extension with leg curl), never the big lifts and not in the beginner plans; only plans picked from now on get them. The time estimate counts one rest per round of a superset, so those days show a few minutes shorter. Supersets go along in plan files and partners' workouts, and stay in finished workouts (`model/supersets.ts`: both items or entries carry the same short `superset` value, and only count while next to each other).
- **Not released yet, titles as switches.** Plans, Progress and Settings have their title as the switch between their pages: PLANS | EXERCISES, PROGRESS | COACH (the coach's tip count by it), SETTINGS | FRIENDS (`components/ui/TitleTabs.tsx`): the width in halves, the page on screen white with an orange line. Swipe sideways between them too (`components/ui/SwipePages.tsx`, which PeoplePages now uses). On Progress the swipe goes through you and each friend, then the Coach; the names show on the people's pages only.
- **Not released yet, fix: Finish workout did nothing on some iPhones.** Safari on iPhone sometimes stops showing the browser's own confirm() and alert() (after going back and forth in the app's history); confirm() then answers "no" at once without showing anything, so the "…sets not ticked… Finish workout?" question never appeared and Finish did nothing. Every question is now the app's own dialog (`components/ui/Dialog.tsx`: `ask()`, `tell()`), with named buttons (Finish, Discard, Delete…).
- **Not released yet, one meaning per look** (the rules are at the top of `styles/base.css`). Things waiting for you (a partner's workout to hand over, a workout the app finished, a plan ready) are orange-outlined notice cards; the backup reminder is the same card in yellow. Grey badges are information ("Healthy extra" was green). Gold is only for records (`--record`). In a plan, only the next day's number is orange. Corners: cards `--radius`, everything inside them `--radius-sm`, chips and badges round. The orange top line on Home's plan card is gone (the badges say it). A plan day's exercises show their muscles and type tag like every other exercise list.
- **Not released yet, Home is for starting.** The week strip and this week's records left Home: the records are a card on your Progress page, under the habit card (`screens/progress/RecentRecords.tsx`); the calendar there already shows the week. From the coach, Home shows only what's for your next workout: a test set to add (the same card as in Progress → Coach, its explanation behind a "?"), and a Coach card, always there for now, with how many other tips there are. The coach moved to Progress (`hooks/useCoachReport.ts`).
- **Not released yet, finding exercises, Suggestions card.** Searching for an exercise (adding one to a workout or a plan, or Plans → Exercises) also finds the ones the app knows with a how-to, with type and muscles guessed from the name. Names match whatever the capitalisation, hyphens or plural (`nameKey` in `names.ts`): "hammer curls" finds Hammer curl, "pushups" Push-up, and how-tos are found the same way for exercises you made yourself. Create a new one only shows when the name is neither yours nor a known one, under the results. Settings: RPE, progression style, rep range, weight increase, rest and the Coach are together in one **Suggestions** card (open at first, folds shut). Two training partners' names always fit next to the clock, also on a 320 px phone. The Train together card on top of a workout has a × that hides it for that workout (the next one shows it again).
- **Not released yet, Progress with friends and opening exercises.** With linked friends, Progress works like a workout with partners (the same parts, `components/ui/People.tsx`): names on top in each person's colour with this week against the goal ("2/3 this week"), and everyone's page side by side: tap a name or swipe. A friend's page has the same parts as yours, in the same order: the **training habit** card with their calendar and last 12 weeks (in their colour), their **muscles this week** (their figure), then their **numbers next to yours**. All from what their phone shares, never their workouts or exercises: `progressStats` in `model/together.ts` sends a summary (`best`, `days`, `muscles` and `body` added to the numbers; an older app sends only the numbers and the page says so). Your page: habit, body weight, muscles, **Exercises**, then All workouts last. An exercise opens in place: its chart with the same switch as its page (Heaviest set, Est. 1-rep max, Volume, Total reps…; the choice is remembered), Next and Last time, and "Show more" for its page (records, every session). Coach: Tests and Going well are always shown, with a "?" and what will show up; with no tips, a card says so. Tests for every kind of exercise: bodyweight and assisted get max reps, holds max time; the next plan starts from the normal sets, not the test.
- **Not released yet, the coach.** Plans has a third view, **Plans | Coach | Exercises**; Coach shows a number when it has tips. It's a recommendation list, not a chat: each tip says what and why, with one button to apply it and **Not now** (hides it for 4 weeks). Nothing changes until you tap. It looks at your active plan and your last 8 weeks (`model/coach.ts`):
  - **Stuck:** a plan exercise with no better level over its last 4 sessions (3+ weeks): 4 weeks at another rep range (Standard ↔ Heavier) for that exercise only, then back by itself. A change of reps is the usual coach's fix for a plateau.
  - **Sets a week per muscle:** too few for a main muscle (by the plan's own targets for a ready-made plan, else 8–20): a set more on up to 2 of its exercises, or one of its exercises added to the lightest day; far too many: a set less.
  - **A test:** a main lift done 3+ times with no test for 8 weeks: once, its next workout's last set is a test, as many reps as you can (a second line under the coach line, the same grey with an orange flask: "Set 3 is a test: max reps"; that set has the flask too, also in history, and its reps show "max". Open it for what to do and why, and "Not today": a normal set, the test kept for next time). Ticked or put off, the line goes; the result (reps, estimated max, change since the last test) is in Progress → Coach. Like any set, it can be a record, and the suggestions count it. One test waits at a time.
  - **Your RPE:** when tests show you had clearly more (or fewer) reps left than your RPE said (3+ reps in one test, 2+ on average over up to 3), it offers to count that in when reading RPE (`settings.rpeOffset`).
  - Below the tips: **Applied** (a test waiting, an exercise's own rep range until a date, the RPE correction, each with Cancel or Stop), **Tests** (each test with its estimated 1-rep max and the change since the last one) and **Going well** (the most improved exercises in 8 weeks). No tips about rest times: sets are often ticked all at once.
  - **Settings → Coach:** Show in Progress or Hide. Hidden, its planned tests, rep ranges and RPE correction stop too.
- **Not released yet, smarter suggestions.** The "what to try next time" logic was rebuilt (`model/progression.ts`), research-based and tested on real history:
  - **Reads a session sensibly:** your weight is the one of most sets (a lighter warm-up set, a heavier first set or a drop set no longer steers it); your **level** is an estimated max from weight × reps plus the reps you had left by RPE (RPE 8 = 2 left; Epley formula), so "less weight, more reps" is judged fairly.
  - **Planned from your weight:** "One more rep: 18 kg × 11, 11, 11", never "20 × 11 · 18 × 10, 10". A set at your limit (RPE 9.5+) stays as it was, the others get a rep (2 when it felt easy); fewer reps than the time before means the better session again.
  - **Rep ranges** (Settings → Rep range): Standard (big lifts 8–12, the rest 10–15), Heavier (5–8, 8–12) or Lighter (12–15, 15–20). At the top of the range on every set: heavier, with the reps your level allows there (about 2 left in the tank), up to 3 steps and at most 10% at once (one step without RPE, after confirming once: the 2-for-2 rule). RPE showing reps to spare: more reps, or heavier straight away. A step too big for light dumbbells (4 → 5 kg): a rep more first.
  - **Safety:** most sets at RPE 9.5+, or fewer reps than the time before: the same again (one set at RPE 10 doesn't stop progress any more). A clearly weaker session within 2 weeks is taken as an **off day**: the session before again. Two weak sessions in a row, or 4 without progress: a step lighter.
  - **Two styles** (Settings → Progression style): Reps, then weight (default) and Weight only. "By RPE" is gone: RPE is always used when you log it (a phone set to it switches to the default).
- **Not released yet, four tabs: Home, Progress, Plans, Settings.** Exercises moved into Plans: a **Plans | Exercises** switch on top (remembered) shows your plans or every exercise; an exercise opens its how-to page as before. **Settings** is a tab now, with **Friends** first as a fold (your name, since that's what it's for, then your linked friends, their colours, sharing your progress, Link a friend, and the one-phone codes); Home no longer ends with Friends and Settings. Old addresses (`#/exercises/…`, `#/home/settings`, `#/home/friends`) still open the right place. The walkthrough goes Home → Progress → Plans → the Exercises switch, then points at Settings.
- **Not released yet, a big stopwatch and iPhone fixes:** the workout clock on top is a button (orange, with a stopwatch icon, like the tab bar's clock); tap it for a full-screen **stopwatch** readable from across the room: Start, Pause, Go on, Reset, the workout's time small on top, the screen kept on. It keeps running when closed or on another tab, for that workout. The names on top share the width and show only the sets ("25/31 sets"; the kg made them too wide, "…" if still too long), so they no longer hide under the clock. On iPhone the workout's title is whole again (a strip meant to cover the status bar while scrolling covered the title's bottom half); the strip now sits fixed at the top of every screen.
- **Not released yet, forgotten workouts finish by themselves:** a workout left running ends **2 hours after anything last happened in it** (a set ticked, anything typed or tapped), at that moment, as if Finish had been tapped then: sets not ticked are left out, partners' workouts on this phone go to the hand-over list, a linked friend's phone hears it's over, and with nothing ticked at all it's discarded. The app can't run while it's closed, so it checks when it's opened or comes back to the screen (and every minute while open, so a phone left on the bench with the screen on stops too). Home then says so: "Full body B was still running, so it ended at 18:42, Tue…", with **See it** (the workout, to fix anything) and OK
- **Not released yet, Train together on two phones:** with the relay set up (`relay/README.md`, and `VITE_RELAY_URL`), you and a linked friend each log your own workout on your own phone and see each other's. **Link a friend** once: one phone shows a code, the other scans it ("Not together? Send it as a file" works too, and a code left open is still finished later from Home). On Home, right under the plan card's Start, **Train together** folds open (remembered): "With Dan, each on your own phone" (the friend picked last). Open, "With Dan ▾" (tap for your other friends and Link a friend) and two buttons for the same day, **Start together** and **Join**. Start together starts the day; Dan's chip on top spins ("invited"). On Dan's phone, folded, it says "Petr is training now" in green with an orange **Join** next to it (open: **Join Petr** in orange, and a green dot on Petr's picture). Join shows **Join with** her plan's next day, **Do Petr's workout** (his exercises by name, with her own weights), or an empty workout; it waits if Petr hasn't started yet, so it doesn't matter who taps first. In a workout, **Train together** on top of your page adds someone after starting (an empty workout too): **With Dan** (or **Join Dan** while he's training: the same, you see each other straight away) and **On this phone** (a training partner logged here, as before; it replaced the button at the bottom). Then each sees the other's chip with sets and kg so far; tap it or swipe sideways for their page: the same workout page as yours (muscles, warm-up, coach lines, last time, records, ticks), in their colour, read-only, updated live (within a second). On top "Live from Dan's phone" (or "Dan is away from the app" while his screen is off), then a message to send: six gym emoji (💪 🦾 🥵 💀 😴 💕) or a few words ("Last set, go!", up to 80 letters; never saved). It shows on the other phone as a small note on top, whichever tab is open, and stays until tapped (the phone buzzes too). Send as many as you like: all of the workout's messages go along (up to 30), so none is lost, also when his screen was off meanwhile (he gets them when he's back). Three show at a time, newest on top, each until tapped, and "+2 more" below says how many come up next; what was seen stays seen even if the app was closed in between. On Dan's page his **record** sets have 🎉 where your own sets have delete: tap it to cheer that record (it stays lit once cheered), and his phone shows "Petr cheered your record · Bench press 60 kg × 10" with the trophy and its little firework. When one finishes, the other's chip says "finished". **Friends** (a row above Settings on Home): each linked friend with their colour (six to pick from; only how they look on your phone), whether they see your progress numbers (shared unless you turn it off), and Unlink; Link a friend; and **On one phone**: Show my code (their phone logs you) and Get my workout (afterwards). **Progress** shows "You and friends": this week, weekly goal streak, active days in the last 30, active minutes this week, strength over the last 4 weeks (how much each exercise's best set changed against the 4 weeks before) and records in the last 30 days, a column per friend who shares, in their colour; their phone sends the numbers from its Home. A new name in Settings goes to linked friends too. Everything goes through the relay encrypted with a key only the two phones have. Without the relay, Home has no Train together, and training on one phone starts from Train together in the workout. For now two people at a time
- **Not released yet, a tidier Home:** the plan card, designed from six options on a design canvas. On top one line: the plan's name (ending in "…" when it's too long), a small orange **Next up** tag when the day shown is the plan's next one, and Change plan on the right. Under it the day's name between two arrows that go round the plan's days (a sideways swipe on the name works too), its capitals centred on the arrows, and a dot per day (the next day's dot is dimmed orange while another is shown). Under it the muscles drawn next to four small tiles: exercises, sets, about how long, and when you last trained the plan ("Today", the weekday in the last week, else the date). Between thin lines "All exercises · 6" (folds open, numbered, extras marked) and three ticks: **Warm-up**, **Healthy extras** (only on a day that has them) and **Stretch**. Warm-up and Stretch are the same switches as in Settings (Stretch turns on the size used last, Quick at first); Healthy extras is a new setting: unticked, plan days start without their extras (from Home, Train together or Plans), and the tiles and drawing leave them out. The minutes follow the ticks. **Train together** is a card of its own under it, folded (remembered): **Start together** (both on this phone: same workout, or their own plan) and **Join their phone** (show your code), with "Trained on their phone? Get my workout" at the bottom; both use the day shown on the plan card. Empty workout and Log activity are two compact tiles side by side (one per row under 360 px); without a plan they come first and Empty workout's icon is solid orange. Partners' workouts waiting to be handed over moved up, under the backup reminder
- **v0.29.1, keeping data safe on the phone:** one card under the week on Home, at most one at a time, both with "Not now". First "Install the app to keep your data" on a phone where the app is open in the browser (iPhone: "Safari might delete it after 7 days of inactivity. In Safari, tap Share, then Add to Home Screen."; Android: the browser might clear it when space runs low, with an **Install** button when Chrome offers one, otherwise "In the browser menu, tap Install app"). Installed, iOS keeps a separate use counter for home screen apps and Chrome gives installed sites protected storage. Once installed, or put off (until the next finished workout, since Safari's 7 days restart with every visit), "Save a backup" appears when one is due (every two weeks after 3 workouts; "Not now" = 7 days). Settings → Backup: shorter text, last backup and storage status together
- **v0.29, notes per exercise per workout:** a note icon on each exercise card in a workout (a dot on it when there's a note). It opens last time's note ("Last time (Nov 3): seat on 4, felt heavy") and a field for today's. Notes are saved as you type and stay with the workout, also on an exercise you skipped (it's kept in the finished workout with no sets, shown as "Skipped" with its note). They go along when a partner's workout is handed over, and are kept in backups. The exercise's page lists all of them ("Notes from workouts"), each deletable. "Your notes" on the exercise's page stay for permanent things (seat height, pin). The backup format is described in [BACKUP-FORMAT.md](BACKUP-FORMAT.md), as a guide for converting other data into it
- **v0.28, taking turns:** training together on the same workout ("Same workout as you"), you take turns on each exercise. When you tick a set, the card above the tabs says "Diana's turn" in her colour (instead of a rest timer: her set is your rest) and the screen swipes to her page, with that exercise at the same height on screen. When she ticks her set, it says "Your turn" and swipes back to you. Only when the other person has that exercise with sets left (matched by name); three or more people go round in order; otherwise the normal rest timer shows. Her page shows your warm-up and stretching checklist too (the same ticks), so both pages line up. A partner who scanned in with her own plan isn't part of it
- **v0.27, leaner:** the weigh-in left Home (body weight is logged in Progress, as before). Warm-up and stretching are set only in Settings; in a workout their "?" says so. "For testing" (sample data, reset) only shows on your own computer, so nobody wipes their workouts by accident. The "that's about a …" weight comparison after a workout is gone.
- **v0.26.1:** Edit on an exercise's page is an orange button. After swapping an exercise of today's plan day, its card says "Instead of X today. Keep in plan" (a link) (changes that day of the plan for next time; sets and healthy-extra marks stay). Not on a training partner's page
- **v0.26, warm-up and stretching:** a warm-up checklist under the muscle map (on by default): 5 min easy cardio, then 3 moves for the muscles in today's workout, each ticked off with ✓, or "Skip the warm-up today". Optional stretching at the end, after Add exercise and above the notes (Off / Quick: 4 stretches, 30 s, ~5 min / Thorough: held twice, plus hips and upper back, ~12 min). Picked from the workout's planned sets (healthy extras left out), so a leg day gets leg moves. Nothing is logged: the ticks disappear when the workout is finished. Only on your own page when training together. 13 warm-up moves and 17 stretches with how-to pages in Exercises → "Warm-up & stretch" (a search finds them too). Settings turns them on or off, each with a "?"
  - Why: warming up improved performance in 79% of measures in a meta-analysis, with little sign of harm ([Fradkin et al. 2010](https://www.bisp-surf.de/Record/PU201102000946)); dynamic, load-building warm-ups help upper-body strength and power, short static stretching does nothing for power ([McCrary et al. 2015](https://bjsm.bmj.com/content/49/14/935.abstract)); structured warm-ups cut leg injuries in young athletes ([Herman et al. 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3408383)); ACSM: 5–10 min light to moderate, dynamic before, static stretches (15–30 s) after. Static stretching under 60 s per muscle barely affects strength ([Behm et al. 2019](https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2019.01468/pdf)); a cool-down doesn't reduce soreness or injuries ([Van Hooren & Peake 2018](https://rd.springer.com/content/pdf/10.1007/s40279-018-0916-2.pdf)), so stretching is off by default and its "?" says what it's for; lifting through a full range improves mobility about as much as stretching (Alizadeh et al. 2023)
- **v0.25, one walkthrough through the whole app:** it starts on Home (next workout, Start, empty workout and activities, Settings), then asks you to tap Progress (the lit tab pulses and works, everything else waits), goes on there (calendar, muscles, all workouts, exercises), then Plans (your plans, ready-made, make your own), then Exercises (search, muscle filter, how-to pages), and ends with "That's it". Skip ends all of it. Settings → "Show the walkthrough again" is now a button, above For testing
- **v0.24.1:** the welcome photo is gone again (plain background, larger body drawings)
- **v0.24, clearer first steps:** the welcome's three choices (who's training, your name, how to start) have clear space between them, and the days-a-week question is gone: the weekly goal comes from the plan (or 2 without one) and can be changed in Settings. The walkthrough on Home now has one step per tab (Progress, Plans, Exercises), and Progress has its own the first time you open it (habit, body weight, muscles, all workouts, exercises). The bubble always stays on screen, even next to a card taller than the screen. The "plan ready" card no longer touches the Active plan row
- **v0.23, welcome photo:** the notebook photo (src/assets/welcome-gym.webp: a leather training notebook with the app's dumbbell on it) fills the free space at the bottom of the welcome, fading in from the page (on short screens it just gets smaller, so nothing scrolls); "No account, no tracking"; days a week explains that a weekly goal helps training become a habit (weeks that reach it keep the streak going), that it's optional, and that a plan's days can set it instead (tap again to unset)
- **v0.22, welcome polish:** "Getting ready" on top (Home then says "Ready to train"), Man first then Woman (also in Settings), a new choice of days a week (ready-made plans are filtered to it, your own plan starts with that many days, and without a plan it's your weekly goal), and the faint rings of a weight plate in the background
- **v0.21, new welcome and a walkthrough:** the first screen is redone in the app's own look and fits one screen: two body drawings to tap (woman / man; the chosen one warms up like the muscle map), "A bit more each time", an optional name, and three ways to start: a ready-made plan, your own plan, or just start. Then a short walkthrough over the real screen (the page dims, one thing stays lit, a bubble explains it, Next / Skip): on Home the next workout, Start, the start tiles, the week and the tabs; in the first workout the coach line, the sets and Finish. Each is shown once; Settings → "Show the walkthrough again"
- **v0.20, first steps:** the welcome is one screen that fits without scrolling: the app icon, how it works in three short steps (start a workout; tick ✓ each set, grey numbers are the plan; next time it suggests a bit more), who's training, an optional name, then **Pick a ready-made plan** or **Start without a plan**. Right after choosing or making a plan, its page says it's ready (or that the days still need exercises) with a **Done** button back to Home
- **v0.19, after trying it in the gym:** the rest timer moves up above the keyboard while you type, so it stays in view; it times only your own sets (a partner's sets don't start it). A partner can just **join your workout** by name: no code, your exercises with as many sets, their own weights (scanning their code is still there, for their own plan). A partner's exercises that you also have (same name) get the ⓘ to their how-to page
- **v0.18, training together, simpler:** "Train together" folds open on Home under the day choice: **Start together** (starts the chosen day and adds your partner: scan or a name), **Show my code** (their phone logs your chosen day; with no plan you follow theirs), **Get my workout** (afterwards). Your name is asked once (welcome, or Settings → Your name). In the workout each person has the same page as a workout on your own, side by side: swipe sideways between them or tap a name on top. Each page has a stripe in that person's colour down its side, and the names on top show everyone's sets and kg so far, on one line with the clock. An empty partner page offers "Same exercises as you". The welcome is two short steps in the app's style (who's training, then a name with "Skip and start"). Scanning is more reliable: each camera frame is read at a different size
- **v0.16, train together:** one phone logs two (or more) people. On her phone, Home → Train together shows a QR code with her name and today's plan day, already planned by her app (grey values, suggestions), plus her last session and records of those exercises. On your phone, in the workout, ＋ Training partner scans it and a "You | Anna" switch appears on top; her part works like yours (coach line, rest timer, trophies, her body drawing), and she can do exercises from your list too. Someone without the app can be added by name. Finish saves your workout, and hers waits as a code ("Anna's workout is waiting" on Home) until her phone scans it in Train together → Get my workout; there it's a normal workout of hers (records, streak, plan day). Exercises go by name, so nothing has to match between the phones. No server, no account, works offline; a file can be sent instead of scanning. The data and the channel are separate (transfer.ts), so the QR code can be swapped for something else later
- **kg only:** the kg / lb setting is gone, and so are miles

- **v0.15.3, fixes from a code review:** repeating a workout keeps its name and plan day (it used to become "Workout"); restoring a backup keeps a workout in progress as it was (grey plans, the coach line, its name); long histories open faster (the sorted list of workouts is worked out once, not for every row), and a running workout no longer redraws every exercise each second (only the clock does)

- **Rest timer card:** after you tick a set, a small card above the tabs (on every screen, while the workout runs) shows the rest left: it starts as a warm orange glow with a bright edge and drains from right to left, easy to see from a few steps away, with a draining ring next to the time, "−30 s / +30 s" for just this rest, and a "?" with why rest matters. When rest is over it shows a green ✓ "Ready" and fades away after 3 s; tap it to hide it sooner. Automatic rest is now by exercise: 2:00 after big lifts (squats, deadlifts, presses, rows, pull-ups), 1:30 after everything else (no longer by woman / man). The rest chip in the workout's header is gone

- **v0.13, planned values in grey:** in a workout, the values from last time plus the suggestion are only a plan, shown grey in empty fields. Tick ✓ and they become your values (white); type a number and yours counts instead. Whatever you type also becomes the grey plan for the empty sets below, so for a new exercise you fill in the first set and the rest follow. RPE is never pre-filled
- **Coach line:** one line above each exercise's sets says what to do today, with the numbers: "One more rep: 42.5 kg × 11, 11, 11", "Heavier: 45 kg (+2.5) × 8", "Same again: once more, then heavier". Tap it for why and last time, and "Same as last time instead" for a tired day (it rewrites the grey plan of the sets not done yet; "Back to the suggestion" undoes it). Anything else, just type it: it flows to the sets below. The first time you do an exercise it says how to pick a starting weight
- **Easier than expected:** high reps are fine on their own (muscle grows across a wide range of reps). But a set 4+ reps over its plan (or 15+ reps the first time) brings up "16 reps, 6 more than planned. Use 24 kg?" for the remaining sets (starting at the bottom of your rep range). Next time, the suggestion goes by your level, so reps that show you can go heavier make it heavier
- Sets read shorter everywhere: "42.5 kg × 10, 10, 9 (RPE 8)" instead of "42.5 × 10 · 42.5 × 10 · 42.5 × 9 @8"

- **v0.12, clearer navigation:** four tabs, one job each. **Home** is today: this week, ways to start (the plan's next day is one choice next to an empty workout and logging an activity, never required; long exercise lists fold after five), a quick weigh-in, this week's records, the backup reminder, and Settings at the bottom. While a workout runs, the Home tab *is* the workout and shows its clock. **Progress** took in History: tap a calendar day and what you did shows underneath; "All workouts" (by month) and "Exercises" fold open at the bottom. **Plans** and **Exercises** are tabs of their own; Plans also has recent workouts to repeat. The first start asks only Woman / Man; a plan is offered, not required
- **Finish summary:** after Finish, the totals, how it compares with the last time you did that day, the new records and the muscles worked. The same summary is at the top of every workout in Progress
- **Exercise pages:** each exercise has two pages that link to each other. **How to** (opened from Exercises, or by tapping an exercise's name during a workout): main and helping muscles, three cues and the common mistake for all built-in exercises, a YouTube link, **your own notes** (seat height, pin…, shown under the exercise during workouts), Edit at the top right, and a "Your progress" line. **Progress** (opened from Progress): next time, records, chart, sessions, and a "How to do it" line
- **Plan day on Home:** long days show the first 5 exercises and "Show all 8 exercises"
- **Body weight** in Progress: the chart is the list; tap a point to see it or remove it

- **Other activities** (Home → Log activity): running, walking, cycling, swimming, dancing, yoga, pilates, hiking, team sport, climbing, or other (with its own name), with minutes and how hard (talk test); distance, calories, average heart rate and notes under "More details". Pace is worked out for running, walking and hiking. Shown in Progress and on the calendar as an orange ring (gym days are solid orange). 20+ minutes counts as an active day for the weekly goal and streak. Progress shows active minutes this week against the WHO's 150 (moderate ×1, hard ×2, easy not counted)
- **Swap** an exercise during a workout when the machine is taken: suggestions that work the same main muscles, most similar first, or search all. Only today's workout changes, not the plan
- **For testing** (Settings, folded at the bottom, only when running on your computer: `npm run dev` / `npm run preview`): fill the app with ~8 weeks of sample data, or reset it to a fresh install. Both replace everything and ask first
- **Body weight** is on by default: type it, tap Save, and see a chart (points spaced by date)
- **Healthy extras can be skipped** during a workout (the bin, which says the extra is optional and stays in the plan), and unticked extras don't trigger the "sets not ticked" question
- **V-taper and Hourglass** both come in 3 and 4 days a week. Woman / Man is asked once (first start, or Settings), not in the plan library
- **Plans menu:** My plans, ready-made plans (a library you pick from; only the one you choose is copied to your plans) and Make my own. Ready-made plans give each main muscle about 10 hard sets a week; more days a week just means shorter sessions, and every plan and day shows about how long it takes. New: Full body 2× and Push / Pull 2×
- **Healthy extras:** an optional short finisher on every day (core, plus grip, upper back or balance in turn), marked in the plan
- **Share a plan** as a file; the other person imports it in Plans (exercises are matched by name, missing ones created)
- **Exercise ideas:** tap a muscle on the body in the day editor to get exercises for it
- **Exercise editor** has Save / Cancel, so nothing changes by accident
- **Quiet updates:** a new version installs by itself while the app is in the background (or right after opening it), never in the middle of using it. Updates never touch your workouts
- **Back button / gesture** works like in other Android apps: back from Progress, Plans or Settings goes to Home; back from Home closes the app
- **Backups work on Android** (shared as a .txt file, which Chrome allows; restore accepts .txt and .json)
- **Anonymous visit counts** with GoatCounter (no cookies, never any workout data): https://dvdsnpi.goatcounter.com

- **Personal records:** a set that beats everything you've done before (heavier, more reps at a weight, a longer hold) gets a 🏆 and a tiny firework. One per exercise in a workout: if a later set is better still, the trophy moves there, so small steps every set don't make three. Progress shows how many records each workout had
- **First-run setup** on a new phone: woman or man, then start, or pick a ready-made plan first
- **Keep the screen on** during a workout (Settings, on by default)
- **Body weight** (optional, Settings): note it in Progress and see the trend
- Deploys run the tests first: if one fails, the phones keep the last good version
- **About you** (Settings): Woman or Man. Changes the body drawing (a female figure), which ready-made plans are recommended, and the automatic rest time. Training works the same for both
- **Hourglass** plans (3 or 4 days) for women: glutes and shoulders first, a strong back, light thigh work, no heavy oblique work. **V-taper** (4 days) for men: lats, side shoulders, upper chest and arms
- **Smaller weight jumps:** "Auto" picks a jump that suits the weight (+1 kg for light dumbbells up to +5 kg for heavy lifts), and each exercise can have its own jump
- **Rest target:** the rest timer counts towards 1:30 (women) or 2:00 (men), or your own choice, turns green and buzzes (Android) when it's time for the next set
- **Home:** a big READY TO TRAIN heading, this week at a glance (Mon–Sun, days trained vs. your weekly goal, streak), the next day of your plan with one-tap start, and a backup reminder
- **Exercise library** (Plans → Exercises): search, filter by muscle, add your own, rename, change the type, see stats and which plans use it. Pick the **main and helping muscles by tapping the body** (tap once = helping, twice = main, three times = off), or from a list
- **Training habit** (Progress): a month calendar of training days (tap a day to see what you did), the last 12 weeks against your weekly goal, streak in weeks, best streak, days since the last workout. The weekly goal is the number of days in your plan, or set it in Settings
- **Plans (splits):** choose how many days a week you train, then a ready-made split (Healthy basics, Full body, Push / Pull / Legs, Upper / Lower, Lower-body focus, Upper / Lower + PPL, Body-part split, PPL ×2, Arnold split) or name the days yourself. Plan each day's exercises and sets, with a body map per day and for the whole week. The start screen shows the next day, ready to start with one tap
- Log a workout: pick exercises, enter values, tick each set when it's done
- Four kinds of exercise: **weight × reps** (bench press), **bodyweight reps** (push-ups), **assisted / weighted ±** (machine or band pull-ups with − assistance, or + added weight), **timed holds** (plank)
- Optional **RPE** per set (how hard it felt, 1–10). Can be turned off in Settings
- New exercises start with 3 sets. Ones you've done before start from **last time, with a suggestion applied** (see "smarter suggestions" above). ▲▼ next to each set compares it with last time
- Totals at the top of the workout (sets, weight lifted, reps, time), plus a workout timer and rest timer
- **Muscle map**: a front/back body that turns redder as each muscle gets more sets, live during the workout, per finished workout, and for the last 7 days in Progress. Main muscles count 1 set, helping muscles ½. Muscles are guessed from the exercise name and can be changed in the exercise library
- Every workout in Progress: summary, view, edit, delete, or **repeat** it
- Progress per exercise: personal records, a chart, and what to aim for next time
- Backup to a file and restore from it
- The phone's back button/gesture works inside the app
