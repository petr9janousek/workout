# Roadmap

The backlog, easiest first. Done items move to "Features in detail" in [DOCUMENTATION.md](DOCUMENTATION.md).
Size: S = an evening, M = a few evenings, L = a week or more.

## Backlog
1. **Browser tests in the repo:** the main screens and flows (a workout, a partner taking turns, two phones training together) as automated checks, next to the logic tests · M
2. **Monthly recap:** "October: 13 workouts, hip thrust +15 kg, 3 records" · M
3. **A strength plan** (5×5 style) in the library · M
4. **Partner exercises and a "Together" plan:** partner stretches, medicine-ball passes, plank high-fives, assisted pull-ups; "I go, you go" format · M
5. **Export to CSV, import from other apps** (Strong, Hevy) · M
6. **Share a plan as a link** (the plan is stored inside the link) · M
7. **Goals with an estimated date:** "Hip thrust 80 kg, on track for February" · M
8. **Travel mode:** today's plan with dumbbell or bodyweight swaps · M
9. **A "rival" on your calendar:** one chosen friend's days on your own calendar and weeks chart, to see how you overlap · M
10. **Bigger exercise library** (59 with how-tos now; common machines, cable and dumbbell versions) · M–L
11. **Supersets** · M–L
12. **Progress photos** (makes backups big) · L
13. **TypeScript or type-checked JSDoc** · L
14. **3D muscle figure** (low priority): a simple figure (head, hands and feet one piece each, under 20 bones) with the ~20 big muscles trained in a gym, roughly shaped; turn it around, tap a muscle to see what movement it makes and its exercises, and see an exercise's muscles light up. No animation, no anatomy model · L

## Ideas to decide
- **Same exercise at the same time, training together on two phones:** when your friend is on an exercise that's later in your workout, offer to do it now together. Only for exercises where the order matters little (not moving a big lift to the end, where you'd be tired).
- **Sharing exercises with friends:** an exercise you made yourself (name, type, muscles, your notes as tips) sent to a linked friend, who adds it with one tap. Between friends only, nothing public.

## Open decisions
- **Own domain, then hosting on Cloudflare:** do it before sending the link around widely. Moving people later means export on the old site, import on the new one.
- **The relay's capacity** (`relay/`, Cloudflare free plan; details in [relay/README.md](relay/README.md#how-far-the-free-plan-goes)): with one live connection per phone (WebSockets; what the relay sends down it is free), training together costs up to about 175 requests per phone per hour: one per change and one per screen-on. The free plan's 100,000 a day is about 570 phone-hours a day: roughly 1,000 people training together 3–4 times a week. Keep it in mind on refactors (no polling; the phones send nothing but the ping through the connection, since those messages count); when it gets close, the paid plan.
- **The relay stays small:** no accounts, short-lived encrypted messages, the app works fully offline without it. Each phone owns its own data; moving to a new phone stays the backup file.
- **Lasting cloud backup** (automatic, encrypted, possibly paid): not for now; during the trial the data stays the user's responsibility.
- **App Store and Google Play** via Capacitor (same code): rest timer alerts on a locked phone, the phone's own backups, Health sync. Needs a Mac (or a cloud build) for iPhone, $99 a year (Apple), $25 once (Google).
- **Other activities** (runs, swims, pilates): keep only if someone actually logs them.
