// Supersets: two exercises done back to back, resting only after both.
// A plan day's items and a workout's entries mark a pair with the same short
// `superset` value on both. It only counts while the two are next to each
// other, so a list never needs fixing up after a change (tidy just drops
// leftovers, e.g. after one of the two was removed).

import type { Entry, WorkoutSet } from './types.ts';

// Anything in such a list: a plan day's item or a workout's entry.
type Linkable = { superset?: string };

const newLink = () => Math.random().toString(36).slice(2, 8);
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const unlinked = <T extends Linkable>({ superset, ...rest }: T) => rest as T;

// The index of the other exercise in i's pair, or -1.
export function partnerOf(list: Linkable[], i: number) {
  const link = list[i]?.superset;
  if (!link) return -1;
  if (list[i - 1]?.superset === link && list[i - 2]?.superset !== link) return i - 1;
  if (list[i + 1]?.superset === link && list[i + 2]?.superset !== link) return i + 1;
  return -1;
}

// The list as groups for showing it: [{ items: [x] , at }] or a pair
// [{ items: [a, b], at }] (at: index of the first one).
export function groups<T extends Linkable>(list: T[]) {
  const out: { items: T[]; at: number }[] = [];
  for (let i = 0; i < list.length; i++) {
    if (partnerOf(list, i) === i + 1) {
      out.push({ items: [list[i], list[i + 1]], at: i });
      i++;
    } else out.push({ items: [list[i]], at: i });
  }
  return out;
}

// Without a pair's link where the pair isn't one any more.
export function tidy<T extends Linkable>(list: T[]): T[] {
  if (!list.some((x) => x.superset)) return list;
  return list.map((x, i) => {
    return x.superset && partnerOf(list, i) < 0 ? unlinked(x) : x;
  });
}

// i and the one after it as a superset (each leaves a pair it was in).
export function linkWithNext<T extends Linkable>(list: T[], i: number): T[] {
  if (i < 0 || i + 1 >= list.length) return list;
  const link = newLink();
  const freed = new Set([i, i + 1, partnerOf(list, i), partnerOf(list, i + 1)]);
  return list.map((x, k) => (freed.has(k) ? unlinked(x) : x)).map((x, k) => (k === i || k === i + 1 ? { ...x, superset: link } : x));
}

// i with j (anywhere in the list, not in a pair): j moves right after i.
export function linkWith<T extends Linkable>(list: T[], i: number, j: number): T[] {
  if (i === j || partnerOf(list, j) >= 0) return list;
  const rest = list.filter((_, k) => k !== j);
  const at = rest.indexOf(list[i]);
  return linkWithNext([...rest.slice(0, at + 1), list[j], ...rest.slice(at + 1)], at);
}

// i's pair back to two separate exercises.
export function unlink<T extends Linkable>(list: T[], i: number): T[] {
  const p = partnerOf(list, i);
  if (p < 0) return list;
  return list.map((x, k) => (k === i || k === p ? unlinked(x) : x));
}

// Move i up (−1) or down (+1). Inside a pair it swaps the two; at a pair's
// edge the pair moves as one; past another pair it jumps over both.
export function moveIn<T extends Linkable>(list: T[], i: number, by: number): T[] {
  const p = partnerOf(list, i);
  if (p >= 0 && p === i + by) {
    const next = [...list];
    [next[i], next[p]] = [next[p], next[i]];
    return next;
  }
  const block = p < 0 ? [i, i] : [Math.min(i, p), Math.max(i, p)];
  const edge = by < 0 ? block[0] - 1 : block[1] + 1;
  if (edge < 0 || edge >= list.length) return list;
  const q = partnerOf(list, edge);
  const other = q < 0 ? [edge, edge] : [Math.min(edge, q), Math.max(edge, q)];
  const a = by < 0 ? other : block;
  const b = by < 0 ? block : other;
  return [...list.slice(0, a[0]), ...list.slice(b[0], b[1] + 1), ...list.slice(a[0], a[1] + 1), ...list.slice(b[1] + 1)];
}

// A partner doing the same workout on your phone does each pair the other
// way round (you on the first while they're on the second).
export function otherWayRound<T extends Linkable>(list: T[]): T[] {
  const next = [...list];
  for (const g of groups(list)) if (g.items.length === 2) [next[g.at], next[g.at + 1]] = [g.items[1], g.items[0]];
  return next;
}

// After a set of entry i: the other exercise of its pair when that's next
// (it has a set left and fewer done), else null (then it's a normal rest).
export function supersetNext(entries: Entry[], i: number): Entry | null {
  const p = partnerOf(entries, i);
  if (p < 0) return null;
  const done = (e: { sets: WorkoutSet[] }) => e.sets.filter((s) => s.done).length;
  const other = entries[p];
  return other.sets.some((s) => !s.done) && done(other) < done(entries[i]) ? other : null;
}
