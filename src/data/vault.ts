// Backups on the relay (relay/src/vault.ts), opened only by a recovery code.
//
// The code is the only secret: from it the phone derives the vault's id (to
// find the copies) and a separate key (to lock and open them, AES-GCM). The
// relay gets the id and locked text, never the code or the key, so neither
// it nor whoever runs it can read a backup. Lose the code and the phone, and
// nobody can open it.
//
//   newCode()                    'K7X4-QM2D-9HTR-B3PZ' (80 random bits)
//   cleanCode(text)              what someone typed → a code, or null
//   await saveCopy(kind, code, data)      kind 'backup' | 'move'
//   await listCopies(kind, code)          [{ at, size }] newest first
//   await openCopy(kind, code, at)        the data
//   await forget(kind, code)              all copies deleted

const RELAY = (import.meta.env.VITE_RELAY_URL || '').replace(/\/$/, '');

export type CopyKind = 'backup' | 'move';
export interface Copy {
  at: number; // when it was saved (ms, the relay's clock; also its name there)
  size: number;
}
type Keys = { id: string; key: CryptoKey };
const groups = (chars: string) => (chars.match(/.{4}/g) || []).join('-');

// Letters and digits that can't be mixed up (no I, L, O, U), five bits each.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return groups([...bytes].map((b) => ALPHABET[b % 32]).join(''));
}

// Typed or pasted: any case, any dashes or spaces, O for 0 and I or L for 1.
export function cleanCode(text: string | null | undefined) {
  const chars = String(text || '')
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  if (chars.length !== 16 || [...chars].some((c) => !ALPHABET.includes(c))) return null;
  return groups(chars);
}

const toB64 = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64 = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

// The vault id and the key, from the code (slow on purpose: 100,000 rounds).
const derived = new Map<string, Promise<Keys>>();
function keysOf(code: string): Promise<Keys> {
  if (!derived.has(code)) {
    derived.set(
      code,
      (async () => {
        const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code.replace(/-/g, '')), 'PBKDF2', false, ['deriveBits']);
        const salt = new TextEncoder().encode('pumpking-backup-1');
        const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, base, 512));
        const key = await crypto.subtle.importKey('raw', bits.subarray(32), 'AES-GCM', false, ['encrypt', 'decrypt']);
        return { id: toB64(bits.subarray(0, 18)), key };
      })(),
    );
  }
  return derived.get(code)!;
}

async function squeeze(bytes: Uint8Array<ArrayBuffer>, Stream: typeof CompressionStream | typeof DecompressionStream, format: CompressionFormat) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new Stream(format))).arrayBuffer());
}

// Locked text: "1." + base64(iv + AES-GCM(gzip(JSON))).
export async function lock(data: unknown, code: string) {
  const { key } = await keysOf(code);
  const plain = await squeeze(new TextEncoder().encode(JSON.stringify(data)), CompressionStream, 'gzip');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  const out = new Uint8Array(12 + sealed.length);
  out.set(iv);
  out.set(sealed, 12);
  return `1.${toB64(out)}`;
}

export async function unlock(text: string, code: string): Promise<unknown> {
  const { key } = await keysOf(code);
  if (!text.startsWith('1.')) throw new Error('This backup is from a newer version of the app. Update the app and try again.');
  const bytes = fromB64(text.slice(2));
  let plain;
  try {
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12) }, key, bytes.subarray(12));
  } catch {
    throw new Error("This code doesn't open the backup.");
  }
  return JSON.parse(new TextDecoder().decode(await squeeze(new Uint8Array(plain), DecompressionStream, 'gzip')));
}

async function request(kind: CopyKind, code: string, rest = '', options: RequestInit = {}) {
  const { id } = await keysOf(code);
  let res;
  try {
    res = await fetch(`${RELAY}/v1/${kind}/${id}${rest}`, { cache: 'no-store', ...options });
  } catch {
    throw new Error('No connection. It will try again later.');
  }
  if (res.status === 429) throw new Error('Saved a moment ago.');
  if (!res.ok) throw new Error(`The backup server said ${res.status}.`);
  return res.json();
}

export async function saveCopy(kind: CopyKind, code: string, data: unknown) {
  return request(kind, code, '', { method: 'PUT', body: await lock(data, code), headers: { 'Content-Type': 'text/plain' } });
}
export const listCopies = async (kind: CopyKind, code: string): Promise<Copy[]> => (await request(kind, code)).copies;
export const openCopy = async (kind: CopyKind, code: string, at: number) => unlock((await request(kind, code, `/${at}`)).data, code);
export const forget = (kind: CopyKind, code: string) => request(kind, code, '', { method: 'DELETE' });
