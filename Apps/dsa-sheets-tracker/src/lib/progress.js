// Persistence layer: only user-owned state is stored, keyed by problem uid:
//   { [uid]: { done, notes, t } }   where t = when it last changed (ms since epoch, 0 = unknown).
// Problem metadata always comes from INITIAL_PROBLEMS, so the data file can change
// (problems added, removed, retitled) without wiping anyone's progress.
//
// Guests use STORAGE_KEY; signed-in users get their own key (storageKeyFor), so people
// sharing a browser never see each other's progress. A cleared entry is kept as a
// "tombstone" ({ done: false, notes: '', t }) so the change can sync to other devices.

export const STORAGE_KEY = 'dsa_progress_v3';
const LEGACY_KEYS = ['dsa_multi_sheet_tracker_v2'];

/** localStorage key for a user's progress (guest when userId is falsy). */
export const storageKeyFor = (userId) => (userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY);

const toEntry = (raw) => {
  const done = raw.done === true;
  const notes = typeof raw.notes === 'string' ? raw.notes : '';
  const t = typeof raw.t === 'number' && Number.isFinite(raw.t) && raw.t > 0 ? raw.t : 0;
  return { done, notes, t };
};

const isWorthKeeping = (e) => e.done || e.notes || e.t > 0;

// Build a { [uid]: { done, notes, t } } map of everything that differs from defaults or
// has a change time (tombstones).
export function extractProgress(problems) {
  const progress = {};
  for (const p of problems) {
    if (!p || typeof p.uid !== 'string') continue;
    const entry = toEntry(p);
    if (isWorthKeeping(entry)) progress[p.uid] = entry;
  }
  return progress;
}

// Accepts a progress map, an export envelope, or a legacy full-problem array.
// Returns a progress map, or null if the shape is unrecognised.
export function normalizeProgress(data) {
  if (Array.isArray(data)) return extractProgress(data);
  if (data && typeof data === 'object') {
    if (data.progress && typeof data.progress === 'object' && !Array.isArray(data.progress)) {
      return normalizeProgress(data.progress);
    }
    const progress = {};
    for (const [uid, raw] of Object.entries(data)) {
      if (!raw || typeof raw !== 'object') continue;
      const entry = toEntry(raw);
      if (isWorthKeeping(entry)) progress[uid] = entry;
    }
    return progress;
  }
  return null;
}

// Overlay saved progress onto the canonical problem list. Unknown uids are ignored.
export function applyProgress(baseProblems, progress) {
  return baseProblems.map((p) => {
    const saved = progress[p.uid];
    return saved
      ? { ...p, done: saved.done, notes: saved.notes, t: saved.t ?? 0 }
      : { ...p, done: false, notes: '', t: 0 };
  });
}

export function loadProgress(key = STORAGE_KEY) {
  try {
    const saved = localStorage.getItem(key);
    if (saved) return normalizeProgress(JSON.parse(saved)) || {};

    // One-time migration from older storage formats (guest storage only).
    if (key !== STORAGE_KEY) return {};
    for (const legacyKey of LEGACY_KEYS) {
      const legacy = localStorage.getItem(legacyKey);
      if (!legacy) continue;
      const progress = normalizeProgress(JSON.parse(legacy));
      if (progress) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
        localStorage.removeItem(legacyKey);
        return progress;
      }
    }
  } catch (e) {
    console.error('Failed to load progress from localStorage:', e);
  }
  return {};
}

export function saveProgress(problems, key = STORAGE_KEY) {
  try {
    localStorage.setItem(key, JSON.stringify(extractProgress(problems)));
  } catch (e) {
    console.error('Failed to save progress to localStorage:', e);
  }
}

export function clearProgress(key = STORAGE_KEY) {
  try {
    localStorage.removeItem(key);
    if (key === STORAGE_KEY) LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
  } catch (e) {
    console.error('Failed to clear progress:', e);
  }
}
