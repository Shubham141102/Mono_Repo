import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabase } from '../lib/supabaseClient.js';
import {
  deleteRemoteWorkspace,
  fetchRemoteProgress,
  fetchRemoteResources,
  fetchRemoteWorkspaceIndex,
  fetchRemoteWorkspaces,
  isMissingTable,
  pushProgress,
  pushResources,
  pushWorkspace
} from '../lib/cloud.js';
import { mergeProgress, planWorkspaceSync } from '../lib/sync.js';
import { mergeResources, sanitizeResources } from '../lib/resources.js';
import {
  deleteWorkspace,
  importWorkspaces,
  loadAllWorkspaces,
  setWorkspaceSink
} from '../lib/workspaceStore.js';

const PROGRESS_PUSH_DELAY = 1500;
const RESOURCES_PUSH_DELAY = 1000;
const WORKSPACE_PUSH_DELAY = 1200;
const REFOCUS_SYNC_MIN_GAP = 60_000;
const PERIODIC_SYNC = 5 * 60_000;

const metaKey = (userId) => `dsa_sync_meta:${userId}`;
const emptyMeta = () => ({
  progressPushedAt: 0,
  resourcesPushedAt: 0,
  wsSyncedAt: 0,
  pendingDeletes: []
});

export function readSyncMeta(userId) {
  try {
    return { ...emptyMeta(), ...JSON.parse(localStorage.getItem(metaKey(userId)) || '{}') };
  } catch {
    return emptyMeta();
  }
}

export function writeSyncMeta(userId, meta) {
  try {
    localStorage.setItem(metaKey(userId), JSON.stringify(meta));
  } catch {
    // Storage full or blocked: sync still works, it just repeats a little work next time.
  }
}

const wsTime = (ws) => {
  const t = Date.parse(ws?.updatedAt);
  return Number.isFinite(t) ? t : 0;
};

const sameProgress = (a, b) => {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every(
    (k) => b[k] && a[k].done === b[k].done && a[k].notes === b[k].notes && a[k].t === b[k].t
  );
};

const sameResources = (a, b) => {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => b[k] && a[k].t === b[k].t);
};

const failureStatus = () =>
  typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'error';

/**
 * Keeps the signed-in user's progress, workspaces and saved links in sync with the cloud.
 * Links are optional (`getResourceMap`/`replaceResources`); if the database predates the
 * resources table, they stay on this device and everything else still syncs.
 *
 * status: 'off' (signed out) | 'syncing' | 'synced' | 'offline' | 'error'
 */
export function useCloudSync({
  userId,
  ready = true,
  problems,
  getProgressMap,
  replaceProgress,
  onWorkspacesChanged,
  resources = null,
  getResourceMap = null,
  replaceResources = null
}) {
  const [status, setStatus] = useState(userId ? 'syncing' : 'off');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [syncedFor, setSyncedFor] = useState(userId);

  if (syncedFor !== userId) {
    setSyncedFor(userId);
    setStatus(userId ? 'syncing' : 'off');
    setLastSyncedAt(null);
  }

  const fns = useRef({});
  useEffect(() => {
    fns.current = {
      getProgressMap,
      replaceProgress,
      onWorkspacesChanged,
      getResourceMap,
      replaceResources
    };
  });

  const runningRef = useRef(false);
  const rerunRef = useRef(false);
  const initialDoneRef = useRef(false);
  const watermarkRef = useRef(0);
  const resWatermarkRef = useRef(0);
  const resourcesUnavailableRef = useRef(false);
  const resTimerRef = useRef(null);
  const lastFullSyncRef = useRef(0);
  const wsQueueRef = useRef(new Map());
  const wsTimerRef = useRef(null);
  const progressTimerRef = useRef(null);
  const fullSyncRef = useRef(null);

  // ---- Full two-way sync
  const fullSync = useCallback(async () => {
    if (!userId) return false;
    if (runningRef.current) {
      rerunRef.current = true;
      return false;
    }
    runningRef.current = true;
    setStatus('syncing');
    let ok = false;
    try {
      const sb = await getSupabase();
      const meta = readSyncMeta(userId);

      // Deletions that failed earlier (e.g. offline) go first, so they aren't pulled back.
      for (const uid of meta.pendingDeletes) await deleteRemoteWorkspace(sb, uid);
      meta.pendingDeletes = [];
      writeSyncMeta(userId, meta);

      // Progress: newest change per problem wins.
      const remote = await fetchRemoteProgress(sb);
      const local = fns.current.getProgressMap();
      const { merged, toPush } = mergeProgress(local, remote);
      const newest = Math.max(0, ...Object.values(merged).map((e) => e.t || 0));
      watermarkRef.current = Math.max(watermarkRef.current, newest);
      if (!sameProgress(merged, local)) fns.current.replaceProgress(merged);
      if (toPush.length) await pushProgress(sb, userId, toPush);
      meta.progressPushedAt = watermarkRef.current;

      // Workspaces (notes, sketches, solutions).
      const localAll = await loadAllWorkspaces();
      const localIndex = Object.fromEntries(
        Object.entries(localAll).map(([uid, ws]) => [uid, wsTime(ws)])
      );
      const remoteIndex = await fetchRemoteWorkspaceIndex(sb);
      const plan = planWorkspaceSync(localIndex, remoteIndex, meta.wsSyncedAt);
      if (plan.pull.length) {
        const pulled = await fetchRemoteWorkspaces(sb, plan.pull);
        await importWorkspaces(pulled, { silent: true });
      }
      for (const uid of plan.push) await pushWorkspace(sb, userId, uid, localAll[uid]);
      for (const uid of plan.deleteLocal) await deleteWorkspace(uid, { silent: true });
      meta.wsSyncedAt = Date.now();
      writeSyncMeta(userId, meta);
      if (plan.pull.length || plan.deleteLocal.length) fns.current.onWorkspacesChanged?.();

      // Saved links: newest change per link wins (deletions included).
      if (fns.current.getResourceMap && !resourcesUnavailableRef.current) {
        try {
          const remoteRes = sanitizeResources(await fetchRemoteResources(sb));
          const localRes = fns.current.getResourceMap();
          const res = mergeResources(localRes, remoteRes);
          const newestRes = Math.max(0, ...Object.values(res.merged).map((r) => r.t || 0));
          resWatermarkRef.current = Math.max(resWatermarkRef.current, newestRes);
          if (!sameResources(res.merged, localRes)) fns.current.replaceResources(res.merged);
          if (res.toPush.length) await pushResources(sb, userId, res.toPush);
          meta.resourcesPushedAt = resWatermarkRef.current;
          writeSyncMeta(userId, meta);
        } catch (e) {
          if (!isMissingTable(e)) throw e;
          resourcesUnavailableRef.current = true;
          console.warn(
            'Saved links are not syncing: the "resources" table is missing. Run supabase/schema.sql again.'
          );
        }
      }

      initialDoneRef.current = true;
      lastFullSyncRef.current = Date.now();
      setLastSyncedAt(Date.now());
      setStatus('synced');
      ok = true;
    } catch (e) {
      console.error('Cloud sync failed:', e);
      setStatus(failureStatus());
    } finally {
      runningRef.current = false;
      if (rerunRef.current) {
        // Something asked for a sync while this one ran: run once more with fresh data.
        rerunRef.current = false;
        fullSyncRef.current?.();
      }
    }
    return ok;
  }, [userId]);

  useEffect(() => {
    fullSyncRef.current = fullSync;
  }, [fullSync]);

  // ---- Upload queued workspace changes
  const flushWorkspaces = useCallback(async () => {
    clearTimeout(wsTimerRef.current);
    wsTimerRef.current = null;
    if (!userId || wsQueueRef.current.size === 0) return true;
    const queue = new Map(wsQueueRef.current);
    wsQueueRef.current.clear();
    try {
      const sb = await getSupabase();
      for (const [uid, ws] of queue) {
        if (ws) await pushWorkspace(sb, userId, uid, ws);
        else await deleteRemoteWorkspace(sb, uid);
        queue.delete(uid);
      }
      setStatus('synced');
      setLastSyncedAt(Date.now());
      return true;
    } catch (e) {
      console.error('Could not upload workspace changes:', e);
      // Remember deletions so they aren't undone by the next sync; uploads are retried
      // automatically because the local copy will still be newer than the cloud's.
      const meta = readSyncMeta(userId);
      for (const [uid, ws] of queue) {
        if (!ws && !meta.pendingDeletes.includes(uid)) meta.pendingDeletes.push(uid);
      }
      writeSyncMeta(userId, meta);
      setStatus(failureStatus());
      return false;
    }
  }, [userId]);

  // ---- Upload changed progress entries
  const flushProgress = useCallback(async () => {
    clearTimeout(progressTimerRef.current);
    progressTimerRef.current = null;
    if (!userId || !initialDoneRef.current) return true;
    const since = watermarkRef.current;
    const changed = Object.entries(fns.current.getProgressMap())
      .filter(([, e]) => (e.t || 0) > since)
      .map(([uid, e]) => ({ uid, ...e }));
    if (!changed.length) return true;
    try {
      const sb = await getSupabase();
      await pushProgress(sb, userId, changed);
      watermarkRef.current = Math.max(since, ...changed.map((e) => e.t));
      writeSyncMeta(userId, { ...readSyncMeta(userId), progressPushedAt: watermarkRef.current });
      setStatus('synced');
      setLastSyncedAt(Date.now());
      return true;
    } catch (e) {
      console.error('Could not upload progress:', e);
      setStatus(failureStatus());
      return false;
    }
  }, [userId]);

  // ---- Upload changed links
  const flushResources = useCallback(async () => {
    clearTimeout(resTimerRef.current);
    resTimerRef.current = null;
    const getMap = fns.current.getResourceMap;
    if (!userId || !initialDoneRef.current || !getMap || resourcesUnavailableRef.current) {
      return true;
    }
    const since = resWatermarkRef.current;
    const changed = Object.values(getMap()).filter((r) => (r.t || 0) > since);
    if (!changed.length) return true;
    try {
      const sb = await getSupabase();
      await pushResources(sb, userId, changed);
      resWatermarkRef.current = Math.max(since, ...changed.map((r) => r.t));
      writeSyncMeta(userId, {
        ...readSyncMeta(userId),
        resourcesPushedAt: resWatermarkRef.current
      });
      setStatus('synced');
      setLastSyncedAt(Date.now());
      return true;
    } catch (e) {
      if (isMissingTable(e)) {
        resourcesUnavailableRef.current = true;
        return true;
      }
      console.error('Could not upload saved links:', e);
      setStatus(failureStatus());
      return false;
    }
  }, [userId]);

  /** Upload everything pending now (e.g. before signing out). Resolves to true on success. */
  const flushAll = useCallback(async () => {
    const results = await Promise.all([flushProgress(), flushWorkspaces(), flushResources()]);
    return results.every(Boolean);
  }, [flushProgress, flushWorkspaces, flushResources]);

  // Start syncing when a user signs in (once `ready`); stop listening when they leave.
  useEffect(() => {
    if (!userId || !ready) return undefined;
    initialDoneRef.current = false;
    const startMeta = readSyncMeta(userId);
    watermarkRef.current = startMeta.progressPushedAt;
    resWatermarkRef.current = startMeta.resourcesPushedAt;
    resourcesUnavailableRef.current = false;
    const queue = wsQueueRef.current;
    setWorkspaceSink((uid, ws) => {
      queue.set(uid, ws);
      clearTimeout(wsTimerRef.current);
      wsTimerRef.current = setTimeout(flushWorkspaces, WORKSPACE_PUSH_DELAY);
    });
    const kickoff = setTimeout(fullSync, 0);
    return () => {
      clearTimeout(kickoff);
      setWorkspaceSink(null);
      clearTimeout(wsTimerRef.current);
      clearTimeout(progressTimerRef.current);
      clearTimeout(resTimerRef.current);
    };
  }, [userId, ready, fullSync, flushWorkspaces]);

  // Upload progress shortly after each change.
  useEffect(() => {
    if (!userId || !initialDoneRef.current) return;
    clearTimeout(progressTimerRef.current);
    progressTimerRef.current = setTimeout(flushProgress, PROGRESS_PUSH_DELAY);
  }, [problems, userId, flushProgress]);

  // Upload links shortly after each change.
  useEffect(() => {
    if (!userId || !initialDoneRef.current) return;
    clearTimeout(resTimerRef.current);
    resTimerRef.current = setTimeout(flushResources, RESOURCES_PUSH_DELAY);
  }, [resources, userId, flushResources]);

  // Re-sync when coming back online, returning to the tab, and every few minutes.
  useEffect(() => {
    if (!userId) return undefined;
    const onOnline = () => fullSync();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushAll();
      } else if (Date.now() - lastFullSyncRef.current > REFOCUS_SYNC_MIN_GAP) {
        fullSync();
      }
    };
    const timer = setInterval(() => {
      if (document.visibilityState !== 'hidden') fullSync();
    }, PERIODIC_SYNC);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [userId, fullSync, flushAll]);

  return { status, lastSyncedAt, syncNow: fullSync, flushAll };
}
