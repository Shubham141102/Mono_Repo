import { describe, expect, it } from 'vitest';
import { makePoint } from './sketch.js';
import {
  approachHasContent,
  setSketch,
  emptyWorkspace,
  initialApproach,
  normalizeWorkspace,
  updateApproach,
  workspaceHasContent,
  writtenApproaches
} from './workspace.js';

describe('normalizeWorkspace', () => {
  it('fills missing approaches and fields with defaults', () => {
    const ws = normalizeWorkspace({ approaches: { optimal: { idea: 'two pointers' } } });
    expect(ws.approaches.optimal).toEqual({
      idea: 'two pointers',
      code: '',
      lang: 'cpp',
      time: '',
      space: ''
    });
    expect(ws.approaches.brute.idea).toBe('');
  });

  it('drops wrong types and unknown languages', () => {
    const ws = normalizeWorkspace({
      approaches: { brute: { idea: 42, code: 'x', lang: 'cobol' }, extra: { idea: 'nope' } }
    });
    expect(ws.approaches.brute).toMatchObject({ idea: '', code: 'x', lang: 'cpp' });
    expect(ws.approaches.extra).toBeUndefined();
  });

  it('handles garbage input', () => {
    expect(normalizeWorkspace(null)).toEqual(emptyWorkspace());
    expect(normalizeWorkspace('x')).toEqual(emptyWorkspace());
  });
});

describe('content helpers', () => {
  it('ignores whitespace-only fields and the language', () => {
    expect(approachHasContent({ idea: '   ', code: '\n', lang: 'java', time: '', space: '' })).toBe(
      false
    );
    expect(approachHasContent({ idea: '', code: '', lang: 'cpp', time: 'O(n)', space: '' })).toBe(
      true
    );
  });

  it('lists written approaches in order and picks the most advanced tab', () => {
    let ws = emptyWorkspace();
    expect(workspaceHasContent(ws)).toBe(false);
    expect(initialApproach(ws)).toBe('optimal');
    ws = updateApproach(ws, 'brute', 'idea', 'try all pairs');
    ws = updateApproach(ws, 'better', 'code', 'sort + scan');
    expect(writtenApproaches(ws)).toEqual(['brute', 'better']);
    expect(initialApproach(ws)).toBe('better');
  });
});

describe('updateApproach', () => {
  it('updates immutably and stamps updatedAt', () => {
    const ws = emptyWorkspace();
    const next = updateApproach(ws, 'optimal', 'time', 'O(n)', new Date('2026-01-01T00:00:00Z'));
    expect(ws.approaches.optimal.time).toBe('');
    expect(next.approaches.optimal.time).toBe('O(n)');
    expect(next.approaches.brute).toBe(ws.approaches.brute);
    expect(next.updatedAt).toBe('2026-01-01T00:00:00.000Z');
  });
});

describe('sketch in the workspace', () => {
  it('counts a drawing as content and survives normalisation', () => {
    const sketch = {
      v: 2,
      strokes: [{ tool: 'pen', color: 'blue', size: 0, points: [makePoint(1, 2)] }],
      texts: [{ id: 't1', x: 10, y: 20, text: 'i → j', color: 'teal', size: 2 }],
      background: 'blank'
    };
    const ws = setSketch(emptyWorkspace(), sketch);
    expect(workspaceHasContent(ws)).toBe(true);
    expect(writtenApproaches(ws)).toEqual([]);
    expect(normalizeWorkspace(JSON.parse(JSON.stringify(ws))).sketch).toEqual(sketch);
  });

  it('defaults older workspaces without a sketch to an empty sheet', () => {
    expect(normalizeWorkspace({ approaches: {} }).sketch.strokes).toEqual([]);
  });
});
