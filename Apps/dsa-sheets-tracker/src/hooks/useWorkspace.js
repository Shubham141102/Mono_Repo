import { useCallback, useEffect, useRef, useState } from 'react';
import { emptyWorkspace, setSketch, updateApproach } from '../lib/workspace.js';
import {
  isWorkspaceStorageAvailable,
  loadWorkspace,
  saveWorkspace
} from '../lib/workspaceStore.js';

const SAVE_DEBOUNCE_MS = 700;

/**
 * Loads one problem's workspace and auto-saves edits (debounced, flushed when the tab is
 * hidden/closed or the workspace is left).
 *
 * status: 'loading' | 'saved' | 'unsaved' | 'saving' | 'error' | 'unavailable'
 */
export function useWorkspace(uid) {
  const [workspace, setWorkspace] = useState(emptyWorkspace);
  const [status, setStatus] = useState('loading');
  const [loadedUid, setLoadedUid] = useState(null);

  const latestRef = useRef({ uid, workspace, dirty: false });
  const timerRef = useRef(null);
  const [available] = useState(isWorkspaceStorageAvailable);

  const persist = useCallback(async () => {
    clearTimeout(timerRef.current);
    timerRef.current = null;
    const { uid: saveUid, workspace: ws, dirty } = latestRef.current;
    if (!dirty || !available) return;
    latestRef.current.dirty = false;
    setStatus('saving');
    try {
      await saveWorkspace(saveUid, ws);
      // Only report "saved" if nothing changed while the write was in flight.
      if (!latestRef.current.dirty) setStatus('saved');
    } catch (e) {
      console.error('Failed to save workspace:', e);
      latestRef.current.dirty = true;
      setStatus('error');
    }
  }, [available]);

  // Load whenever the problem changes (flushing the previous one first).
  useEffect(() => {
    let cancelled = false;
    if (!available) {
      latestRef.current = { uid, workspace: emptyWorkspace(), dirty: false };
      setWorkspace(latestRef.current.workspace);
      setLoadedUid(uid);
      setStatus('unavailable');
      return undefined;
    }
    setStatus('loading');
    loadWorkspace(uid)
      .then((ws) => {
        if (cancelled) return;
        latestRef.current = { uid, workspace: ws, dirty: false };
        setWorkspace(ws);
        setLoadedUid(uid);
        setStatus('saved');
      })
      .catch((e) => {
        if (cancelled) return;
        console.error('Failed to load workspace:', e);
        latestRef.current = { uid, workspace: emptyWorkspace(), dirty: false };
        setWorkspace(latestRef.current.workspace);
        setLoadedUid(uid);
        setStatus('error');
      });
    return () => {
      cancelled = true;
      persist();
    };
  }, [uid, available, persist]);

  // Flush pending edits when the tab is hidden or closed.
  useEffect(() => {
    const onVisibility = () => document.visibilityState === 'hidden' && persist();
    window.addEventListener('beforeunload', persist);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', persist);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [persist]);

  const apply = useCallback(
    (change) => {
      const next = change(latestRef.current.workspace);
      latestRef.current = { ...latestRef.current, workspace: next, dirty: true };
      setWorkspace(next);
      if (!available) return;
      setStatus('unsaved');
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(persist, SAVE_DEBOUNCE_MS);
    },
    [available, persist]
  );

  const update = useCallback(
    (approachId, field, value) => apply((ws) => updateApproach(ws, approachId, field, value)),
    [apply]
  );

  const updateSketch = useCallback((sketch) => apply((ws) => setSketch(ws, sketch)), [apply]);

  return {
    workspace,
    status,
    ready: loadedUid === uid && status !== 'loading',
    update,
    updateSketch,
    flush: persist
  };
}
