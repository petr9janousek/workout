# Relay

A tiny mailbox that lets two linked phones train together: each sees the other's sets as they go, and they can send emoji. It also keeps **locked backups** (automatic backup, moving to a new phone). It runs as a Cloudflare Worker (free plan). Without it the app works as before, and Train together on two phones and the online backups don't show.

## What it stores, and what it can't see

Two phones link once by QR code and share a secret key. Each phone has one **slot** in their pair's room and overwrites it: its name, the workout in progress (exercises, sets, and the little history its page needs for "last time"), the messages it sent during this workout. While the app is on screen, a phone keeps one connection open to the room (a WebSocket) and the relay sends it the friend's slot each time it changes, and whether the friend's app is open. Everything is **encrypted on the phone**; the relay only sees a random room id, a slot name, a size and a time.

When a workout ends, the phone empties its workout from the slot. Unlinking removes the phone's slot. A room unused for **60 days** is wiped.

**Backups** (`src/vault.ts`): with automatic backup on, a phone saves a copy of all its data after each workout. It's locked on the phone with a key made from the user's **recovery code** (16 letters and digits); the relay gets a vault id made from the same code in a way that doesn't reveal the key, and random text. Nobody without the code can open a backup, including whoever runs the relay. A vault keeps the **newest 3 copies** and is wiped **a year** after its last copy (or when the user turns automatic backup off). **Move to a new phone** uses a vault of its own with one copy, wiped after **a day** (and as soon as the new phone has restored it). At most one copy per 20 seconds, 1.5 MB each.

## Set it up (once)

1. A free account at [cloudflare.com](https://dash.cloudflare.com/sign-up).
2. In this folder (PowerShell):
   ```powershell
   npx wrangler login
   npx wrangler deploy
   ```
   The first `deploy` asks for a *workers.dev* subdomain, then prints the relay's address, e.g. `https://workout-relay.yourname.workers.dev`. (Deploying again over an earlier relay of this app keeps its address.)
3. Put the address in `.env.production` (and `.env.development.local` for `npm run dev`) in the app's folder:
   ```
   VITE_RELAY_URL=https://workout-relay.yourname.workers.dev
   ```

Check it works: open `https://workout-relay.yourname.workers.dev/v1/health`, it says `ok`.

**Which sites may use it:** `ALLOWED_ORIGINS` in `wrangler.toml`. Add your own address there if you host the app elsewhere (or test from another computer on your network), then deploy again.

## Try it on one computer

`npx wrangler dev` runs the relay locally at `http://localhost:8787`. Start the app with `VITE_RELAY_URL=http://localhost:8787` and open it in two browser profiles (or a normal and a private window): each is a separate "phone".

## Stop it

`npx wrangler delete` removes the relay; an empty `VITE_RELAY_URL` hides the feature again. On the free plan nothing is ever charged: past the daily limits, requests just fail until the next day.

## How far the free plan goes

Keep this in mind when changing how often phones talk to the relay.

- **What a workout together costs:** a phone writes its slot when something changes (a set ticked, a weight typed, a message: a burst of changes goes as one), and opens its connection each time the app comes back on screen. What the relay sends down that connection is free, and so is the "still there?" ping every 30 s (the relay answers it without waking up). So it's about **one request per change and one per screen-on**: say 25 sets with a couple of changes each and the screen turned on 25 times, **up to about 175 requests per phone per hour** (often fewer). Nothing at all while nobody changes anything. Training alone costs next to nothing (a connection while Home is open with a friend linked, and the progress numbers when they change).
- **The free plan:** 100,000 Worker requests a day, and separately 100,000 Durable Object requests a day; each relay request counts once in both, so 100,000 a day it is (resets at midnight UTC). That's **about 570 phone-hours a day**: **roughly 1,000 people** who train together 3–4 times a week, an hour each time.
- **Backups:** one request per save (after a finished workout or a change of plans or settings, at most once a minute), so they barely count against the 100,000. Their size counts against the free **5 GB** of Durable Object storage: a copy is about 1 kB per workout logged (compressed), so someone training 4× a week for a year is about 0.2 MB a copy, 0.6 MB with 3 copies: **roughly 8,000 such users**, many more lighter ones. Writing a copy is a few rows, against **100,000 rows written a day**: some 25,000 saves a day.
- **Past the limit:** requests fail until midnight UTC. Each phone keeps logging its own workout; the friend's page says "No connection".
- **If it gets close** (Cloudflare's dashboard shows the daily requests): the paid plan, 10 million Worker requests a month included, Durable Objects 1 million a month and then a small price per million ([pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)).
- **Keep it this way on refactors:** messages from the phones to the relay over the connection count (20 of them as one request), so the phones only send through it the ping; everything they write goes as a normal request.

## How it works (for developers)

- `src/index.ts`: the Worker. Checks the origin, sends `/v1/pair/<id>` to that pair's Durable Object (`Room`), which keeps the live connections (`/v1/pair/<id>/live/<slot>`, hibernating while nothing happens): when it opens, it sends all slots and which phones are connected; after that, each change of a slot and each phone coming or going.
- `src/room.ts`: the room's slots and those messages, tested with `npm test` from the app's folder (`npm run typecheck` checks the relay's types too; `tsconfig.json` here).
- `src/vault.ts`: backups, one Durable Object (`Vault`) per vault id (`/v1/backup/<id>` and `/v1/move/<id>`, then `/<at>` for one copy). The phones' side: `src/data/vault.ts` (the code, locking, requests), `src/hooks/useAutoBackup.ts` and `src/screens/settings/BackupOnline.tsx`.
- The phones' side: `src/data/relay.ts` (encryption, requests, the connection), `src/hooks/useFriend.ts` (open while on screen, again after a drop) and `src/model/together.ts` in the app.
- **Updating:** pushing a change in `relay/` to main deploys it (`.github/workflows/relay.yml`, with the repository secrets `CLOUDFLARE_API_TOKEN`, an "Edit Cloudflare Workers" token, and `CLOUDFLARE_ACCOUNT_ID`); `npx wrangler deploy` here does the same by hand. Deploy the relay before the app: an app with the live connection still works with an older relay, but only reads the friend's slot each time it tries to reconnect (every 30 s at most).
