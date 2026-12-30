// Progress photos: the parts that are plain logic (the camera and storage are
// in components/photos and data/photos.js).
//   photo: { id, takenAt, image: Blob, adjust? }

import { DAY } from './calendar.js';

export const PHOTOS_HINT =
  'Only on this phone, never shared. Take one every few weeks, in the same spot, light and time of day: then changes show that the mirror misses. Back them up in Settings → Backup (separately: photos are big).';

// How a photo is shown (PhotoView): { tilt: degrees, light: 1 = as taken,
// warmth: −1 (bluer) … 1 (warmer) }. Within these ranges.
export const ADJUST = {
  tilt: { min: -10, max: 10, step: 0.5, plain: 0 },
  light: { min: 0.6, max: 1.6, step: 0.05, plain: 1 },
  warmth: { min: -1, max: 1, step: 0.05, plain: 0 },
};

// Adjustments kept within range (from a file), or null when there are none.
export function cleanAdjust(adjust) {
  if (!adjust || typeof adjust !== 'object') return null;
  const out = {};
  for (const [key, { min, max, plain }] of Object.entries(ADJUST)) {
    const v = Number(adjust[key]);
    if (Number.isFinite(v) && v !== plain) out[key] = Math.min(max, Math.max(min, v));
  }
  return Object.keys(out).length ? out : null;
}

// Oldest first.
export const byDate = (photos) => [...photos].sort((a, b) => a.takenAt.localeCompare(b.takenAt));

// "Week 6" for a photo, counted from the first one ("First" for that one).
export function weekLabel(photo, first) {
  if (!first || photo.id === first.id) return 'First';
  const weeks = Math.round((Date.parse(photo.takenAt) - Date.parse(first.takenAt)) / (7 * DAY));
  return weeks < 1 ? 'Same week' : `Week ${weeks}`;
}

// The body weight logged closest to the photo's day, within 3 days, or null.
// bodyWeights: [{ date: 'YYYY-MM-DD', weight }] (bodyWeight.js)
export function weightNear(photo, bodyWeights = []) {
  const day = Date.parse(photo.takenAt.slice(0, 10));
  let best = null;
  for (const entry of bodyWeights) {
    const gap = Math.abs(Date.parse(entry.date) - day);
    if (gap <= 3 * DAY && (!best || gap < best.gap)) best = { gap, weight: entry.weight };
  }
  return best?.weight ?? null;
}
