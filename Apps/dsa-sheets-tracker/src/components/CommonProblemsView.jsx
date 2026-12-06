import { memo, useMemo, useState } from 'react';
import { Menu, Moon, Search, Sun } from 'lucide-react';
import {
  COMMON_VIEW_CONFIG,
  DIFFICULTIES,
  DIFFICULTY_RANK,
  SHEET_CONFIG,
  SHEET_ORDER,
  STATUS_FILTERS
} from '../constants/sheets.js';
import { DifficultyBadge } from './Badges.jsx';
import { DoneToggle, ProblemLink, WorkspaceButton } from './ProblemParts.jsx';
import ProgressBar from './ProgressBar.jsx';

const PAGE_SIZE = 100;
const SELECT =
  'h-9 rounded-lg border border-line bg-surface px-2.5 text-[13px] text-fg focus:border-indigo-500 focus:outline-none';
const SheetChips = memo(function SheetChips({ sheets, solvedSheets }) {
  return (
    <ul className="flex flex-wrap items-center gap-1" aria-label="Sheets that include it">
      {sheets.map((sheet) => {
        const cfg = SHEET_CONFIG[sheet];
        const solved = solvedSheets.has(sheet);
        return (
          <li
            key={sheet}
            title={`${cfg.shortLabel}${solved ? ' (solved)' : ''}`}
            className={`rounded-md px-1.5 py-0.5 font-display text-[10px] font-bold ${cfg.monoClass} ${
              solved ? 'ring-1 ring-done' : ''
            }`}
          >
            {cfg.mono}
            <span className="sr-only">
              {cfg.shortLabel}
              {solved ? ', solved' : ''}
            </span>
          </li>
        );
      })}
    </ul>
  );
});

const CommonRow = memo(function CommonRow({ item, done, solvedSheets, hasWork, onToggle, onOpen }) {
  const problem = done === item.rep.done ? item.rep : { ...item.rep, done };
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5 sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <DoneToggle
          problem={problem}
          onToggle={() => onToggle(item, !done)}
          className="flex-shrink-0"
        />
        <span
          className="w-7 flex-shrink-0 text-center font-mono text-xs font-semibold text-muted"
          title={`In ${item.sheets.length} sheets`}
        >
          ×{item.sheets.length}
        </span>
        <ProblemLink problem={problem} truncate className="flex min-w-0 text-sm" />
      </div>
      <div className="flex flex-shrink-0 items-center gap-2.5 pl-[68px] sm:pl-0">
        <SheetChips sheets={item.sheets} solvedSheets={solvedSheets} />
        <DifficultyBadge difficulty={item.rep.difficulty} />
        <WorkspaceButton problem={problem} hasWork={hasWork} onOpen={onOpen} />
      </div>
    </li>
  );
});

/**
 * Problems shared by several sheets, ranked by how many include them. Ticking one marks it
 * in every sheet that has it.
 */
export default function CommonProblemsView({
  items,
  problemsByUid,
  writtenUids,
  onSetGroupDone,
  onOpenProblem,
  onOpenMenu,
  theme,
  onToggleTheme,
  linkSolved,
  onLinkSolvedChange
}) {
  const [minChoice, setMinSheets] = useState(5);
  const [query, setQuery] = useState('');
  const [difficulty, setDifficulty] = useState('All');
  const [status, setStatus] = useState('All');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const isDark = theme === 'dark';

  const maxSheets = Math.max(2, ...items.map((i) => i.sheets.length));
  const minSheets = Math.min(minChoice, maxSheets);
  const inAll = (n) => n === SHEET_ORDER.length;

  // Live solved state per row: solved if any copy is, plus which sheets have it solved.
  const rows = useMemo(
    () =>
      items.map((item) => {
        const solvedSheets = new Set(
          item.uids.map((uid) => problemsByUid.get(uid)).flatMap((p) => (p?.done ? [p.sheet] : []))
        );
        return { item, done: solvedSheets.size > 0, solvedSheets };
      }),
    [items, problemsByUid]
  );

  const inRange = useMemo(
    () => rows.filter((r) => r.item.sheets.length >= minSheets),
    [rows, minSheets]
  );
  const solvedInRange = inRange.filter((r) => r.done).length;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inRange
      .filter(
        (r) =>
          (!q || r.item.rep.title.toLowerCase().includes(q)) &&
          (difficulty === 'All' || r.item.rep.difficulty === difficulty) &&
          (status === 'All' || (status === 'Solved') === r.done)
      )
      .sort(
        (a, b) =>
          b.item.sheets.length - a.item.sheets.length ||
          DIFFICULTY_RANK[a.item.rep.difficulty] - DIFFICULTY_RANK[b.item.rep.difficulty] ||
          a.item.rep.title.localeCompare(b.item.rep.title)
      );
  }, [inRange, query, difficulty, status]);

  const resetPaging = (setter) => (value) => {
    setter(value);
    setLimit(PAGE_SIZE);
  };

  const pct = inRange.length ? (solvedInRange / inRange.length) * 100 : 0;

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur sm:px-8 sm:py-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open menu"
            aria-controls="app-sidebar"
            className="-ml-1 rounded-lg p-2 text-fg hover:bg-inset lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <span
            className={`hidden h-9 w-9 flex-shrink-0 items-center justify-center rounded-[10px] font-display text-[17px] font-bold sm:flex ${COMMON_VIEW_CONFIG.monoClass}`}
            aria-hidden="true"
          >
            {COMMON_VIEW_CONFIG.mono}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <h1 className="truncate font-display text-lg font-bold leading-tight text-strong sm:text-[22px]">
                {COMMON_VIEW_CONFIG.label}
              </h1>
              <span className="hidden flex-shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent md:inline">
                {COMMON_VIEW_CONFIG.tag}
              </span>
            </div>
            <p className="truncate text-xs text-muted">
              {items.length.toLocaleString('en-US')} problems appear in 2 or more of your{' '}
              {SHEET_ORDER.length} sheets
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-fg transition-colors hover:text-strong"
        >
          {isDark ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-[1320px] flex-col gap-5 px-4 pb-16 pt-6 sm:px-8">
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm text-fg">
              <span className="font-display text-2xl font-bold text-strong">{solvedInRange}</span>
              <span className="text-muted"> / {inRange.length} solved</span>
              <span className="text-muted">
                {' '}
                · problems in {inAll(minSheets) ? 'all' : `${minSheets}+`} sheets
              </span>
            </p>
            <label className="flex items-center gap-2 text-[13px] text-fg">
              <input
                type="checkbox"
                role="switch"
                checked={linkSolved}
                onChange={(e) => onLinkSolvedChange(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              Solving one copy ticks it in every sheet
            </label>
          </div>
          <ProgressBar value={pct} label="Common problems solved" barClass="bg-teal-500" />
          <p className="text-xs text-muted">
            Matched by LeetCode / GFG link or by title, so a few copies with unusual names may be
            missed. Ticking a problem here always marks it in every sheet listed.
          </p>
        </section>

        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-[200px] flex-1">
            <span className="sr-only">Search common problems</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => resetPaging(setQuery)(e.target.value)}
              placeholder="Search problems…"
              className={`${SELECT} w-full pl-9`}
            />
          </label>
          <select
            aria-label="Minimum number of sheets"
            value={minSheets}
            onChange={(e) => resetPaging(setMinSheets)(Number(e.target.value))}
            className={SELECT}
          >
            {Array.from({ length: maxSheets - 1 }, (_, i) => maxSheets - i).map((n) => (
              <option key={n} value={n}>
                {inAll(n) ? `In all ${n} sheets` : `In ${n}+ sheets`}
              </option>
            ))}
          </select>
          <select
            aria-label="Difficulty"
            value={difficulty}
            onChange={(e) => resetPaging(setDifficulty)(e.target.value)}
            className={SELECT}
          >
            <option value="All">All difficulties</option>
            {DIFFICULTIES.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <select
            aria-label="Status"
            value={status}
            onChange={(e) => resetPaging(setStatus)(e.target.value)}
            className={SELECT}
          >
            {STATUS_FILTERS.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'Any status' : s}
              </option>
            ))}
          </select>
        </div>

        {shown.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface p-10 text-center text-sm text-muted">
            No common problems match these filters.
          </p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            <ul className="divide-y divide-line" aria-label="Common problems">
              {shown.slice(0, limit).map((r) => (
                <CommonRow
                  key={r.item.key}
                  item={r.item}
                  done={r.done}
                  solvedSheets={r.solvedSheets}
                  hasWork={writtenUids.has(r.item.rep.uid)}
                  onToggle={onSetGroupDone}
                  onOpen={onOpenProblem}
                />
              ))}
            </ul>
            {shown.length > limit && (
              <button
                type="button"
                onClick={() => setLimit((l) => l + PAGE_SIZE)}
                className="w-full border-t border-line py-3 text-[13px] font-semibold text-accent hover:bg-inset"
              >
                Show more ({shown.length - limit} left)
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
