import { describe, expect, it } from 'vitest';
import { EXPORT_VERSION, buildCsv, buildJsonExport } from './exporters.js';
import { normalizeProgress } from './progress.js';

const problems = [
  {
    uid: 'x-1',
    sheet: 'S',
    day: 1,
    topic: 'T',
    id: 1,
    title: 'Say "hi", world',
    difficulty: 'Easy',
    url: 'u',
    done: true,
    notes: '=HYPERLINK("evil")'
  },
  {
    uid: 'x-2',
    sheet: 'S',
    day: 1,
    topic: 'T',
    id: 2,
    title: 'B',
    difficulty: 'Hard',
    url: 'u',
    done: false,
    notes: ''
  }
];

describe('buildJsonExport', () => {
  it('produces a versioned envelope that import can read back', () => {
    const out = buildJsonExport(problems, { now: new Date('2026-01-01T00:00:00Z') });
    expect(out).toMatchObject({ version: EXPORT_VERSION, exportedAt: '2026-01-01T00:00:00.000Z' });
    expect(out.workspaces).toEqual({});
    expect(normalizeProgress(JSON.parse(JSON.stringify(out)))).toEqual({
      'x-1': { done: true, notes: '=HYPERLINK("evil")', t: 0 }
    });
  });
});

describe('buildCsv', () => {
  it('quotes fields, escapes quotes and neutralises formulas', () => {
    const [header, row1] = buildCsv(problems).split('\r\n');
    expect(header.startsWith('Sheet,Done')).toBe(true);
    expect(row1).toContain('"Say ""hi"", world"');
    expect(row1).toContain(`"'=HYPERLINK(""evil"")"`);
  });
});

describe('buildJsonExport with workspaces', () => {
  it('includes solution workspaces in the backup', () => {
    const ws = { 'x-1': { v: 1, approaches: {}, updatedAt: null } };
    expect(buildJsonExport(problems, { workspaces: ws }).workspaces).toBe(ws);
  });
});
