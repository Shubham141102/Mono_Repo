import { describe, expect, it } from 'vitest';
import { LC150_TOTAL_DAYS, SHEET } from '../constants/sheets.js';
import {
  DEFAULT_FILTERS,
  buildSections,
  computeSheetCounts,
  computeStats,
  filterProblems,
  hasActiveFilters,
  pickRandomUnsolved,
  problemHasWork,
  sortProblems
} from './selectors.js';

const p = (overrides) => ({
  uid: `${overrides.sheet ?? SHEET.STRIVER}-${overrides.id}`,
  sheet: SHEET.STRIVER,
  day: 1,
  topic: 'Arrays',
  title: `Problem ${overrides.id}`,
  difficulty: 'Easy',
  url: 'https://example.com',
  done: false,
  notes: '',
  ...overrides
});

const problems = [
  p({ id: 1, day: 1, done: true }),
  p({ id: 2, day: 1, difficulty: 'Hard', notes: 'monotonic stack' }),
  p({ id: 3, day: 2, topic: 'Graphs', difficulty: 'Medium', done: true }),
  p({ id: 1, sheet: SHEET.BABBAR, day: 1, topic: 'Strings', difficulty: 'Medium' })
];

describe('computeStats', () => {
  it('computes totals, sections, difficulty and topic breakdowns', () => {
    const s = computeStats(problems);
    expect(s).toMatchObject({ total: 4, solved: 2, percentage: 50 });
    expect(s.totalSections).toBe(3);
    expect(s.completedSections).toBe(1);
    expect(s.diffStats.Hard).toEqual({ solved: 0, total: 1 });
    expect(s.topicStats.map((t) => t.topic)).toEqual(['Arrays', 'Graphs', 'Strings']);
    expect(s.nextProblem.uid).toBe(problems[1].uid);
  });

  it('handles an empty list', () => {
    expect(computeStats([])).toMatchObject({ total: 0, percentage: 0, nextProblem: null });
  });
});

describe('computeSheetCounts', () => {
  it('counts per sheet and overall', () => {
    const c = computeSheetCounts(problems);
    expect(c.All).toEqual({ solved: 2, total: 4 });
    expect(c[SHEET.BABBAR]).toEqual({ solved: 0, total: 1 });
  });
});

describe('filterProblems', () => {
  const run = (f) => filterProblems(problems, { ...DEFAULT_FILTERS, ...f });

  it('searches title, topic and notes', () => {
    expect(run({ query: 'graphs' })).toHaveLength(1);
    expect(run({ query: 'MONOTONIC' })).toHaveLength(1);
  });

  it('searches sub-steps when present', () => {
    const withSub = [...problems, p({ id: 9, subTopic: 'Lec 2: Hashing basics' })];
    expect(filterProblems(withSub, { ...DEFAULT_FILTERS, query: 'hashing basics' })).toHaveLength(
      1
    );
  });

  it('matches exact id and "day N"', () => {
    expect(run({ query: '2' })).toHaveLength(1);
    expect(run({ query: 'day 2' })).toHaveLength(1);
  });

  it('combines topic, difficulty and status filters', () => {
    expect(run({ status: 'Solved' })).toHaveLength(2);
    expect(run({ difficulty: 'Medium', status: 'Unsolved' })).toHaveLength(1);
    expect(run({ topic: 'Arrays', status: 'Unsolved' })).toHaveLength(1);
  });

  it('filters to problems with saved work (notes or a workspace)', () => {
    const written = new Set([problems[2].uid]);
    const out = filterProblems(problems, { ...DEFAULT_FILTERS, withWork: true }, written);
    // problems[1] has a note, problems[2] has a saved workspace.
    expect(out.map((p) => p.uid)).toEqual([problems[1].uid, problems[2].uid]);
    expect(problemHasWork(problems[0], written)).toBe(false);
    expect(problemHasWork({ ...problems[0], notes: '   ' }, written)).toBe(false);
  });

  it('reports when filters are active', () => {
    expect(hasActiveFilters(DEFAULT_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, query: '  ' })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, status: 'Solved' })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, withWork: true })).toBe(true);
  });
});

describe('sortProblems', () => {
  it('sorts by # without interleaving sheets', () => {
    const sorted = sortProblems(problems, { key: 'id', direction: 'asc' });
    expect(sorted.map((x) => x.sheet)).toEqual([
      SHEET.BABBAR,
      SHEET.STRIVER,
      SHEET.STRIVER,
      SHEET.STRIVER
    ]);
  });

  it('sorts by difficulty descending with stable tie-breaks', () => {
    const sorted = sortProblems(problems, { key: 'difficulty', direction: 'desc' });
    expect(sorted.map((x) => x.difficulty)).toEqual(['Hard', 'Medium', 'Medium', 'Easy']);
    expect(sorted[1].sheet).toBe(SHEET.BABBAR);
  });

  it('does not mutate its input', () => {
    const copy = [...problems];
    sortProblems(problems, { key: 'title', direction: 'desc' });
    expect(problems).toEqual(copy);
  });
});

describe('buildSections', () => {
  it('groups by sheet+day with totals from the whole sheet, not the filtered subset', () => {
    const filtered = problems.filter((x) => !x.done);
    const sections = buildSections(filtered, problems, {
      activeSheet: 'All',
      showRestDays: false,
      filtersActive: true
    });
    const day1 = sections.find((s) => s.key === `${SHEET.STRIVER}::1`);
    expect(day1.items).toHaveLength(1);
    expect(day1).toMatchObject({ totalCount: 2, solvedCount: 1, label: 'Day 1' });
    expect(sections.find((s) => s.sheet === SHEET.BABBAR).label).toBe('Topic 1');
  });

  it('inserts LeetCode 150 rest days only when requested and unfiltered', () => {
    const lc = [p({ id: 1, sheet: SHEET.LC150, day: 1 }), p({ id: 2, sheet: SHEET.LC150, day: 3 })];
    const opts = { activeSheet: SHEET.LC150, showRestDays: true, filtersActive: false };
    const withRest = buildSections(lc, lc, opts);
    expect(withRest).toHaveLength(LC150_TOTAL_DAYS);
    expect(withRest[1]).toMatchObject({ day: 2, isRestDay: true });
    expect(buildSections(lc, lc, { ...opts, filtersActive: true })).toHaveLength(2);
  });
});

describe('pickRandomUnsolved', () => {
  it('prefers the filtered pool, falls back to the sheet, returns null when all solved', () => {
    const solved = problems.filter((x) => x.done);
    expect(pickRandomUnsolved(solved, problems, () => 0).done).toBe(false);
    expect(pickRandomUnsolved(solved, solved)).toBeNull();
  });
});
