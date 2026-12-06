import { useCallback, useEffect, useRef, useState } from 'react';
import { INITIAL_PROBLEMS } from '../data/problemsData.js';
import {
  STORAGE_KEY,
  applyProgress,
  extractProgress,
  loadProgress,
  saveProgress
} from '../lib/progress.js';

const SAVE_DEBOUNCE_MS = 400;
const KNOWN_UIDS = new Set(INITIAL_PROBLEMS.map((p) => p.uid));

/**
 * Owns the problem list and its persistence for one storage key (guest or a user).
 * Writes are debounced and flushed when the tab is hidden or closed, or when the key
 * changes (switching accounts), so nothing typed is lost. Every change records its time
 * (`t`) so cloud sync can tell which device's edit is newest.
 *
 * `linkedUids(uid)` (optional) returns the copies of a problem in other sheets. When given,
 * solving or unsolving a problem applies to every copy, and a problem counts as solved if
 * any copy is (see withLinkedDone).
 */
export function useProgress(storageKey = STORAGE_KEY, { linkedUids = null } = {}) {
  const [loadedKey, setLoadedKey] = useState(storageKey);
  const [problems, setProblems] = useState(() =>
    applyProgress(INITIAL_PROBLEMS, loadProgress(storageKey))
  );

  // Switching account: load that account's progress (React's "adjust state on prop change").
  if (loadedKey !== storageKey) {
    setLoadedKey(storageKey);
    setProblems(applyProgress(INITIAL_PROBLEMS, loadProgress(storageKey)));
  }

  const latestRef = useRef(problems);
  const pendingRef = useRef(null); // { key, problems } waiting to be written
  const timerRef = useRef(null);

  const flush = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = null;
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (pending) saveProgress(pending.problems, pending.key);
  }, []);

  useEffect(() => {
    latestRef.current = problems;
    // A save still pending for another account is written to that account first.
    if (pendingRef.current && pendingRef.current.key !== loadedKey) flush();
    pendingRef.current = { key: loadedKey, problems };
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(flush, SAVE_DEBOUNCE_MS);
  }, [problems, loadedKey, flush]);

  useEffect(() => {
    const onVisibility = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      flush();
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [flush]);

  const updateWhere = useCallback((predicate, patch) => {
    const t = Date.now();
    setProblems((prev) => prev.map((p) => (predicate(p) ? { ...p, ...patch, t } : p)));
  }, []);

  const expand = useCallback(
    (uids) => (linkedUids ? new Set(uids.flatMap((uid) => linkedUids(uid))) : new Set(uids)),
    [linkedUids]
  );

  /** Sets `done` on the given problems (and their copies), touching only real changes. */
  const setDoneFor = useCallback(
    (uids, done) => {
      const targets = expand(uids);
      const t = Date.now();
      setProblems((prev) =>
        prev.map((p) => (targets.has(p.uid) && p.done !== done ? { ...p, done, t } : p))
      );
    },
    [expand]
  );

  const toggleDone = useCallback(
    (uid) => {
      const targets = expand([uid]);
      const t = Date.now();
      setProblems((prev) => {
        // Solved if any copy is solved, so toggling it unsolves every copy.
        const done = !prev.some((p) => targets.has(p.uid) && p.done);
        return prev.map((p) => (targets.has(p.uid) && p.done !== done ? { ...p, done, t } : p));
      });
    },
    [expand]
  );

  const setDone = useCallback((uid, done) => setDoneFor([uid], done), [setDoneFor]);

  const setSectionDone = useCallback(
    (sheet, day, done) =>
      setDoneFor(
        INITIAL_PROBLEMS.filter((p) => p.sheet === sheet && p.day === day).map((p) => p.uid),
        done
      ),
    [setDoneFor]
  );

  const updateNote = useCallback(
    (uid, notes) => updateWhere((p) => p.uid === uid, { notes }),
    [updateWhere]
  );

  /** Replaces progress with an imported map. Returns match stats, or null if nothing matched. */
  const importProgress = useCallback((progress) => {
    const entries = Object.keys(progress);
    const matched = entries.filter((uid) => KNOWN_UIDS.has(uid)).length;
    if (entries.length > 0 && matched === 0) return null;
    // Imported entries count as changed now, so they sync to the account.
    const t = Date.now();
    const stamped = Object.fromEntries(
      Object.entries(progress).map(([uid, e]) => [uid, { ...e, t }])
    );
    setProblems((prev) =>
      applyProgress(INITIAL_PROBLEMS, {
        // Problems not in the file are cleared (tombstoned) so other devices clear them too.
        ...Object.fromEntries(
          prev.filter((p) => p.done || p.notes).map((p) => [p.uid, { done: false, notes: '', t }])
        ),
        ...stamped
      })
    );
    return { matched, skipped: entries.length - matched };
  }, []);

  /** Clears every problem. Cleared entries are kept as tombstones so the reset syncs. */
  const resetAll = useCallback(() => {
    const t = Date.now();
    setProblems((prev) =>
      prev.map((p) => (p.done || p.notes ? { ...p, done: false, notes: '', t } : p))
    );
  }, []);

  /** Replace progress without marking anything as changed (used by cloud sync). */
  const replaceProgress = useCallback((progressMap) => {
    setProblems(applyProgress(INITIAL_PROBLEMS, progressMap));
  }, []);

  /** Current progress as a map (latest values, even before React re-renders). */
  const getProgressMap = useCallback(() => extractProgress(latestRef.current), []);

  return {
    problems,
    toggleDone,
    setDone,
    setDoneFor,
    setSectionDone,
    updateNote,
    importProgress,
    resetAll,
    replaceProgress,
    getProgressMap
  };
}
