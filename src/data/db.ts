// The on-phone database (IndexedDB). Nothing leaves the device.
//
// Four "stores" (think: tables), each holding plain objects:
//   exercises  { id, name, type, muscles? }        see model/exercises.js
//   workouts   { id, startedAt, finishedAt, … }    see model/workouts.js
//   plans      { id, name, days: [...] }           see model/plans.js
//   settings   { key, value }                      see model/settings.js
// and, apart from them (big, not in the normal backup or loaded at start):
//   photos     { id, takenAt, image: Blob, adjust? } see data/photos.js
//
// All functions return Promises (IndexedDB is asynchronous).

import type { AppData } from '../model/types.ts';

const DB_NAME = 'workout-app';
const DB_VERSION = 3; // the database structure (2: plans, 3: photos); data changes are handled in migrations.js
const STORES = ['exercises', 'workouts', 'plans', 'settings'] as const;
export const PHOTOS = 'photos';
type DataStore = (typeof STORES)[number];
export type StoreName = DataStore | typeof PHOTOS;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb() {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    // Runs the first time on a phone, and when DB_VERSION goes up: create missing stores.
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of [...STORES, PHOTOS]) {
        if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: store === 'settings' ? 'key' : 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

// Run work inside one transaction and resolve when it's safely written.
async function transaction<T>(stores: StoreName | readonly StoreName[], mode: IDBTransactionMode, work: (tx: IDBTransaction) => IDBRequest<T> | void) {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const result = work(tx);
    tx.oncomplete = () => resolve(result?.result as T);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Saving was cancelled'));
  });
}

export const getAll = <T>(store: StoreName) => transaction<T[]>(store, 'readonly', (tx) => tx.objectStore(store).getAll());
export const count = (store: StoreName) => transaction<number>(store, 'readonly', (tx) => tx.objectStore(store).count());
export const put = (store: StoreName, item: object) => transaction(store, 'readwrite', (tx) => tx.objectStore(store).put(item));
export const remove = (store: StoreName, id: string) => transaction(store, 'readwrite', (tx) => tx.objectStore(store).delete(id));

// The stored lists, as they are (settings as { key, value } rows).
export type StoredData = Pick<AppData, 'exercises' | 'workouts' | 'plans'> & { settings: { key: string; value: unknown }[] };

// Everything at once: { exercises, workouts, plans, settings }
export async function loadAll(): Promise<StoredData> {
  const lists = await Promise.all(STORES.map((store) => getAll(store)));
  return Object.fromEntries(STORES.map((store, i) => [store, lists[i]])) as StoredData;
}

// Replace everything (restoring a backup, or saving migrated data) in one go:
// either all of it is written or none of it.
export function replaceAll(data: Partial<Record<DataStore, object[]>>) {
  return transaction(STORES, 'readwrite', (tx) => {
    for (const store of STORES) {
      const s = tx.objectStore(store);
      s.clear();
      for (const item of data[store] || []) s.put(item);
    }
  });
}

// Ask the browser not to delete our data when the phone runs low on space.
export async function requestPersistentStorage() {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

export const isStoragePersisted = () => navigator.storage?.persisted?.() ?? Promise.resolve(null);
