import { describe, expect, it } from 'vitest';
import { emptyWorkspace, updateApproach } from './workspace.js';
import {
  clearAllWorkspaces,
  importWorkspaces,
  isWorkspaceStorageAvailable,
  loadAllWorkspaces,
  loadWorkspace,
  saveWorkspace
} from './workspaceStore.js';

const written = (idea) => updateApproach(emptyWorkspace(), 'optimal', 'idea', idea);

describe('workspace store (IndexedDB)', () => {
  it('is available in the test environment', () => {
    expect(isWorkspaceStorageAvailable()).toBe(true);
  });

  it('returns an empty workspace for unknown problems', async () => {
    expect(await loadWorkspace('nope')).toEqual(emptyWorkspace());
  });

  it('round-trips a workspace', async () => {
    await saveWorkspace('a2z-1', written('merge halves'));
    expect((await loadWorkspace('a2z-1')).approaches.optimal.idea).toBe('merge halves');
  });

  it('deletes a workspace that becomes empty instead of storing blanks', async () => {
    await saveWorkspace('a2z-1', written('x'));
    await saveWorkspace('a2z-1', emptyWorkspace());
    expect(await loadAllWorkspaces()).toEqual({});
  });

  it('imports only non-empty, normalised workspaces and can clear everything', async () => {
    const count = await importWorkspaces({
      'a2z-1': written('kept'),
      'a2z-2': emptyWorkspace(),
      'a2z-3': { approaches: { brute: { code: 'for…', lang: 'rust' } } }
    });
    expect(count).toBe(2);
    const all = await loadAllWorkspaces();
    expect(Object.keys(all).sort()).toEqual(['a2z-1', 'a2z-3']);
    expect(all['a2z-3'].approaches.brute.lang).toBe('cpp');

    await clearAllWorkspaces();
    expect(await loadAllWorkspaces()).toEqual({});
  });

  it('ignores invalid import payloads', async () => {
    expect(await importWorkspaces(null)).toBe(0);
    expect(await importWorkspaces([1, 2])).toBe(0);
  });
});
