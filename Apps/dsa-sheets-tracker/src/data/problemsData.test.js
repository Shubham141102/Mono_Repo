import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, SHEET } from '../constants/sheets.js';
import { INITIAL_PROBLEMS } from './problemsData.js';

// Guards the hand-maintained problem bank against common data-entry mistakes.
describe('problem bank integrity', () => {
  it('has unique uids (progress is keyed by uid)', () => {
    const uids = INITIAL_PROBLEMS.map((p) => p.uid);
    expect(new Set(uids).size).toBe(uids.length);
  });

  it('only uses known sheets and difficulties', () => {
    const sheets = new Set(Object.values(SHEET));
    for (const p of INITIAL_PROBLEMS) {
      expect(sheets.has(p.sheet), `${p.uid} sheet`).toBe(true);
      expect(DIFFICULTIES.includes(p.difficulty), `${p.uid} difficulty`).toBe(true);
    }
  });

  it('has the required fields with sane values', () => {
    for (const p of INITIAL_PROBLEMS) {
      expect(p.title?.trim(), `${p.uid} title`).toBeTruthy();
      expect(p.topic?.trim(), `${p.uid} topic`).toBeTruthy();
      expect(Number.isInteger(p.id) && p.id > 0, `${p.uid} id`).toBe(true);
      expect(Number.isInteger(p.day) && p.day > 0, `${p.uid} day`).toBe(true);
      expect(() => new URL(p.url), `${p.uid} url`).not.toThrow();
      expect(p.url.startsWith('https://'), `${p.uid} https`).toBe(true);
    }
  });

  it('includes every sheet, with the A2Z sheet complete and uniquely keyed', () => {
    const bySheet = {};
    for (const p of INITIAL_PROBLEMS) (bySheet[p.sheet] ??= []).push(p);
    expect(Object.keys(bySheet).sort()).toEqual(Object.values(SHEET).sort());
    const a2z = bySheet[SHEET.A2Z];
    expect(a2z).toHaveLength(455);
    expect(new Set(a2z.map((p) => p.day)).size).toBe(18);
    expect(a2z.every((p) => p.uid.startsWith('a2z-') && p.subTopic)).toBe(true);
    expect(a2z.map((p) => p.id)).toEqual(a2z.map((_, i) => i + 1));
  });

  it('ships with no pre-filled progress', () => {
    expect(INITIAL_PROBLEMS.every((p) => p.done === false && p.notes === '')).toBe(true);
  });

  it('includes the five hynts.in sheets with stable, prefixed uids and sections', () => {
    const expected = {
      [SHEET.NEETCODE]: ['neetcode-', 150, 18],
      [SHEET.SHRADHA]: ['shradha-', 403, 17],
      [SHEET.NEGI]: ['negi-', 726, 17],
      [SHEET.ARSH]: ['arsh-', 287, 16],
      [SHEET.FRAZ]: ['fraz-', 279, 16]
    };
    for (const [sheet, [prefix, count, sections]] of Object.entries(expected)) {
      const list = INITIAL_PROBLEMS.filter((p) => p.sheet === sheet);
      expect(list, sheet).toHaveLength(count);
      expect(
        list.every((p) => p.uid.startsWith(prefix)),
        sheet
      ).toBe(true);
      expect(new Set(list.map((p) => p.day)).size, sheet).toBe(sections);
      expect(
        list.map((p) => p.id),
        sheet
      ).toEqual(list.map((_, i) => i + 1));
      // Each section is one topic, and topic names are unique within a sheet.
      const topicByDay = new Map(list.map((p) => [p.day, p.topic]));
      expect(new Set(topicByDay.values()).size, sheet).toBe(sections);
    }
  });
});
