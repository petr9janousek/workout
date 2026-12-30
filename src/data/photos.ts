// Progress photos on this phone (their own store in db.js). They're big, so
// they're kept apart: not loaded with the rest at start, not in the normal
// backup (Settings → Backup has its own photos file), never sent anywhere.
//
//   const photos = usePhotos(); // oldest first, null while loading (loads them)
//   const n = usePhotoCount(); // how many, without loading them (null at first)
//   await addPhoto(blob); await updatePhoto(id, { adjust }); await deletePhoto(id);
//   urlOf(photo) → an address for <img src>

import { useEffect } from 'react';
import { createStore } from '../hooks/store.ts';
import { getAll, put, remove, count, PHOTOS } from './db.ts';
import { byDate, cleanAdjust } from '../model/photos.ts';
import { newId } from '../model/ids.ts';
import type { Photo } from '../model/types.ts';

const photos = createStore<Photo[] | null>(null); // the list, loaded on first use
const photoCount = createStore<number | null>(null);
const urls = new Map<string, string>(); // photo id → object URL

async function reload() {
  const list = byDate(await getAll<Photo>(PHOTOS));
  photos.set(list);
  photoCount.set(list.length);
}

export function usePhotos() {
  useEffect(() => {
    if (!photos.get()) reload();
  }, []);
  return photos.use();
}

export function usePhotoCount() {
  useEffect(() => {
    if (photoCount.get() === null) count(PHOTOS).then((n) => photoCount.set(n));
  }, []);
  return photoCount.use();
}

// All of them now (e.g. to save them to a file).
export async function loadPhotos(): Promise<Photo[]> {
  if (!photos.get()) await reload();
  return photos.get() || [];
}

export function urlOf(photo: Photo): string {
  if (!urls.has(photo.id)) urls.set(photo.id, URL.createObjectURL(photo.image));
  return urls.get(photo.id)!;
}

export async function addPhoto(image: Blob, takenAt = new Date().toISOString()) {
  await put(PHOTOS, { id: newId(), takenAt, image });
  await reload();
}

export async function updatePhoto(id: string, changes: Partial<Photo>) {
  const photo = (await loadPhotos()).find((p) => p.id === id);
  await put(PHOTOS, { ...photo, ...changes });
  await reload();
}

export async function deletePhoto(id: string) {
  await remove(PHOTOS, id);
  if (urls.has(id)) URL.revokeObjectURL(urls.get(id)!);
  urls.delete(id);
  await reload();
}

// ---- The photos file (a backup of the photos only) ----
//   { app: 'workout', kind: 'photos', version: 1, photos: [{ id, takenAt, adjust?, image: 'data:image/jpeg;base64,…' }] }

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

function fromDataUrl(url: string) {
  const [head, base64] = url.split(',');
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: head.slice(5).split(';')[0] });
}

export async function photosFile(list: Photo[]) {
  return {
    app: 'workout',
    kind: 'photos',
    version: 1,
    photos: await Promise.all(list.map(async ({ id, takenAt, adjust, image }) => ({ id, takenAt, ...(adjust ? { adjust } : {}), image: await toDataUrl(image) }))),
  };
}

// Adds the photos from a file that aren't on this phone yet. Returns how many.
export async function restorePhotos(text: string) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a photos backup.');
  }
  if (data?.app !== 'workout' || data.kind !== 'photos' || !Array.isArray(data.photos)) throw new Error('This file is not a photos backup.');
  const have = new Set((await getAll<Photo>(PHOTOS)).map((p) => p.id));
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
