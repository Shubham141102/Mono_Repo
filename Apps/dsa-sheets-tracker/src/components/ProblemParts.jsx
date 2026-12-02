import { CheckCircle2, Circle, ExternalLink, StickyNote } from 'lucide-react';

export function DoneToggle({ problem, onToggle, className = '' }) {
  return (
    <button
      type="button"
      onClick={() => onToggle(problem.uid)}
      className={`rounded-full text-muted transition-colors hover:text-done ${className}`}
      aria-pressed={problem.done}
      aria-label={`Mark "${problem.title}" as ${problem.done ? 'unsolved' : 'solved'}`}
    >
      {problem.done ? (
        <CheckCircle2 className="h-5 w-5 text-done" aria-hidden="true" />
      ) : (
        <Circle className="h-5 w-5" aria-hidden="true" />
      )}
    </button>
  );
}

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
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

export function NotesButton({ problem, isOpen, onToggle }) {
  return (
    <button
      type="button"
      onClick={() => onToggle(problem.uid)}
      title={problem.notes ? 'View notes' : 'Add notes'}
      aria-label={`${problem.notes ? 'View' : 'Add'} notes for "${problem.title}"`}
      aria-expanded={isOpen}
      className={`flex h-[30px] w-[30px] items-center justify-center rounded-lg border transition-colors ${
        problem.notes
          ? 'border-medium/40 bg-medium/10 text-medium'
          : 'border-line bg-surface text-muted hover:text-strong'
      }`}
    >
      <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  );
}

export function NoteEditor({ problem, onChange }) {
  return (
    <textarea
      rows={2}
      value={problem.notes}
      onChange={(e) => onChange(problem.uid, e.target.value)}
      aria-label={`Notes for "${problem.title}"`}
      placeholder="Approach, time/space complexity, edge cases…"
      className="w-full rounded-lg border border-line bg-surface p-2.5 text-[13px] text-fg placeholder:text-muted focus:border-indigo-500 focus:outline-none"
    />
  );
}
