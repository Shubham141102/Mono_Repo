import {
  ChevronsDownUp,
  ChevronsUpDown,
  Coffee,
  NotebookPen,
  Rows3,
  Search,
  Table2,
  X
} from 'lucide-react';
import { DIFFICULTIES, LC150_REST_DAYS, STATUS_FILTERS } from '../constants/sheets.js';

const CONTROL =
  'h-[38px] rounded-lg border border-line bg-surface px-3 text-[13px] text-fg outline-none focus:border-indigo-500';
const ICON_BTN =
  'flex h-[38px] w-[38px] flex-shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-fg transition-colors hover:text-strong';
const SEGMENT = 'flex flex-shrink-0 rounded-lg border border-line bg-surface p-[3px]';
const SEGMENT_BTN =
  'flex h-[30px] items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors';

function Segment({ active, onClick, children, ...rest }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`${SEGMENT_BTN} ${active ? 'bg-indigo-600 text-white' : 'text-muted hover:text-strong'}`}
      {...rest}
    >
      {children}
    </button>
  );
}

/** One-line toolbar: search · topic · difficulty · status · expand/collapse · view. Wraps on narrow screens. */
export default function FilterBar({
  filters,
  onFilterChange,
  onClearFilters,
  filtersActive,
  topics,
  diffStats,
  viewMode,
  onViewModeChange,
  sectionNoun,
  onExpandAll,
  onCollapseAll,
  shownCount,
  totalCount,
  showRestDaysToggle,
  showRestDays,
  onShowRestDaysChange
}) {
  return (
    <section aria-label="Filters" className="flex flex-wrap items-center gap-2">
      <label className="flex h-[38px] min-w-[220px] flex-1 basis-[260px] items-center gap-2 rounded-lg border border-line bg-surface px-3 text-muted focus-within:border-indigo-500">
        <Search className="h-[15px] w-[15px] flex-shrink-0" aria-hidden="true" />
        <input
          type="search"
          value={filters.query}
          onChange={(e) => onFilterChange('query', e.target.value)}
          placeholder="Search problems, lectures, notes…"
          aria-label="Search problems"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-fg placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {filters.query && (
          <button
            type="button"
            onClick={() => onFilterChange('query', '')}
            aria-label="Clear search"
            className="rounded p-0.5 hover:text-strong"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
        <span
          aria-live="polite"
          title={`Showing ${shownCount} of ${totalCount} problems`}
          className="flex-shrink-0 rounded-md bg-inset px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-muted"
        >
          <span className="sr-only">Showing </span>
          {shownCount === totalCount ? totalCount : `${shownCount} / ${totalCount}`}
          <span className="sr-only">
            {shownCount === totalCount ? ' problems' : ' problems shown'}
          </span>
        </span>
      </label>

      <select
        value={filters.topic}
        onChange={(e) => onFilterChange('topic', e.target.value)}
        aria-label="Filter by topic"
        className={`${CONTROL} w-[180px] flex-shrink-0`}
      >
        <option value="All">All topics ({topics.length})</option>
        {topics.map((topic) => (
          <option key={topic} value={topic}>
            {topic}
          </option>
        ))}
      </select>

      <select
        value={filters.difficulty}
        onChange={(e) => onFilterChange('difficulty', e.target.value)}
        aria-label="Filter by difficulty"
        className={`${CONTROL} w-[140px] flex-shrink-0`}
      >
        <option value="All">All levels</option>
        {DIFFICULTIES.map((d) => (
          <option key={d} value={d}>
            {d} ({diffStats[d].total})
          </option>
        ))}
      </select>

      <div role="group" aria-label="Filter by status" className={SEGMENT}>
        {STATUS_FILTERS.map((status) => (
          <Segment
            key={status}
            active={filters.status === status}
            onClick={() => onFilterChange('status', status)}
          >
            {status}
          </Segment>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onFilterChange('withWork', !filters.withWork)}
        aria-pressed={Boolean(filters.withWork)}
        title="Show only problems with notes, a sketch or a written solution"
        className={`flex h-[38px] flex-shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium transition-colors ${
          filters.withWork
            ? 'border-indigo-500 bg-indigo-600 text-white'
            : 'border-line bg-surface text-fg hover:text-strong'
        }`}
      >
        <NotebookPen className="h-3.5 w-3.5" aria-hidden="true" />
        Has work
      </button>

      {filtersActive && (
        <button
          type="button"
          onClick={onClearFilters}
          className="flex h-[38px] flex-shrink-0 items-center gap-1 rounded-lg px-2 text-[13px] font-medium text-accent hover:bg-accent-soft"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Clear
        </button>
      )}

      {showRestDaysToggle && LC150_REST_DAYS > 0 && (
        <button
          type="button"
          onClick={() => onShowRestDaysChange(!showRestDays)}
          aria-pressed={showRestDays}
          title={`${showRestDays ? 'Hide' : 'Show'} ${LC150_REST_DAYS} rest days`}
          className={`flex h-[38px] flex-shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium transition-colors ${
            showRestDays
              ? 'border-accent-line bg-accent-soft text-accent'
              : 'border-line bg-surface text-fg hover:text-strong'
          }`}
        >
          <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
          Rest days
        </button>
      )}

      <div className="ml-auto flex flex-shrink-0 items-center gap-2">
        {viewMode === 'grouped' && (
          <>
            <button
              type="button"
              onClick={onExpandAll}
              aria-label="Expand all"
              title="Expand all"
              className={ICON_BTN}
            >
              <ChevronsUpDown className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onCollapseAll}
              aria-label="Collapse all"
              title="Collapse all"
              className={ICON_BTN}
            >
              <ChevronsDownUp className="h-4 w-4" aria-hidden="true" />
            </button>
          </>
        )}
        <div role="group" aria-label="View mode" className={SEGMENT}>
          <Segment
            active={viewMode === 'grouped'}
            onClick={() => onViewModeChange('grouped')}
            aria-label={`${sectionNoun} view`}
            title={`${sectionNoun} view`}
          >
            <Rows3 className="h-4 w-4" aria-hidden="true" />
          </Segment>
          <Segment
            active={viewMode === 'table'}
            onClick={() => onViewModeChange('table')}
            aria-label="Table view"
            title="Table view"
          >
            <Table2 className="h-4 w-4" aria-hidden="true" />
          </Segment>
        </div>
      </div>
    </section>
  );
}
