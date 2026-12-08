import { useCallback, useEffect, useState } from 'react';
import { STORAGE_KEY, loadProgress } from '../lib/progress.js';
import { adoptGuestProgress, hasGuestWork } from '../lib/sync.js';
import { importWorkspaces, loadAllWorkspaces } from '../lib/workspaceStore.js';
import { RESOURCES_KEY, adoptResources, liveResources, loadResources } from '../lib/resources.js';
import { readSyncMeta, useCloudSync, writeSyncMeta } from './useCloudSync.js';

const countWork = (progressMap) =>
  Object.values(progressMap).filter((e) => e.done || e.notes).length;

/**
 * Everything about the signed-in account beyond the session itself:
 *  - the first time someone signs in on a browser that has guest work, offer to move it
 *    into their account (asked once per account);
 *  - cloud sync (started once that question is settled);
 *  - signing out safely (pending changes are uploaded first).
 */
export function useAccount({
  auth,
  problems,
  getProgressMap,
  replaceProgress,
  reloadWritten,
  showToast,
  resources = null,
  getResourceMap = null,
  replaceResources = null
}) {
  const userId = auth.user?.id ?? null;
  // Which account the guest-work question has been settled for, and the pending offer.
  const [guest, setGuest] = useState({ settledFor: null, offer: null });

  useEffect(() => {
    if (!userId || guest.settledFor === userId || guest.offer?.userId === userId) return;
    let cancelled = false;
    (async () => {
      const meta = readSyncMeta(userId);
      if (meta.guestDecision) {
        if (!cancelled) setGuest({ settledFor: userId, offer: null });
        return;
      }
      const guestProgress = loadProgress(STORAGE_KEY);
      const guestResources = getResourceMap ? loadResources(RESOURCES_KEY) : {};
      const resourceCount = liveResources(guestResources).length;
      let guestWorkspaces = {};
      try {
        guestWorkspaces = await loadAllWorkspaces(null);
      } catch {
        // No local database (private mode): only progress can be offered.
      }
      if (cancelled) return;
      const workspaceCount = Object.keys(guestWorkspaces).length;
      if (hasGuestWork(guestProgress) || workspaceCount || resourceCount) {
        setGuest({
          settledFor: null,
          offer: {
            userId,
            progress: guestProgress,
            workspaces: guestWorkspaces,
            resources: guestResources,
            progressCount: countWork(guestProgress),
            workspaceCount,
            resourceCount
          }
        });
      } else {
        writeSyncMeta(userId, { ...meta, guestDecision: 'none' });
        setGuest({ settledFor: userId, offer: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, guest.settledFor, guest.offer, getResourceMap]);

  const cloud = useCloudSync({
    userId,
    ready: Boolean(userId) && guest.settledFor === userId,
    problems,
    getProgressMap,
    replaceProgress,
    onWorkspacesChanged: reloadWritten,
    resources,
    getResourceMap,
    replaceResources
  });

  const settle = useCallback(
    (decision) => {
      writeSyncMeta(userId, { ...readSyncMeta(userId), guestDecision: decision });
      setGuest({ settledFor: userId, offer: null });
    },
    [userId]
  );

  /** Copy guest work into the account (never overwriting what the account already has). */
  const acceptGuestWork = useCallback(async () => {
    const offer = guest.offer;
    if (!offer || offer.userId !== userId) return;
    const { progress, added } = adoptGuestProgress(getProgressMap(), offer.progress);
    if (added) replaceProgress(progress);
    let links = 0;
    if (getResourceMap && offer.resources) {
      const adopted = adoptResources(getResourceMap(), offer.resources);
      links = adopted.added;
      if (links) replaceResources(adopted.resources);
    }
    let copied = 0;
    try {
      const existing = await loadAllWorkspaces();
      const now = new Date().toISOString();
      const toCopy = Object.fromEntries(
        Object.entries(offer.workspaces)
          .filter(([uid]) => !existing[uid])
          .map(([uid, ws]) => [uid, { ...ws, updatedAt: now }])
      );
      // Silent: the first sync (which starts right after this) uploads them.
      copied = await importWorkspaces(toCopy, { silent: true });
    } catch (e) {
      console.error('Could not copy guest workspaces:', e);
    }
    settle('moved');
    reloadWritten();
    showToast(
      `Moved ${added} problem${added === 1 ? '' : 's'}` +
        (copied ? `, ${copied} workspace${copied === 1 ? '' : 's'}` : '') +
        (links ? `, ${links} saved link${links === 1 ? '' : 's'}` : '') +
        ' into your account'
    );
  }, [
    guest.offer,
    userId,
    getProgressMap,
    replaceProgress,
    getResourceMap,
    replaceResources,
    reloadWritten,
    showToast,
    settle
  ]);

  const keepGuestWorkSeparate = () => settle('kept');

  /** Upload anything pending, then sign out. Work stays in the account (and this browser). */
  const signOut = useCallback(async () => {
    const uploaded = userId ? await cloud.flushAll() : true;
    await auth.signOut();
    showToast(
      uploaded
        ? 'Signed out. Your work is saved in your account.'
        : 'Signed out. Some recent changes could not upload yet; they are kept on this device and will sync next time you sign in.'
    );
  }, [userId, cloud, auth, showToast]);

  return {
    userId,
    cloud,
    guestOffer: guest.offer?.userId === userId ? guest.offer : null,
    acceptGuestWork,
    keepGuestWorkSeparate,
    signOut
  };
}
