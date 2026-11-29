# Relay

A tiny mailbox that lets two linked phones train together: each sees the other's sets as they go, and they can send emoji. It runs as a Cloudflare Worker (free plan). Without it the app works as before, and Train together on two phones doesn't show.

## What it stores, and what it can't see

Two phones link once by QR code and share a secret key. Each phone has one **slot** in their pair's room and overwrites it: its name, the workout in progress (exercises, sets, and the little history its page needs for "last time"), the last emoji it sent. A phone checking every few seconds only downloads the slot again when it has changed. Everything is **encrypted on the phone**; the relay only sees a random room id, a slot name, a size and a time.

When a workout ends, the phone empties its workout from the slot. Unlinking removes the phone's slot. A room unused for **60 days** is wiped.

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

## How it works (for developers)

- `src/index.js`: the Worker. Checks the origin, sends `/v1/pair/<id>` to that pair's Durable Object.
- `src/room.js`: the room itself (slots), tested with `npm test` from the app's folder.
- The phones' side: `src/data/relay.js` (encryption, requests) and `src/model/together.js` in the app.
