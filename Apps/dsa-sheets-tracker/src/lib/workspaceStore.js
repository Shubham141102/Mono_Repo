// Workspace persistence in IndexedDB (via idb-keyval). Workspaces hold code and, later,
// drawings, which would quickly outgrow localStorage's ~5 MB.
import { clear, createStore, del, entries, get, keys, set, setMany } from 'idb-keyval';
import { normalizeWorkspace, workspaceHasContent } from './workspace.js';

let store = null;

function getStore() {
  if (store) return store;
  if (typeof indexedDB === 'undefined') throw new Error('IndexedDB is not available');
  store = createStore('dsa-sheets-tracker', 'workspaces');
  return store;
}

/** True when IndexedDB can be used (false in some private-browsing modes). */
export function isWorkspaceStorageAvailable() {
  try {
    getStore();
    return true;
  } catch {
    return false;
  }
}

export async function loadWorkspace(uid) {
  return normalizeWorkspace(await get(uid, getStore()));
}

/** Saves a workspace; an empty one is deleted so storage holds only real work. */
export async function saveWorkspace(uid, ws) {
  if (workspaceHasContent(ws)) await set(uid, ws, getStore());
  else await del(uid, getStore());
}

/** All saved workspaces as { [uid]: workspace }. */
export async function loadAllWorkspaces() {
  const all = await entries(getStore());
  return Object.fromEntries(all.map(([uid, ws]) => [String(uid), normalizeWorkspace(ws)]));
}

/** Uids of every problem that has a saved (non-empty) workspace. */
export async function listWorkspaceUids() {
  return (await keys(getStore())).map(String);
}

/** Merges imported workspaces in, replacing any with the same uid. Returns how many were written. */
export async function importWorkspaces(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return 0;
  const rows = Object.entries(map)
    .map(([uid, raw]) => [uid, normalizeWorkspace(raw)])
    .filter(([, ws]) => workspaceHasContent(ws));
  if (rows.length) await setMany(rows, getStore());
  return rows.length;
}

export async function clearAllWorkspaces() {
  await clear(getStore());
}

/** Test helper: forget the cached store handle (after replacing indexedDB). */
export function resetWorkspaceStoreForTests() {
  store = null;
}
