// Pure sync decisions (no network, no storage), so they can be unit-tested.
// Conflicts are resolved per problem: the most recent change wins ("last write wins").

/**
 * Merge local and remote progress maps ({ [uid]: { done, notes, t } }).
 * Returns the merged map and the local entries the cloud is missing or has older.
 */
export function mergeProgress(local, remote) {
  const merged = { ...local };
  for (const [uid, r] of Object.entries(remote)) {
    const l = local[uid];
    if (!l || r.t > (l.t || 0)) merged[uid] = r;
  }
  const toPush = [];
  for (const [uid, l] of Object.entries(local)) {
    const r = remote[uid];
    if (!r || (l.t || 0) > r.t) toPush.push({ uid, done: l.done, notes: l.notes, t: l.t || 0 });
  }
  return { merged, toPush };
}

/**
 * Decide what to do with workspaces, given { [uid]: updatedAtMs } for each side.
 * - pull: the cloud copy is newer (or only exists in the cloud)
 * - push: the local copy is newer (or only exists locally and is new since the last sync)
 * - deleteLocal: only exists locally, unchanged since the last sync → deleted on another device
 */
export function planWorkspaceSync(localIndex, remoteIndex, lastSyncedAt = 0) {
  const pull = [];
  const push = [];
  const deleteLocal = [];
  for (const [uid, rt] of Object.entries(remoteIndex)) {
    if (!(uid in localIndex) || rt > localIndex[uid]) pull.push(uid);
  }
  for (const [uid, lt] of Object.entries(localIndex)) {
    if (uid in remoteIndex) {
      if (lt > remoteIndex[uid]) push.push(uid);
    } else if (lastSyncedAt > 0 && lt <= lastSyncedAt) {
      deleteLocal.push(uid);
    } else {
      push.push(uid);
    }
  }
  return { pull, push, deleteLocal };
}

/**
 * Guest → account: copy guest progress entries the account doesn't have yet, marked as
 * changed now so they upload. Existing account entries are never overwritten.
 */
export function adoptGuestProgress(account, guest, now = Date.now()) {
  const out = { ...account };
  let added = 0;
  for (const [uid, g] of Object.entries(guest)) {
    const a = account[uid];
    const accountHasWork = a && (a.done || a.notes);
    if (!accountHasWork && (g.done || g.notes)) {
      out[uid] = { done: g.done, notes: g.notes, t: now };
      added += 1;
    }
  }
  return { progress: out, added };
}

export const hasGuestWork = (progressMap) =>
  Object.values(progressMap).some((e) => e.done || e.notes);
