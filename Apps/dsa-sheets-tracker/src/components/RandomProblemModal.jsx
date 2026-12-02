import { CheckCircle2, ExternalLink, Shuffle, X } from 'lucide-react';
import Modal from './Modal.jsx';
import { DifficultyBadge, SheetBadge } from './Badges.jsx';

export default function RandomProblemModal({ problem, onClose, onMarkSolved }) {
  return (
    <Modal onClose={onClose} label="Random practice pick">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2 text-accent text-xs font-semibold uppercase tracking-wider">
          <Shuffle className="w-4 h-4" aria-hidden="true" />
          <span>Random Practice Pick</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="text-muted hover:text-strong p-1 rounded-lg"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <SheetBadge sheet={problem.sheet} />
          <span className="text-xs font-mono text-muted">#{problem.id}</span>
          <DifficultyBadge difficulty={problem.difficulty} fixedWidth={false} />
        </div>
        <h3 className="text-xl font-bold text-strong">{problem.title}</h3>
        <p className="text-sm text-muted mt-1">
          Topic: <span className="text-strong font-medium">{problem.topic}</span>
        </p>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <a
          href={problem.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 px-4 rounded-lg transition text-sm"
        >
          <span>Solve Problem</span>
          <ExternalLink className="w-4 h-4" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={() => onMarkSolved(problem)}
          className="inline-flex items-center justify-center gap-1.5 bg-done/10 hover:bg-done/20 text-done border border-done/40 font-medium py-2.5 px-4 rounded-lg transition text-sm"
        >
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span>Mark Solved</span>
        </button>
      </div>
    </Modal>
  );
}
