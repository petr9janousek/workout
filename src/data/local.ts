// Small things remembered on this phone (localStorage), as JSON: a folded
// card, what was already shown, a code waiting to be scanned. Real data goes
// in the database (db.js). Never throws: without storage (private mode, full)
// loading gives the fallback and saving does nothing.
//   loadLocal(key, fallback = null)
//   saveLocal(key, value)   null or undefined: forget it

export function loadLocal<T>(key: string, fallback: T): T;
export function loadLocal<T>(key: string): T | null;
export function loadLocal<T>(key: string, fallback: T | null = null): T | null {
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? fallback : JSON.parse(saved);
  } catch {
    return fallback;
  }
}

export function saveLocal(key: string, value: unknown) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // no storage: just not remembered
  }
}
