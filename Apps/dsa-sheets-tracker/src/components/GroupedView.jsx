import { Fragment, memo } from 'react';
import { CheckCheck, ChevronRight } from 'lucide-react';
import { ALL_SHEETS, SHEET, isSectionCollapsed } from '../constants/sheets.js';
import { platformFor } from '../lib/platform.js';
import { DifficultyBadge, SheetBadge } from './Badges.jsx';
import { DoneToggle, NoteEditor, NotesButton, ProblemLink } from './ProblemParts.jsx';

const ProblemRow = memo(function ProblemRow({
  problem,
  showTopic,
  isNoteOpen,
  onToggleDone,
  onToggleNote,
  onNoteChange
}) {
  return (
    <li className="px-4 py-2.5 sm:pl-[52px] sm:pr-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <DoneToggle problem={problem} onToggle={onToggleDone} className="flex-shrink-0" />
          <span className="w-8 flex-shrink-0 font-mono text-xs text-muted">#{problem.id}</span>
          <ProblemLink problem={problem} truncate className="flex min-w-0 text-sm" />
        </div>
        <div className="flex flex-shrink-0 items-center gap-2.5 pl-8 sm:pl-0">
          {showTopic && (
            <span className="hidden rounded-md border border-line bg-surface px-2 py-0.5 text-xs text-fg md:inline-block">
              {problem.topic}
            </span>
          )}
          <span className="hidden w-[92px] truncate text-right text-xs text-muted sm:inline-block">
            {platformFor(problem.url)}
          </span>
          <DifficultyBadge difficulty={problem.difficulty} />
          <NotesButton problem={problem} isOpen={isNoteOpen} onToggle={onToggleNote} />
        </div>
      </div>
      {isNoteOpen && (
        <div className="mt-2.5 pl-8">
          <NoteEditor problem={problem} onChange={onNoteChange} />
        </div>
      )}
    </li>
  );
});

function RestDay({ section }) {
  return (
    <div className="flex items-center gap-3.5 border-t border-line px-5 py-3 text-[13px] text-muted first:border-t-0">
      <span className="w-4" aria-hidden="true" />
      <span className="min-w-[58px] rounded-md border border-dashed border-line px-2 py-0.5 text-center text-xs font-semibold">
        {section.label}
      </span>
      <span>Rest / revision day</span>
    </div>
  );
}

function Section({
  section,
  showSheetBadge,
  isCollapsed,
  onToggleCollapsed,
  onToggleSection,
  expandedNotes,
  onToggleDone,
  onToggleNote,
  onNoteChange
}) {
  const isComplete = section.totalCount > 0 && section.solvedCount === section.totalCount;
  const topics = [...new Set(section.items.map((i) => i.topic))];
  const pct = section.totalCount > 0 ? (section.solvedCount / section.totalCount) * 100 : 0;
  const listId = `section-${section.key.replace(/[^a-zA-Z0-9-]/g, '-')}`;
  // A2Z steps are one topic each (shown in the header); other sheets mix topics per day.
  const showTopic = section.sheet !== SHEET.A2Z && section.sheet !== SHEET.BABBAR;

  return (
    <div className="border-t border-line first:border-t-0">
      <div className="flex items-center gap-2 pr-3 sm:pr-4">
        <button
          type="button"
          onClick={() => onToggleCollapsed(section.key, !isCollapsed)}
          aria-expanded={!isCollapsed}
          aria-controls={listId}
          aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} ${section.sheet} ${section.label}`}
          className="flex min-w-0 flex-1 items-center gap-3.5 py-3.5 pl-4 text-left transition-colors hover:bg-inset/60 sm:pl-5"
        >
          <ChevronRight
            className={`h-4 w-4 flex-shrink-0 text-muted transition-transform ${
              isCollapsed ? '' : 'rotate-90'
            }`}
            aria-hidden="true"
          />
          {showSheetBadge && <SheetBadge sheet={section.sheet} size="xs" />}
          <span
            className={`min-w-[58px] flex-shrink-0 rounded-md px-2 py-0.5 text-center text-xs font-bold ${
              isComplete ? 'bg-done/15 text-done' : 'bg-accent-soft text-accent'
            }`}
          >
            {section.label}
          </span>
          <span className="min-w-0 flex-1 truncate font-semibold text-strong">
            {topics.join(' · ')}
          </span>
          <span
            className="hidden h-1.5 w-[120px] flex-shrink-0 overflow-hidden rounded-full bg-track sm:block"
            aria-hidden="true"
          >
            <span
              className={`block h-full rounded-full transition-all duration-300 ${
                isComplete ? 'bg-done' : 'bg-indigo-500'
              }`}
              style={{ width: `${pct}%` }}
            />
          </span>
          <span className="w-14 flex-shrink-0 text-right text-[13px] tabular-nums text-muted">
            {section.solvedCount}/{section.totalCount}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onToggleSection(section, !isComplete)}
          aria-pressed={isComplete}
          aria-label={`${isComplete ? 'Unmark' : 'Mark'} all of ${section.sheet} ${section.label} as solved`}
          title={isComplete ? 'Unmark all' : 'Mark all solved'}
          className={`flex h-[30px] w-[30px] flex-shrink-0 items-center justify-center rounded-lg border transition-colors ${
            isComplete
              ? 'border-done/40 bg-done/10 text-done'
              : 'border-line bg-surface text-muted hover:text-strong'
          }`}
        >
          <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {!isCollapsed && (
        <ul id={listId} className="border-t border-line bg-inset pb-1.5">
          {section.items.map((problem, i) => {
            // Sheets with sub-steps (A2Z lectures) get a small heading where the sub-step changes.
            const showSubTopic =
              problem.subTopic && problem.subTopic !== section.items[i - 1]?.subTopic;
            return (
              <Fragment key={problem.uid}>
                {showSubTopic && (
                  <li className="px-4 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-accent sm:pl-[52px]">
                    {problem.subTopic}
                  </li>
                )}
                <ProblemRow
                  problem={problem}
                  showTopic={showTopic}
                  isNoteOpen={!!expandedNotes[problem.uid]}
                  onToggleDone={onToggleDone}
                  onToggleNote={onToggleNote}
                  onNoteChange={onNoteChange}
                />
              </Fragment>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function GroupedView({
  sections,
  activeSheet,
  collapsedGroups,
  filtersActive,
  ...rest
}) {
  return (
    <section
      aria-label="Problems grouped by section"
      className="overflow-hidden rounded-2xl border border-line bg-surface"
    >
      {sections.map((section) =>
        section.isRestDay ? (
          <RestDay key={section.key} section={section} />
        ) : (
          <Section
            key={section.key}
            section={section}
            showSheetBadge={activeSheet === ALL_SHEETS}
            isCollapsed={isSectionCollapsed(section, collapsedGroups, filtersActive)}
            {...rest}
          />
        )
      )}
    </section>
  );
}
