import { INITIAL_PROBLEMS } from '../data/problemsData.js';

export const ALL_SHEETS = 'All';
/** Pseudo-sheet for the "Common problems" view (#/common). */
export const COMMON_VIEW = 'Common';
/** Pseudo-sheet for the saved links page (#/resources). */
export const RESOURCES_VIEW = 'Resources';

export const SHEET = Object.freeze({
  LC150: 'LeetCode 150',
  STRIVER: 'Striver SDE Sheet',
  BABBAR: 'Love Babbar 450',
  A2Z: 'Striver A2Z Sheet',
  NEETCODE: 'NeetCode 150',
  SHRADHA: 'Shradha Khapra Sheet',
  NEGI: 'Rohit Negi Sheet',
  ARSH: 'Arsh Goyal Sheet',
  FRAZ: 'Fraz Sheet'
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
 * - oneTopicPerSection: each section is a single topic (so rows don't repeat the topic)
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
    oneTopicPerSection: true,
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
    oneTopicPerSection: true,
    dotClass: 'bg-cyan-500',
    badgeClass:
      'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30'
  },
  [SHEET.NEETCODE]: {
    label: 'NeetCode 150',
    shortLabel: 'NeetCode 150',
    slug: 'neetcode-150',
    mono: 'NC',
    monoClass: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/15 dark:text-fuchsia-300',
    tag: 'Interview classics',
    description: 'The 150 most useful LeetCode problems, grouped by pattern.',
    sectionLabel: 'Topic',
    sectionPlural: 'topics',
    oneTopicPerSection: true,
    dotClass: 'bg-fuchsia-500',
    badgeClass:
      'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200 dark:bg-fuchsia-500/15 dark:text-fuchsia-300 dark:border-fuchsia-500/30'
  },
  [SHEET.SHRADHA]: {
    label: 'Shradha Khapra DSA Sheet',
    shortLabel: 'Shradha Khapra',
    slug: 'shradha-khapra',
    mono: 'SK',
    monoClass: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    tag: 'Apna College',
    description: "Shradha Khapra (Apna College)'s sheet covering every core DSA topic.",
    sectionLabel: 'Topic',
    sectionPlural: 'topics',
    oneTopicPerSection: true,
    dotClass: 'bg-amber-500',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
  },
  [SHEET.NEGI]: {
    label: 'Rohit Negi DSA Sheet',
    shortLabel: 'Rohit Negi',
    slug: 'rohit-negi',
    mono: 'RN',
    monoClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    tag: 'Coder Army',
    description: "Rohit Negi (Coder Army)'s large topic-wise practice sheet.",
    sectionLabel: 'Topic',
    sectionPlural: 'topics',
    oneTopicPerSection: true,
    dotClass: 'bg-emerald-500',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
  },
  [SHEET.ARSH]: {
    label: 'Arsh Goyal DSA Sheet',
    shortLabel: 'Arsh Goyal',
    slug: 'arsh-goyal',
    mono: 'AG',
    monoClass: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
    tag: 'Topic-wise',
    description: "Arsh Goyal's interview-focused sheet, mostly LeetCode problems.",
    sectionLabel: 'Topic',
    sectionPlural: 'topics',
    oneTopicPerSection: true,
    dotClass: 'bg-sky-500',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30'
  },
  [SHEET.FRAZ]: {
    label: 'Fraz DSA Sheet',
    shortLabel: 'Fraz',
    slug: 'fraz',
    mono: 'FZ',
    monoClass: 'bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300',
    tag: 'LeetCode only',
    description: "Fraz's sheet of LeetCode problems organised by topic.",
    sectionLabel: 'Topic',
    sectionPlural: 'topics',
    oneTopicPerSection: true,
    dotClass: 'bg-orange-500',
    badgeClass:
      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30'
  }
};

/** Sidebar / route order. */
export const SHEET_ORDER = [
  SHEET.A2Z,
  SHEET.NEETCODE,
  SHEET.LC150,
  SHEET.STRIVER,
  SHEET.BABBAR,
  SHEET.SHRADHA,
  SHEET.NEGI,
  SHEET.ARSH,
  SHEET.FRAZ
];

export const ALL_SHEETS_CONFIG = {
  label: 'All sheets',
  slug: '',
  mono: 'ALL',
  monoClass: 'bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-200',
  tag: 'Combined',
  description: 'Every problem from every sheet in one place.'
};

export const COMMON_VIEW_CONFIG = {
  label: 'Common problems',
  shortLabel: 'Common problems',
  slug: 'common',
  mono: '∩',
  monoClass: 'bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
  tag: 'Across sheets',
  description: 'Problems that several sheets agree on, most widely included first.'
};

export const RESOURCES_VIEW_CONFIG = {
  label: 'Resources',
  shortLabel: 'Resources',
  slug: 'resources',
  monoClass: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  tag: 'Your links',
  description: 'Platforms, PDFs, videos and articles you want at hand.'
};

/** Config for a sheet id, including the "All", "Common problems" and "Resources" views. */
export const configFor = (sheet) =>
  sheet === COMMON_VIEW
    ? COMMON_VIEW_CONFIG
    : sheet === RESOURCES_VIEW
      ? RESOURCES_VIEW_CONFIG
      : sheet === ALL_SHEETS
        ? ALL_SHEETS_CONFIG
        : (SHEET_CONFIG[sheet] ?? ALL_SHEETS_CONFIG);

export function sheetFromSlug(slug) {
  if (slug === COMMON_VIEW_CONFIG.slug) return COMMON_VIEW;
  if (slug === RESOURCES_VIEW_CONFIG.slug) return RESOURCES_VIEW;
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
