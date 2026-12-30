// Turning numbers and dates into text for the screen, and text typed by the
// user back into numbers. No app logic here.

// ---- Numbers ----------------------------------------------------------------

// Text typed into a number field → number, null (empty) or undefined (not a
// number yet, e.g. "-" or "abc"). Accepts "62,5" as well as "62.5".
export function parseNumber(text: unknown): number | null | undefined {
  const t = String(text ?? '').trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

// One decimal, without float noise: 62.50000001 → 62.5 (weights, estimates).
export const round1 = (n: number) => Math.round(n * 10) / 10;

// A number for display, without trailing zeros: 62.5 → "62.5", 60 → "60".
export const formatNumber = (n: number | null | undefined) => (n == null ? '' : String(Math.round(n * 100) / 100));

// A title that never leaves a short last word alone on its own line:
// "Full body A" wraps as "Full / body A", not "Full body / A".
export const keepLastWord = (text: string | null | undefined) => String(text ?? '').replace(/ (\S{1,3})$/, '\u00a0$1');

// Big totals with thousands separators: 12345 → "12,345".
export const formatTotal = (n: number) => Math.round(n).toLocaleString();

// Sets can be fractional (helping muscles count ½): 2.5 → "2.5", 3 → "3".
export const formatSets = (n: number) => String(Math.round(n * 2) / 2);

// A change as a percentage: 0.27 → "+27%", −0.05 → "−5%".
export function formatChange(change: number) {
  const p = Math.round(change * 100);
  return `${p < 0 ? '−' : '+'}${Math.abs(p)}%`;
}

// The word for a count: plural(1, 'set') → "set", plural(3, 'set') → "sets".
export const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);

// A count with its word: count(3, 'set') → "3 sets", count(1, 'day') → "1 day".
export const count = (n: number, one: string, many?: string) => `${n} ${plural(n, one, many)}`;

// −20 → "−20 kg", 10 → "+10 kg", 0 → "BW" (bodyweight).
export function formatSigned(n: number | null | undefined, unit = '') {
  if (!n) return 'BW';
  return `${n < 0 ? '−' : '+'}${formatNumber(Math.abs(n))}${unit ? ' ' + unit : ''}`;
}

// Seconds: 45 → "45 s", 90 → "1:30".
export function formatSeconds(sec: number | null | undefined) {
  const s = Math.round(sec || 0);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---- Dates and times --------------------------------------------------------

export const formatDate = (iso: string | number | Date) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

// A short "when" for a small tile: "Today", the weekday within the last week
// ("Mon"), else the date ("23 Nov").
export function shortWhen(iso: string, now = new Date()) {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const date = new Date(iso);
  const days = Math.round((midnight(now) - midnight(date)) / 86400000);
  if (days <= 0) return 'Today';
  if (days < 7) return date.toLocaleDateString(undefined, { weekday: 'short' });
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export const formatShortDate = (iso: string | number | Date) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'numeric' });

export const formatTime = (iso: string | number | Date) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

// 3 900 000 ms → "1 h 5 min"
export function formatDuration(ms: number) {
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return h ? `${h} h ${m} min` : `${m} min`;
}

// A running timer: 75 000 ms → "1:15"
export function formatClock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
