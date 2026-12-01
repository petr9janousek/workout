// Small things remembered on this phone (localStorage), as JSON: a folded
// card, what was already shown, a code waiting to be scanned. Real data goes
// in the database (db.js). Never throws: without storage (private mode, full)
// loading gives the fallback and saving does nothing.
//   loadLocal(key, fallback = null)
//   saveLocal(key, value)   null or undefined: forget it

export function loadLocal(key, fallback = null) {
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? fallback : JSON.parse(saved);
  } catch {
    return fallback;
  }
}

export function saveLocal(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // no storage: just not remembered
  }
}
