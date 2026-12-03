import { memo } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { DifficultyBadge, SheetBadge } from './Badges.jsx';
import { DoneToggle, PlatformLabel, ProblemLink, WorkspaceButton } from './ProblemParts.jsx';

function SortHeader({ label, sortKey, sortConfig, onSort, className = 'px-4' }) {
  const active = sortConfig.key === sortKey;
  const Icon = !active ? ArrowUpDown : sortConfig.direction === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      className={`py-3.5 ${className}`}
      aria-sort={active ? (sortConfig.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`flex items-center gap-1 uppercase hover:text-strong ${active ? 'text-strong' : ''}`}
      >
        <span>{label}</span>
        <Icon className="w-3 h-3" aria-hidden="true" />
      </button>
    </th>
  );
}

const TableRow = memo(function TableRow({
  problem,
  showSheet,
  hasWork,
  onToggleDone,
  onOpenProblem
}) {
  return (
    <tr className={`transition-colors ${problem.done ? 'bg-done/5' : 'hover:bg-inset'}`}>
      <td className="py-3 px-4">
        <DoneToggle problem={problem} onToggle={onToggleDone} />
      </td>
      {showSheet && (
        <td className="py-3 px-3 whitespace-nowrap">
          <SheetBadge sheet={problem.sheet} size="xs" />
        </td>
      )}
      <td className="py-3 px-3 font-mono text-xs text-muted">{problem.id}</td>
      <td className="py-3 px-4">
        <div className="flex items-center gap-2">
          <ProblemLink problem={problem} className="inline-flex" />
          <PlatformLabel problem={problem} />
        </div>
      </td>
      <td className="py-3 px-4">
        <span className="text-xs px-2 py-0.5 rounded-md border border-line bg-surface text-fg">
          {problem.topic}
        </span>
      </td>
      <td className="py-3 px-4">
        <DifficultyBadge difficulty={problem.difficulty} />
      </td>
      <td className="py-3 px-4 text-right">
        <div className="flex justify-end">
          <WorkspaceButton problem={problem} hasWork={hasWork} onOpen={onOpenProblem} />
        </div>
      </td>
    </tr>
  );
});

export default function ProblemTable({
  problems,
  showSheet,
  sortConfig,
  onSort,
  writtenUids,
  onToggleDone,
  onOpenProblem
}) {
  return (
    <section className="rounded-2xl border border-line bg-surface overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <caption className="sr-only">Problems</caption>
          <thead>
            <tr className="border-b border-line bg-inset text-xs font-semibold uppercase tracking-wider text-muted">
              <SortHeader
                label="Done"
                sortKey="done"
                sortConfig={sortConfig}
                onSort={onSort}
                className="px-4 w-12"
              />
              {showSheet && (
                <SortHeader
                  label="Sheet"
                  sortKey="sheet"
                  sortConfig={sortConfig}
                  onSort={onSort}
                  className="px-3"
                />
              )}
              <SortHeader
                label="#"
                sortKey="id"
                sortConfig={sortConfig}
                onSort={onSort}
                className="px-3 w-16"
              />
              <SortHeader label="Problem" sortKey="title" sortConfig={sortConfig} onSort={onSort} />
              <SortHeader label="Topic" sortKey="topic" sortConfig={sortConfig} onSort={onSort} />
              <SortHeader
                label="Difficulty"
                sortKey="difficulty"
                sortConfig={sortConfig}
                onSort={onSort}
              />
              <th scope="col" className="py-3.5 px-4 text-right">
                Workspace
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-sm">
            {problems.map((problem) => (
              <TableRow
                key={problem.uid}
                problem={problem}
                showSheet={showSheet}
                hasWork={writtenUids.has(problem.uid)}
                onToggleDone={onToggleDone}
                onOpenProblem={onOpenProblem}
              />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
