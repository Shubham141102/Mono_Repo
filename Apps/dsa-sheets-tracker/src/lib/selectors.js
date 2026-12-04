// Pure, framework-free derivations over the problem list. Kept separate from
// components so they can be unit-tested and memoised independently.
import {
  ALL_SHEETS,
  DIFFICULTIES,
  DIFFICULTY_RANK,
  LC150_TOTAL_DAYS,
  SHEET,
  sectionLabelFor
} from '../constants/sheets.js';

export const DEFAULT_FILTERS = Object.freeze({
  query: '',
  topic: 'All',
  difficulty: 'All',
  status: 'All',
  /** Only problems with saved work (notes, sketch or solutions). */
  withWork: false
});

const sectionKey = (p) => `${p.sheet}::${p.day}`;
const pct = (solved, total) => (total > 0 ? (solved / total) * 100 : 0);

export function scopeToSheet(problems, sheet) {
  return sheet === ALL_SHEETS ? problems : problems.filter((p) => p.sheet === sheet);
}

/** Unique topics in order of first appearance. */
export function getTopics(problems) {
  return [...new Set(problems.map((p) => p.topic))];
}

/** { [sheet | 'All']: { solved, total } } */
export function computeSheetCounts(problems) {
  const counts = { [ALL_SHEETS]: { solved: 0, total: 0 } };
  for (const p of problems) {
    counts[p.sheet] ??= { solved: 0, total: 0 };
    counts[p.sheet].total += 1;
    counts[ALL_SHEETS].total += 1;
    if (p.done) {
      counts[p.sheet].solved += 1;
      counts[ALL_SHEETS].solved += 1;
    }
  }
  return counts;
}

/** Totals per (sheet, day) section: Map<key, { solved, total }>. */
export function computeSectionTotals(problems) {
  const totals = new Map();
  for (const p of problems) {
    const k = sectionKey(p);
    const t = totals.get(k) ?? { solved: 0, total: 0 };
    t.total += 1;
    if (p.done) t.solved += 1;
    totals.set(k, t);
  }
  return totals;
}

export function computeStats(problems) {
  const diffStats = Object.fromEntries(DIFFICULTIES.map((d) => [d, { solved: 0, total: 0 }]));
  const topicMap = new Map();
  let solved = 0;
  let nextProblem = null;

  for (const p of problems) {
    if (p.done) solved += 1;
    else nextProblem ??= p;

    const d = diffStats[p.difficulty];
    if (d) {
      d.total += 1;
      if (p.done) d.solved += 1;
    }

    const t = topicMap.get(p.topic) ?? { topic: p.topic, solved: 0, total: 0 };
    t.total += 1;
    if (p.done) t.solved += 1;
    topicMap.set(p.topic, t);
  }

  const sections = [...computeSectionTotals(problems).values()];

  return {
    total: problems.length,
    solved,
    percentage: pct(solved, problems.length),
    totalSections: sections.length,
    completedSections: sections.filter((s) => s.solved === s.total).length,
    diffStats,
    topicStats: [...topicMap.values()].map((t) => ({
      ...t,
      pct: Math.round(pct(t.solved, t.total))
    })),
    nextProblem
  };
}

export function hasActiveFilters(filters) {
  return (
    filters.query.trim() !== '' ||
    filters.topic !== DEFAULT_FILTERS.topic ||
    filters.difficulty !== DEFAULT_FILTERS.difficulty ||
    filters.status !== DEFAULT_FILTERS.status ||
    Boolean(filters.withWork)
  );
}

/** A problem has saved work if it has a note or a saved workspace (same rule as its list button). */
export function problemHasWork(problem, writtenUids) {
  return Boolean(problem.notes?.trim()) || Boolean(writtenUids?.has(problem.uid));
}

export function filterProblems(problems, filters, writtenUids = new Set()) {
  const q = filters.query.trim().toLowerCase();
  return problems.filter((p) => {
    const matchesSearch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.topic.toLowerCase().includes(q) ||
      (p.subTopic && p.subTopic.toLowerCase().includes(q)) ||
      p.sheet.toLowerCase().includes(q) ||
      String(p.id) === q ||
      `day ${p.day}` === q ||
      (p.notes && p.notes.toLowerCase().includes(q));

    return (
      matchesSearch &&
      (filters.topic === 'All' || p.topic === filters.topic) &&
      (filters.difficulty === 'All' || p.difficulty === filters.difficulty) &&
      (!filters.withWork || problemHasWork(p, writtenUids)) &&
      (filters.status === 'All' ||
        (filters.status === 'Solved' && p.done) ||
        (filters.status === 'Unsolved' && !p.done))
    );
  });
}

function compareBy(key, a, b) {
  switch (key) {
    case 'id':
    case 'day':
      return a[key] - b[key];
    case 'difficulty':
      return (DIFFICULTY_RANK[a.difficulty] ?? 0) - (DIFFICULTY_RANK[b.difficulty] ?? 0);
    case 'done':
      return Number(a.done) - Number(b.done);
    default:
      return String(a[key]).localeCompare(String(b[key]));
  }
}

/**
 * Sorts by the chosen key; ties fall back to sheet then id so the order is stable
 * and ids from different sheets (which all start at 1) are never interleaved.
 */
export function sortProblems(problems, { key, direction }) {
  const dir = direction === 'desc' ? -1 : 1;
  return [...problems].sort((a, b) => {
    const primary =
      key === 'id' ? compareBy('sheet', a, b) || compareBy('id', a, b) : compareBy(key, a, b);
    return dir * primary || compareBy('sheet', a, b) || compareBy('id', a, b);
  });
}

/**
 * Groups filtered problems into sections for the grouped view. Section totals
 * always reflect the whole sheet, not just the filtered items.
 */
export function buildSections(
  filtered,
  sheetProblems,
  { activeSheet, showRestDays, filtersActive }
) {
  const totals = computeSectionTotals(sheetProblems);
  const grouped = new Map();
  for (const p of filtered) {
    const k = sectionKey(p);
    if (!grouped.has(k)) grouped.set(k, []);
    grouped.get(k).push(p);
  }

  const toSection = (key, items) => {
    const { sheet, day } = items[0];
    const t = totals.get(key);
    return {
      key,
      sheet,
      day,
      label: sectionLabelFor(sheet, day),
      isRestDay: false,
      items,
      totalCount: t.total,
      solvedCount: t.solved
    };
  };

  // LeetCode 150 is a day-by-day plan, so show days in order and optionally the rest days.
  if (activeSheet === SHEET.LC150) {
    const activeDays = new Set(sheetProblems.map((p) => p.day));
    const result = [];
    for (let d = 1; d <= LC150_TOTAL_DAYS; d++) {
      const key = `${SHEET.LC150}::${d}`;
      if (!activeDays.has(d)) {
        if (showRestDays && !filtersActive) {
          result.push({
            key: `rest::${d}`,
            sheet: SHEET.LC150,
            day: d,
            label: sectionLabelFor(SHEET.LC150, d),
            isRestDay: true,
            items: []
          });
        }
      } else if (grouped.has(key)) {
        result.push(toSection(key, grouped.get(key)));
      }
    }
    return result;
  }

  return [...grouped.entries()].map(([key, items]) => toSection(key, items));
}

export function pickRandomUnsolved(preferredPool, fallbackPool, random = Math.random) {
  const unsolved = preferredPool.filter((p) => !p.done);
  const pool = unsolved.length > 0 ? unsolved : fallbackPool.filter((p) => !p.done);
  return pool.length > 0 ? pool[Math.floor(random() * pool.length)] : null;
}
