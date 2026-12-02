import { useCallback, useEffect, useRef, useState } from 'react';
import { INITIAL_PROBLEMS } from '../data/problemsData.js';
import { applyProgress, clearProgress, loadProgress, saveProgress } from '../lib/progress.js';

const SAVE_DEBOUNCE_MS = 400;
const KNOWN_UIDS = new Set(INITIAL_PROBLEMS.map((p) => p.uid));

/**
 * Owns the problem list and its persistence. Writes are debounced and flushed
 * when the tab is hidden or closed, so typing notes doesn't hammer localStorage.
 */
export function useProgress() {
  const [problems, setProblems] = useState(() => applyProgress(INITIAL_PROBLEMS, loadProgress()));

  const latestRef = useRef(problems);
  const timerRef = useRef(null);
  const skipSaveRef = useRef(false);

  useEffect(() => {
    latestRef.current = problems;
    if (skipSaveRef.current) {
      skipSaveRef.current = false;
      return;
    }
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      saveProgress(problems);
    }, SAVE_DEBOUNCE_MS);
  }, [problems]);

  useEffect(() => {
    const flush = () => {
      if (!timerRef.current) return;
      clearTimeout(timerRef.current);
      timerRef.current = null;
      saveProgress(latestRef.current);
    };
    const onVisibility = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      flush();
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const updateWhere = useCallback((predicate, patch) => {
    setProblems((prev) => prev.map((p) => (predicate(p) ? { ...p, ...patch } : p)));
  }, []);

  const toggleDone = useCallback((uid) => {
    setProblems((prev) => prev.map((p) => (p.uid === uid ? { ...p, done: !p.done } : p)));
  }, []);

  const setDone = useCallback(
    (uid, done) => updateWhere((p) => p.uid === uid, { done }),
    [updateWhere]
  );

  const setSectionDone = useCallback(
    (sheet, day, done) => updateWhere((p) => p.sheet === sheet && p.day === day, { done }),
    [updateWhere]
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
    setProblems(applyProgress(INITIAL_PROBLEMS, progress));
    return { matched, skipped: entries.length - matched };
  }, []);

  const resetAll = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = null;
    skipSaveRef.current = true;
    clearProgress();
    setProblems(applyProgress(INITIAL_PROBLEMS, {}));
  }, []);

  return {
    problems,
    toggleDone,
    setDone,
    setSectionDone,
    updateNote,
    importProgress,
    resetAll
  };
}
