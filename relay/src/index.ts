// The relay for linked phones (see ../README.md). A Cloudflare Worker with
// one Durable Object ("room") per pair of phones, and one ("vault") per
// backup (vault.ts).
//
//   GET  /v1/health                 "ok"
//   GET  /v1/pair/<id>              both slots
//   PUT  /v1/pair/<id>/<slot>       write your slot (body: the encrypted text)
//   DELETE /v1/pair/<id>/<slot>     remove your slot (unlinking)
//   GET  /v1/pair/<id>/live/<slot>  a live connection (WebSocket) for the phone
//                                   with that slot: the other slots as they
//                                   change, and who's connected (room.ts)
//   GET|PUT|DELETE /v1/backup/<id>[/<at>]  automatic backups (vault.ts)
//   GET|PUT|DELETE /v1/move/<id>[/<at>]    moving to a new phone (vault.ts)
//
// <id> is a long random id made by the phones when they link; knowing it is
// what lets you in, and everything stored is encrypted with a key the
// server never sees.

import { changed, handleRoom, presence, RoomError, welcome } from './room.ts';
import { handleVault, VAULT } from './vault.ts';
import type { Box } from './room.ts';
import type { Kind } from './vault.ts';

interface Env {
  ALLOWED_ORIGINS?: string;
  ROOMS: DurableObjectNamespace;
  VAULTS: DurableObjectNamespace;
}

const PAIR = /^[A-Za-z0-9_-]{22,64}$/;
const SLOT = /^[a-z0-9]{1,12}$/;
const FORGET_AFTER = 60 * 24 * 3600 * 1000; // a room unused this long is wiped

export class Room {
  state: DurableObjectState;
  constructor(state: DurableObjectState) {
    this.state = state;
    // The phones send "ping" now and then to keep the connection open; the
    // answer comes without waking the room (and without counting).
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request: Request) {
    const [, , , , part, liveSlot] = new URL(request.url).pathname.split('/');
    if (part === 'live') return this.connect(liveSlot);
    try {
      const body = request.method === 'PUT' ? await request.text() : null;
      const result = await handleRoom(this.state.storage, request.method, part, body, Date.now());
      if (request.method !== 'GET') {
        await this.state.storage.setAlarm(Date.now() + FORGET_AFTER);
        const box: Box | null = request.method === 'PUT' ? { data: body!, at: (result as { at: number }).at } : null;
        this.tell(changed(part, box, Date.now()), part);
      }
      return Response.json(result);
    } catch (err) {
      if (err instanceof RoomError) return Response.json({ error: err.message }, { status: err.status });
      throw err;
    }
  }

  // A live connection, kept by the room while it sleeps (hibernation): tagged
  // with the phone's slot, so a change goes to the other phones only.
  async connect(slot: string | undefined) {
    if (!SLOT.test(slot || '')) return new Response('bad slot', { status: 400 });
    const [phone, room] = Object.values(new WebSocketPair());
    this.state.acceptWebSocket(room, [slot!]);
    room.send(await welcome(this.state.storage, this.connected(), Date.now()));
    this.tell(presence(slot!, true, Date.now()), slot!);
    return new Response(null, { status: 101, webSocket: phone });
  }

  connected() {
    return [...new Set(this.state.getWebSockets().flatMap((ws) => this.state.getTags(ws)))];
  }

  // To every live connection but those of `from`.
  tell(message: string, from: string) {
    for (const ws of this.state.getWebSockets()) {
      if (this.state.getTags(ws).includes(from)) continue;
      try {
        ws.send(message);
      } catch {
        // closing already
      }
    }
  }

  async webSocketMessage() {
    // nothing to do: the phones write with PUT, and pings are answered above
  }

  async webSocketClose(ws: WebSocket) {
    const [slot] = this.state.getTags(ws);
    try {
      ws.close();
    } catch {
      // already closed
    }
    const stillHere = this.state.getWebSockets(slot).some((other) => other !== ws);
    if (!stillHere) this.tell(presence(slot, false, Date.now()), slot);
  }

  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws);
  }

  async alarm() {
    await this.state.storage.deleteAll();
  }
}

// One backup (or a move to a new phone): <id> comes from the recovery code
// (the phone derives it; the key to open the copies never leaves the phone).
export class Vault {
  state: DurableObjectState;
  constructor(state: DurableObjectState) {
    this.state = state;
  }

  async fetch(request: Request) {
    const [, , kind, , at] = new URL(request.url).pathname.split('/');
    try {
      const body = request.method === 'PUT' ? await request.text() : null;
      const result = await handleVault(this.state.storage, kind, request.method, at, body, Date.now());
      if (request.method === 'PUT') await this.state.storage.setAlarm(Date.now() + VAULT[kind as Kind].forgetAfter);
      if (request.method === 'DELETE') await this.state.storage.deleteAlarm();
      return Response.json(result);
    } catch (err) {
      if (err instanceof RoomError) return Response.json({ error: err.message }, { status: err.status });
      throw err;
    }
  }

  async alarm() {
    await this.state.storage.deleteAll();
  }
}

function cors(request: Request, env: Env) {
  const origin = request.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim());
  return {
    ok: !origin || allowed.includes(origin),
    headers: {
      'Access-Control-Allow-Origin': origin && allowed.includes(origin) ? origin : allowed[0] || '*',
      'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    },
  };
}

export default {
  async fetch(request: Request, env: Env) {
    const { ok, headers } = cors(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: ok ? 204 : 403, headers });
    if (!ok) return new Response('origin not allowed', { status: 403, headers });

    const [, version, what, id] = new URL(request.url).pathname.split('/');
    if (version === 'v1' && what === 'health') return new Response('ok', { headers });
    const vault = what === 'backup' || what === 'move';
    if (version !== 'v1' || !(what === 'pair' || vault) || !PAIR.test(id || '')) return new Response('not found', { status: 404, headers });

    const place = vault ? env.VAULTS.get(env.VAULTS.idFromName(`${what}:${id}`)) : env.ROOMS.get(env.ROOMS.idFromName(id));
    const response = await place.fetch(request);
    if (response.webSocket) return response; // a live connection goes back as it is
    const out = new Response(response.body, response);
    for (const [k, v] of Object.entries(headers)) out.headers.set(k, v);
    out.headers.set('Cache-Control', 'no-store');
    return out;
  },
};
