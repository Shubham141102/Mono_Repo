import { CheckCircle2, Circle, ExternalLink, NotebookPen } from 'lucide-react';
import { hrefForProblem } from '../hooks/useAppRoute.js';
import { platformFor } from '../lib/platform.js';
import { problemHasWork } from '../lib/selectors.js';

export function DoneToggle({ problem, onToggle, className = '' }) {
  return (
    <button
      type="button"
      onClick={() => onToggle(problem.uid)}
      className={`rounded-full text-muted transition-colors hover:text-done ${className}`}
      aria-pressed={problem.done}
      aria-label={`Mark "${problem.title}" as ${problem.done ? 'unsolved' : 'solved'}`}
      title={problem.linkedDone ? 'Solved in another sheet' : undefined}
    >
      {problem.done ? (
        <CheckCircle2 className="h-5 w-5 text-done" aria-hidden="true" />
      ) : (
        <Circle className="h-5 w-5" aria-hidden="true" />
      )}
    </button>
  );
}

/** Problem title: opens the problem on its practice site (LeetCode, GFG, …). */
export function ProblemLink({ problem, truncate = false, className = '' }) {
  return (
    <a
      href={problem.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`group items-center gap-1.5 font-medium transition-colors ${
        problem.done ? 'text-muted line-through hover:text-fg' : 'text-strong hover:text-accent'
      } ${className}`}
    >
      <span className={truncate ? 'truncate' : undefined}>{problem.title}</span>
      <ExternalLink
        className="h-3.5 w-3.5 flex-shrink-0 opacity-0 transition-opacity group-hover:opacity-60 group-focus-visible:opacity-60"
        aria-hidden="true"
      />
      <span className="sr-only">(opens on {platformFor(problem.url) || 'its website'})</span>
    </a>
  );
}

/** Plain-text practice platform label, e.g. "LeetCode". */
export function PlatformLabel({ problem, className = '' }) {
  return (
    <span className={`truncate text-xs text-muted ${className}`}>{platformFor(problem.url)}</span>
  );
}

const isModifiedClick = (e) => e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;

/**
 * Opens the problem's workspace (sketch pad, notes, approaches). Filled when there is
 * saved work or a note. A real link, so ctrl/middle-click open it in a new tab.
 */
export function WorkspaceButton({ problem, hasWork, onOpen }) {
  const filled = hasWork || problemHasWork(problem);
  return (
    <a
      href={hrefForProblem(problem.uid)}
      onClick={(e) => {
        if (!onOpen || isModifiedClick(e)) return;
        e.preventDefault();
        onOpen(problem.uid);
      }}
      title={filled ? 'Open your workspace (notes, sketch, solutions)' : 'Open workspace'}
      aria-label={`Open workspace for "${problem.title}"${filled ? ' (has saved work)' : ''}`}
      className={`flex h-[30px] w-[30px] flex-shrink-0 items-center justify-center rounded-lg border transition-colors ${
        filled
          ? 'border-indigo-500 bg-indigo-600 text-white hover:bg-indigo-500'
          : 'border-line bg-surface text-muted hover:border-indigo-400 hover:text-accent'
      }`}
    >
      <NotebookPen className="h-3.5 w-3.5" aria-hidden="true" />
    </a>
  );
}
