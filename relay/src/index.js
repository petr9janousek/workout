// The relay for linked phones (see ../README.md). A Cloudflare Worker with
// one Durable Object ("room") per pair of phones.
//
//   GET  /v1/health                 "ok"
//   GET  /v1/pair/<id>[?since=ms]   both slots (unchanged since then: just their time)
//   PUT  /v1/pair/<id>/<slot>       write your slot (body: the encrypted text)
//   DELETE /v1/pair/<id>/<slot>     remove your slot (unlinking)
//
// <id> is a long random id made by the phones when they link; knowing it is
// what lets you in, and everything stored is encrypted with a key the
// server never sees.

import { handleRoom, RoomError } from './room.js';

const PAIR = /^[A-Za-z0-9_-]{22,64}$/;
const FORGET_AFTER = 60 * 24 * 3600 * 1000; // a room unused this long is wiped

export class Room {
  constructor(state) {
    this.state = state;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const slot = url.pathname.split('/')[4];
    try {
      const body = request.method === 'PUT' ? await request.text() : null;
      const since = Number(url.searchParams.get('since')) || 0;
      const result = await handleRoom(this.state.storage, request.method, slot, body, Date.now(), since);
      if (request.method !== 'GET') await this.state.storage.setAlarm(Date.now() + FORGET_AFTER);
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

function cors(request, env) {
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
  async fetch(request, env) {
    const { ok, headers } = cors(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: ok ? 204 : 403, headers });
    if (!ok) return new Response('origin not allowed', { status: 403, headers });

    const [, version, what, id] = new URL(request.url).pathname.split('/');
    let response;
    if (version === 'v1' && what === 'health') response = new Response('ok');
    else if (version === 'v1' && what === 'pair' && PAIR.test(id || '')) {
      response = await env.ROOMS.get(env.ROOMS.idFromName(id)).fetch(request);
    } else response = new Response('not found', { status: 404 });

    const out = new Response(response.body, response);
    for (const [k, v] of Object.entries(headers)) out.headers.set(k, v);
    out.headers.set('Cache-Control', 'no-store');
    return out;
  },
};
