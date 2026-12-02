// Persistence layer: only user-owned state ({ done, notes }) is stored, keyed by uid.
// Problem metadata always comes from INITIAL_PROBLEMS, so the data file can change
// (problems added, removed, retitled) without wiping anyone's progress.

export const STORAGE_KEY = 'dsa_progress_v3';
const LEGACY_KEYS = ['dsa_multi_sheet_tracker_v2'];

// Build a { [uid]: { done, notes } } map containing only entries that differ from defaults.
export function extractProgress(problems) {
  const progress = {};
  for (const p of problems) {
    if (!p || typeof p.uid !== 'string') continue;
    const done = p.done === true;
    const notes = typeof p.notes === 'string' ? p.notes : '';
    if (done || notes) progress[p.uid] = { done, notes };
  }
  return progress;
}

// Accepts a v3 progress map, a v3 export envelope, or a legacy full-problem array.
// Returns a progress map, or null if the shape is unrecognised.
export function normalizeProgress(data) {
  if (Array.isArray(data)) return extractProgress(data);
  if (data && typeof data === 'object') {
    if (data.progress && typeof data.progress === 'object' && !Array.isArray(data.progress)) {
      return normalizeProgress(data.progress);
    }
    const progress = {};
    for (const [uid, entry] of Object.entries(data)) {
      if (!entry || typeof entry !== 'object') continue;
      const done = entry.done === true;
      const notes = typeof entry.notes === 'string' ? entry.notes : '';
      if (done || notes) progress[uid] = { done, notes };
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
      ? { ...p, done: saved.done, notes: saved.notes }
      : { ...p, done: false, notes: '' };
  });
}

export function loadProgress() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return normalizeProgress(JSON.parse(saved)) || {};

    // One-time migration from older storage formats.
    for (const key of LEGACY_KEYS) {
      const legacy = localStorage.getItem(key);
      if (!legacy) continue;
      const progress = normalizeProgress(JSON.parse(legacy));
      if (progress) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
        localStorage.removeItem(key);
        return progress;
      }
    }
  } catch (e) {
    console.error('Failed to load progress from localStorage:', e);
  }
  return {};
}

export function saveProgress(problems) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(extractProgress(problems)));
  } catch (e) {
    console.error('Failed to save progress to localStorage:', e);
  }
}

export function clearProgress() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
  } catch (e) {
    console.error('Failed to clear progress:', e);
  }
}
