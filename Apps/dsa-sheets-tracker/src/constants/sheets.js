import { INITIAL_PROBLEMS } from '../data/problemsData.js';

export const ALL_SHEETS = 'All';

export const SHEET = Object.freeze({
  LC150: 'LeetCode 150',
  STRIVER: 'Striver SDE Sheet',
  BABBAR: 'Love Babbar 450',
  A2Z: 'Striver A2Z Sheet'
});

export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
export const DIFFICULTY_RANK = { Easy: 1, Medium: 2, Hard: 3 };
export const STATUS_FILTERS = ['All', 'Unsolved', 'Solved'];

/** Length of the LeetCode 150 plan, including rest/buffer days that have no problems. */
export const LC150_TOTAL_DAYS = 89;

/**
 * Per-sheet display config. Everything sheet-specific lives here.
 * - slug: URL hash route (#/<slug>)
 * - sectionLabel/sectionPlural: what a problem's `day` field groups by
 * - dotClass / badgeClass: identity colour, readable in both themes
 */
export const SHEET_CONFIG = {
  [SHEET.A2Z]: {
    label: 'Striver A2Z Sheet',
    shortLabel: 'Striver A2Z',
    slug: 'a2z',
    mono: 'A2Z',
    monoClass: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
    tag: 'Beginner to advanced',
    description: 'Learn DSA from first principles to advanced patterns, one step at a time.',
    sectionLabel: 'Step',
    sectionPlural: 'steps',
    dotClass: 'bg-violet-500',
    badgeClass:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30'
  },
  [SHEET.LC150]: {
    label: 'LeetCode 150 Roadmap',
    shortLabel: 'LeetCode 150',
    slug: 'leetcode-150',
    mono: 'L150',
    monoClass: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
    tag: `${LC150_TOTAL_DAYS}-day plan`,
    description:
      'A pattern-based interview playbook, a few problems a day with rest days built in.',
    sectionLabel: 'Day',
    sectionPlural: 'days',
    dotClass: 'bg-indigo-500',
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30'
  },
  [SHEET.STRIVER]: {
    label: 'Striver SDE Sheet',
    shortLabel: 'Striver SDE',
    slug: 'striver-sde',
    mono: 'SDE',
    monoClass: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
    tag: 'Interview prep',
    description: 'The most-asked coding interview problems, organised day by day.',
    sectionLabel: 'Day',
    sectionPlural: 'days',
    dotClass: 'bg-rose-500',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
  },
  [SHEET.BABBAR]: {
    label: 'Love Babbar 450',
    shortLabel: 'Love Babbar 450',
    slug: 'love-babbar-450',
    mono: '450',
    monoClass: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300',
    tag: 'Topic-wise',
    description: 'The DSA Cracker sheet: a broad problem bank grouped by topic.',
    sectionLabel: 'Topic',
    sectionPlural: 'topics',
    dotClass: 'bg-cyan-500',
    badgeClass:
      'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30'
  }
};

/** Sidebar / route order. */
export const SHEET_ORDER = [SHEET.A2Z, SHEET.LC150, SHEET.STRIVER, SHEET.BABBAR];

export const ALL_SHEETS_CONFIG = {
  label: 'All sheets',
  slug: '',
  mono: 'ALL',
  monoClass: 'bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-200',
  tag: 'Combined',
  description: 'Every problem from every sheet in one place. Duplicates are tracked per sheet.'
};

/** Config for a sheet id, including the combined "All" view. */
export const configFor = (sheet) =>
  sheet === ALL_SHEETS ? ALL_SHEETS_CONFIG : (SHEET_CONFIG[sheet] ?? ALL_SHEETS_CONFIG);

export function sheetFromSlug(slug) {
  return SHEET_ORDER.find((s) => SHEET_CONFIG[s].slug === slug) ?? ALL_SHEETS;
}

/**
 * Whether a day/step/topic section is collapsed. An explicit user toggle always wins;
 * otherwise every section starts collapsed so each sheet reads as an outline, except
 * while filtering, when sections open so matches stay visible.
 */
export function isSectionCollapsed(section, overrides, filtersActive) {
  if (section.key in overrides) return overrides[section.key];
  return !filtersActive;
}

export const DIFFICULTY_STYLES = {
  Easy: { badge: 'text-easy border-easy/40 bg-easy/10', bar: 'bg-easy', text: 'text-easy' },
  Medium: {
    badge: 'text-medium border-medium/40 bg-medium/10',
    bar: 'bg-medium',
    text: 'text-medium'
  },
  Hard: { badge: 'text-hard border-hard/40 bg-hard/10', bar: 'bg-hard', text: 'text-hard' }
};

/** Problem and section counts per sheet, derived from the data so labels never drift. */
export function computeSheetMeta(problems) {
  const meta = { [ALL_SHEETS]: { problems: problems.length, sections: 0, subTopics: 0 } };
  const sectionSets = {};
  const subTopicSets = {};
  for (const p of problems) {
    meta[p.sheet] ??= { problems: 0, sections: 0, subTopics: 0 };
    meta[p.sheet].problems += 1;
    (sectionSets[p.sheet] ??= new Set()).add(p.day);
    if (p.subTopic) (subTopicSets[p.sheet] ??= new Set()).add(`${p.day}::${p.subTopic}`);
  }
  for (const [sheet, days] of Object.entries(sectionSets)) {
    meta[sheet].sections = days.size;
    meta[sheet].subTopics = subTopicSets[sheet]?.size ?? 0;
    meta[ALL_SHEETS].sections += days.size;
  }
  return meta;
}

export const SHEET_META = computeSheetMeta(INITIAL_PROBLEMS);

export const metaOf = (sheet) => SHEET_META[sheet] ?? { problems: 0, sections: 0, subTopics: 0 };

export const LC150_REST_DAYS = Math.max(0, LC150_TOTAL_DAYS - metaOf(SHEET.LC150).sections);

/** Short facts shown under a sheet's title, e.g. [["18","steps"],["61","lectures"],…]. */
export function sheetFacts(sheet) {
  const m = metaOf(sheet);
  if (sheet === ALL_SHEETS) {
    return [
      [String(SHEET_ORDER.length), 'sheets'],
      [m.problems.toLocaleString('en-US'), 'problems']
    ];
  }
  const cfg = SHEET_CONFIG[sheet];
  const facts = [];
  if (sheet === SHEET.LC150) facts.push([String(LC150_TOTAL_DAYS), 'days']);
  else facts.push([String(m.sections), cfg.sectionPlural]);
  if (m.subTopics) facts.push([String(m.subTopics), 'lectures']);
  facts.push([m.problems.toLocaleString('en-US'), 'problems']);
  return facts;
}

export const sectionLabelFor = (sheet, day) =>
  `${SHEET_CONFIG[sheet]?.sectionLabel ?? 'Day'} ${day}`;
