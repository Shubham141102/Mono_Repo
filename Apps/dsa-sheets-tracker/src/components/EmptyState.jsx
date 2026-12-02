import { Filter } from 'lucide-react';

export default function EmptyState({ onReset }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-12 text-center space-y-3">
      <Filter className="w-8 h-8 text-muted mx-auto" aria-hidden="true" />
      <h3 className="text-base font-semibold text-strong">No matching problems found</h3>
      <p className="text-sm text-muted">
        Try clearing your search query or switching topic/difficulty filters.
      </p>
      <button
        type="button"
        onClick={onReset}
        className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
      >
        Reset Filters
      </button>
    </div>
  );
}
