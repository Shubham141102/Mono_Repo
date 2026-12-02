import { Sparkles } from 'lucide-react';

export default function Toast({ message }) {
  return (
    <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-50">
      {message && (
        <div className="flex items-center gap-2 bg-surface border border-accent-line text-strong px-4 py-3 rounded-xl shadow-2xl text-sm">
          <Sparkles className="w-4 h-4 text-accent" aria-hidden="true" />
          <span>{message}</span>
        </div>
      )}
    </div>
  );
}
