// Progress photos on this phone (their own store in db.js). They're big, so
// they're kept apart: not loaded with the rest at start, not in the normal
// backup (Settings → Backup has its own photos file), never sent anywhere.
//
//   const photos = usePhotos(); // oldest first, null while loading (loads them)
//   const n = usePhotoCount(); // how many, without loading them (null at first)
//   await addPhoto(blob); await updatePhoto(id, { adjust }); await deletePhoto(id);
//   urlOf(photo) → an address for <img src>

import { useEffect, useSyncExternalStore } from 'react';
import { getAll, put, remove, count, PHOTOS } from './db.js';
import { byDate, cleanAdjust } from '../model/photos.js';
import { newId } from '../model/ids.js';

let photos = null; // loaded on first use
let photoCount = null;
const listeners = new Set();
const urls = new Map(); // photo id → object URL
const changed = () => listeners.forEach((l) => l());
const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));

async function reload() {
  photos = byDate(await getAll(PHOTOS));
  photoCount = photos.length;
  changed();
}

export function usePhotos() {
  const list = useSyncExternalStore(subscribe, () => photos);
  useEffect(() => {
    if (!photos) reload();
  }, []);
  return list;
}

export function usePhotoCount() {
  const n = useSyncExternalStore(subscribe, () => photoCount);
  useEffect(() => {
    if (photoCount === null) count(PHOTOS).then((c) => ((photoCount = c), changed()));
  }, []);
  return n;
}

// All of them now (e.g. to save them to a file).
export async function loadPhotos() {
  if (!photos) await reload();
  return photos;
}

export function urlOf(photo) {
  if (!urls.has(photo.id)) urls.set(photo.id, URL.createObjectURL(photo.image));
  return urls.get(photo.id);
}

export async function addPhoto(image, takenAt = new Date().toISOString()) {
  await put(PHOTOS, { id: newId(), takenAt, image });
  await reload();
}

export async function updatePhoto(id, changes) {
  const photo = (await loadPhotos()).find((p) => p.id === id);
  await put(PHOTOS, { ...photo, ...changes });
  await reload();
}

export async function deletePhoto(id) {
  await remove(PHOTOS, id);
  if (urls.has(id)) URL.revokeObjectURL(urls.get(id));
  urls.delete(id);
  await reload();
}

// ---- The photos file (a backup of the photos only) ----
//   { app: 'workout', kind: 'photos', version: 1, photos: [{ id, takenAt, adjust?, image: 'data:image/jpeg;base64,…' }] }

const toDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

function fromDataUrl(url) {
  const [head, base64] = url.split(',');
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: head.slice(5).split(';')[0] });
}

export async function photosFile(list) {
  return {
    app: 'workout',
    kind: 'photos',
    version: 1,
    photos: await Promise.all(list.map(async ({ id, takenAt, adjust, image }) => ({ id, takenAt, ...(adjust ? { adjust } : {}), image: await toDataUrl(image) }))),
  };
}

// Adds the photos from a file that aren't on this phone yet. Returns how many.
export async function restorePhotos(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a photos backup.');
  }
  if (data?.app !== 'workout' || data.kind !== 'photos' || !Array.isArray(data.photos)) throw new Error('This file is not a photos backup.');
  const have = new Set((await getAll(PHOTOS)).map((p) => p.id));
  let added = 0;
  for (const p of data.photos) {
    if (have.has(p.id) || typeof p.image !== 'string' || !p.image.startsWith('data:image/')) continue;
    const image = fromDataUrl(p.image);
    await put(PHOTOS, { id: p.id, takenAt: p.takenAt, ...(cleanAdjust(p.adjust) ? { adjust: cleanAdjust(p.adjust) } : {}), image });
    added++;
  }
  await reload();
  return added;
}
