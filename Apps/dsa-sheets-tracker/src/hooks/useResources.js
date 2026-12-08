import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LIMITS,
  RESOURCES_KEY,
  createResource,
  findByUrl,
  liveResources,
  loadResources,
  prepareResource,
  saveResources,
  tombstone
} from '../lib/resources.js';

/**
 * The saved links for one storage key (guest or a user). Saved to localStorage on every
 * change; each change records its time (`t`) so cloud sync can tell which edit is newest.
 *
 * add/update return { ok: true, resource } or { error } with a message to show.
 */
export function useResources(storageKey = RESOURCES_KEY) {
  const [loadedKey, setLoadedKey] = useState(storageKey);
  const [map, setMap] = useState(() => loadResources(storageKey));

  // Switching account: load that account's links.
  if (loadedKey !== storageKey) {
    setLoadedKey(storageKey);
    setMap(loadResources(storageKey));
  }

  const mapRef = useRef(map);
  useEffect(() => {
    mapRef.current = map;
    saveResources(map, loadedKey);
  }, [map, loadedKey]);

  const add = useCallback((fields) => {
    const prepared = prepareResource(fields);
    if (prepared.error) return { error: prepared.error };
    const current = mapRef.current;
    const existing = findByUrl(current, prepared.value.url);
    if (existing) return { error: `Already saved as “${existing.title}”.` };
    if (liveResources(current).length >= LIMITS.count) {
      return { error: `You can save up to ${LIMITS.count} links. Delete some to add more.` };
    }
    const resource = createResource(prepared.value);
    const next = { ...current, [resource.id]: resource };
    mapRef.current = next;
    setMap(next);
    return { ok: true, resource };
  }, []);

  const update = useCallback((id, fields) => {
    const current = mapRef.current;
    const old = current[id];
    if (!old || old.deleted) return { error: 'This link no longer exists.' };
    const prepared = prepareResource(fields);
    if (prepared.error) return { error: prepared.error };
    const existing = findByUrl(current, prepared.value.url, id);
    if (existing) return { error: `Already saved as “${existing.title}”.` };
    const resource = { ...old, ...prepared.value, t: Math.max(Date.now(), old.t + 1) };
    const next = { ...current, [id]: resource };
    mapRef.current = next;
    setMap(next);
    return { ok: true, resource };
  }, []);

  const remove = useCallback((id) => {
    const current = mapRef.current;
    const old = current[id];
    if (!old || old.deleted) return;
    const next = { ...current, [id]: tombstone(id, Math.max(Date.now(), old.t + 1)) };
    mapRef.current = next;
    setMap(next);
  }, []);

  /** Replace everything (cloud sync, guest adoption, backup import). */
  const replaceResources = useCallback((next) => {
    mapRef.current = next;
    setMap(next);
  }, []);

  const getResourceMap = useCallback(() => mapRef.current, []);

  return { resourceMap: map, add, update, remove, replaceResources, getResourceMap };
}
