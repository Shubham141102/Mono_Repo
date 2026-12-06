// Workspace persistence in IndexedDB (via idb-keyval). Workspaces hold code and drawings,
// which would quickly outgrow localStorage's ~5 MB.
//
// Each account gets its own database (guests use the original one), so people sharing a
// browser never see each other's work. A "sink" lets cloud sync observe every local write.
import { clear, createStore, del, entries, get, keys, set, setMany } from 'idb-keyval';
import { normalizeWorkspace, workspaceHasContent } from './workspace.js';

const GUEST_DB = 'dsa-sheets-tracker';
const STORE_NAME = 'workspaces';

const dbNameFor = (namespace) => (namespace ? `${GUEST_DB}-${namespace}` : GUEST_DB);

let namespace = null;
const stores = new Map();
/** Called after each local save/delete with (uid, workspace | null). Set by cloud sync. */
let sink = null;

function storeFor(ns = namespace) {
  if (typeof indexedDB === 'undefined') throw new Error('IndexedDB is not available');
  const name = dbNameFor(ns);
  if (!stores.has(name)) stores.set(name, createStore(name, STORE_NAME));
  return stores.get(name);
}

/** Switch to an account's workspaces (null = guest). */
export function setWorkspaceNamespace(ns) {
  namespace = ns || null;
}

export function getWorkspaceNamespace() {
  return namespace;
}

/** Register (or clear with null) the function told about every local save/delete. */
export function setWorkspaceSink(fn) {
  sink = fn;
}

function notify(uid, ws) {
  try {
    sink?.(uid, ws);
  } catch (e) {
    console.error('Workspace sync hook failed:', e);
  }
}

/** True when IndexedDB can be used (false in some private-browsing modes). */
export function isWorkspaceStorageAvailable() {
  try {
    storeFor();
    return true;
  } catch {
    return false;
  }
}

export async function loadWorkspace(uid) {
  return normalizeWorkspace(await get(uid, storeFor()));
}

/** Saves a workspace; an empty one is deleted so storage holds only real work. */
export async function saveWorkspace(uid, ws, { silent = false } = {}) {
  const hasContent = workspaceHasContent(ws);
  if (hasContent) await set(uid, ws, storeFor());
  else await del(uid, storeFor());
  if (!silent) notify(uid, hasContent ? ws : null);
}

/** Deletes a workspace locally. */
export async function deleteWorkspace(uid, { silent = false } = {}) {
  await del(uid, storeFor());
  if (!silent) notify(uid, null);
}

/** All saved workspaces as { [uid]: workspace } (current account, or `ns` if given). */
export async function loadAllWorkspaces(ns = namespace) {
  const all = await entries(storeFor(ns));
  return Object.fromEntries(all.map(([uid, ws]) => [String(uid), normalizeWorkspace(ws)]));
}

/** Uids of every problem that has a saved (non-empty) workspace. */
export async function listWorkspaceUids() {
  return (await keys(storeFor())).map(String);
}

/**
 * Merges workspaces in, replacing any with the same uid. Returns how many were written.
 * `silent` skips the sync hook (used when the data came from the cloud).
 */
export async function importWorkspaces(map, { silent = false, ns = namespace } = {}) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return 0;
  const rows = Object.entries(map)
    .map(([uid, raw]) => [uid, normalizeWorkspace(raw)])
    .filter(([, ws]) => workspaceHasContent(ws));
  if (rows.length) await setMany(rows, storeFor(ns));
  if (!silent) rows.forEach(([uid, ws]) => notify(uid, ws));
  return rows.length;
}

/** Deletes every workspace of the current account (each deletion is reported to sync). */
export async function clearAllWorkspaces() {
  const uids = (await keys(storeFor())).map(String);
  await clear(storeFor());
  uids.forEach((uid) => notify(uid, null));
}

/** Test helper: forget cached store handles and hooks. */
export function resetWorkspaceStoreForTests() {
  stores.clear();
  namespace = null;
  sink = null;
}
