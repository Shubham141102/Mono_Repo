import { describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  applyProgress,
  clearProgress,
  extractProgress,
  loadProgress,
  normalizeProgress,
  saveProgress
} from './progress.js';

const base = [
  { uid: 'a', title: 'A', done: false, notes: '' },
  { uid: 'b', title: 'B', done: false, notes: '' },
  { uid: 'c', title: 'C', done: false, notes: '' }
];

describe('extractProgress', () => {
  it('keeps only entries that differ from defaults', () => {
    const problems = [{ ...base[0], done: true }, { ...base[1], notes: 'two pointers' }, base[2]];
    expect(extractProgress(problems)).toEqual({
      a: { done: true, notes: '', t: 0 },
      b: { done: false, notes: 'two pointers', t: 0 }
    });
  });

  it('keeps cleared entries that have a change time (tombstones), so resets can sync', () => {
    const problems = [{ ...base[0], t: 1700 }, base[1]];
    expect(extractProgress(problems)).toEqual({ a: { done: false, notes: '', t: 1700 } });
  });
});

describe('normalizeProgress', () => {
  it('accepts a legacy full-problem array of any length', () => {
    expect(normalizeProgress([{ uid: 'a', done: true, notes: '' }])).toEqual({
      a: { done: true, notes: '', t: 0 }
    });
  });

  it('accepts an export envelope', () => {
    const env = { app: 'x', version: 3, progress: { b: { done: true, notes: 'n' } } };
    expect(normalizeProgress(env)).toEqual({ b: { done: true, notes: 'n', t: 0 } });
  });

  it('coerces malformed fields instead of trusting them', () => {
    expect(normalizeProgress({ a: { done: 'yes', notes: 5 }, b: null })).toEqual({});
  });

  it('rejects non-object input', () => {
    expect(normalizeProgress('garbage')).toBeNull();
    expect(normalizeProgress(null)).toBeNull();
  });
});

describe('applyProgress', () => {
  it('overlays saved state and ignores unknown uids', () => {
    const merged = applyProgress(base, {
      a: { done: true, notes: 'x' },
      removed: { done: true, notes: '' }
    });
    expect(merged).toHaveLength(3);
    expect(merged[0]).toMatchObject({ uid: 'a', done: true, notes: 'x' });
    expect(merged[1]).toMatchObject({ uid: 'b', done: false, notes: '' });
  });
});

describe('localStorage persistence', () => {
  it('round-trips progress', () => {
    saveProgress([{ ...base[0], done: true }, base[1]]);
    expect(loadProgress()).toEqual({ a: { done: true, notes: '', t: 0 } });
  });

  it('migrates legacy v2 data even when its length differs, then removes the old key', () => {
    localStorage.setItem(
      'dsa_multi_sheet_tracker_v2',
      JSON.stringify([{ uid: 'a', done: true, notes: 'kept' }])
    );
    expect(loadProgress()).toEqual({ a: { done: true, notes: 'kept', t: 0 } });
    expect(localStorage.getItem('dsa_multi_sheet_tracker_v2')).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it('returns empty progress for corrupt storage', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    expect(loadProgress()).toEqual({});
  });

  it('clears all keys', () => {
    saveProgress([{ ...base[0], done: true }]);
    clearProgress();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('per-account storage', () => {
  it('keeps each account and the guest separate', async () => {
    const { storageKeyFor } = await import('./progress.js');
    saveProgress([{ ...base[0], done: true, t: 5 }], storageKeyFor('user-1'));
    saveProgress([{ ...base[1], notes: 'guest note' }], storageKeyFor(null));
    expect(loadProgress(storageKeyFor('user-1'))).toEqual({ a: { done: true, notes: '', t: 5 } });
    expect(loadProgress(storageKeyFor(null))).toEqual({
      b: { done: false, notes: 'guest note', t: 0 }
    });
    expect(loadProgress(storageKeyFor('user-2'))).toEqual({});
  });
});
