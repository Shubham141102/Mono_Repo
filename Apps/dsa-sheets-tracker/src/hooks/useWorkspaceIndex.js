import { useCallback, useEffect, useState } from 'react';
import { listWorkspaceUids } from '../lib/workspaceStore.js';

/**
 * Set of problem uids (for the current account) that have a saved workspace, so list rows can show a filled
 * workspace button without loading every workspace.
 */
export function useWorkspaceIndex(accountId = null) {
  const [writtenUids, setWrittenUids] = useState(() => new Set());

  const reloadWritten = useCallback(async () => {
    try {
      setWrittenUids(new Set(await listWorkspaceUids()));
    } catch {
      // Storage unavailable: rows simply show the empty workspace button.
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    listWorkspaceUids()
      .then((uids) => {
        if (!cancelled) setWrittenUids(new Set(uids));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // Reload when the signed-in account changes (each account has its own workspaces).
  }, [accountId]);

  /** Called by an open workspace whenever it gains or loses content. */
  const setWritten = useCallback((uid, hasContent) => {
    setWrittenUids((prev) => {
      if (prev.has(uid) === hasContent) return prev;
      const next = new Set(prev);
      if (hasContent) next.add(uid);
      else next.delete(uid);
      return next;
    });
  }, []);

  return { writtenUids, setWritten, reloadWritten };
}
