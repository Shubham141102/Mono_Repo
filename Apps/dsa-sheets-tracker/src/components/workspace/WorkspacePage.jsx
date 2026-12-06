import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  ExternalLink,
  Menu,
  Moon,
  StickyNote,
  Sun,
  Trash2
} from 'lucide-react';
import { configFor, sectionLabelFor } from '../../constants/sheets.js';
import { platformFor } from '../../lib/platform.js';
import {
  APPROACHES,
  LANGUAGES,
  approachHasContent,
  emptyApproach,
  initialApproach,
  workspaceHasContent
} from '../../lib/workspace.js';
import { useWorkspace } from '../../hooks/useWorkspace.js';
import { DifficultyBadge } from '../Badges.jsx';
import ConfirmDialog from '../ConfirmDialog.jsx';
import SketchPad from './SketchPad.jsx';

const CodeEditor = lazy(() => import('./CodeEditor.jsx'));

const LABEL = 'text-xs font-semibold uppercase tracking-wider text-muted';
const FIELD =
  'w-full rounded-lg border border-line bg-surface px-3 text-[13px] text-fg placeholder:text-muted focus:border-indigo-500 focus:outline-none';

const STATUS_TEXT = {
  loading: 'Loading…',
  saved: 'Saved',
  unsaved: 'Unsaved changes',
  saving: 'Saving…',
  error: 'Couldn’t save — will retry on your next edit',
  unavailable: 'Not saved: browser storage is unavailable'
};

function SaveStatus({ status }) {
  const tone =
    status === 'saved'
      ? 'bg-done'
      : status === 'error' || status === 'unavailable'
        ? 'bg-hard'
        : 'bg-medium';
  return (
    <span role="status" className="flex items-center gap-1.5 text-xs text-muted">
      <span className={`h-[7px] w-[7px] rounded-full ${tone}`} aria-hidden="true" />
      {STATUS_TEXT[status]}
    </span>
  );
}

function CodeFallback({ value }) {
  return (
    <pre className="min-h-[200px] overflow-auto rounded-lg border border-line bg-inset p-3 font-mono text-[13px] text-fg">
      {value || 'Loading editor…'}
    </pre>
  );
}

function ApproachPanel({ approach, approachDef, onChange, theme, onClear }) {
  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className={LABEL}>Idea</span>
        <textarea
          rows={3}
          value={approach.idea}
          onChange={(e) => onChange('idea', e.target.value)}
          placeholder={`How does the ${approachDef.longLabel} approach work? Key observation, steps, edge cases…`}
          className={`${FIELD} resize-y py-2.5 leading-relaxed`}
        />
      </label>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className={LABEL}>Code</span>
          <select
            value={approach.lang}
            onChange={(e) => onChange('lang', e.target.value)}
            aria-label="Language"
            className="h-8 rounded-lg border border-line bg-surface px-2 text-xs text-fg focus:border-indigo-500 focus:outline-none"
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <Suspense fallback={<CodeFallback value={approach.code} />}>
          <CodeEditor
            value={approach.code}
            onChange={(v) => onChange('code', v)}
            language={approach.lang}
            theme={theme}
            label={`Code for the ${approachDef.longLabel} approach`}
          />
        </Suspense>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Time</span>
          <input
            value={approach.time}
            onChange={(e) => onChange('time', e.target.value)}
            placeholder="e.g. O(n log n)"
            className={`${FIELD} h-10 font-mono`}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Space</span>
          <input
            value={approach.space}
            onChange={(e) => onChange('space', e.target.value)}
            placeholder="e.g. O(n)"
            className={`${FIELD} h-10 font-mono`}
          />
        </label>
      </div>

      {approachHasContent(approach) && (
        <button
          type="button"
          onClick={onClear}
          className="flex items-center gap-1.5 self-start rounded-lg px-2 py-1.5 text-[13px] text-muted transition-colors hover:bg-hard/10 hover:text-hard"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Clear {approachDef.label.toLowerCase()} approach
        </button>
      )}
    </div>
  );
}

const isTypingTarget = (el) =>
  el instanceof HTMLElement &&
  (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

/**
 * Full-page workspace for one problem: pen sketch pad on the left; quick notes and the
 * Brute / Better / Optimal approaches (idea, code, complexity) on the right.
 */
export default function WorkspacePage({
  problem,
  alsoIn = [],
  onBack,
  onToggleDone,
  onNotesChange,
  onContentChange,
  onOpenMenu,
  theme,
  onToggleTheme
}) {
  const uid = problem.uid;
  const { workspace, status, ready, update, updateSketch } = useWorkspace(uid);
  const [activeTab, setActiveTab] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [focus, setFocus] = useState(false);
  const tabRefs = useRef({});

  // Choose the starting tab once the workspace has loaded (per problem).
  const [tabFor, setTabFor] = useState(null);
  if (ready && tabFor !== uid) {
    setTabFor(uid);
    setActiveTab(initialApproach(workspace));
  }
  const current = activeTab ?? 'optimal';
  const currentDef = APPROACHES.find((a) => a.id === current);

  // Let the list know whether this problem has saved work (for its workspace button).
  const hasContent = ready && workspaceHasContent(workspace);
  useEffect(() => {
    if (ready) onContentChange?.(uid, hasContent);
  }, [ready, hasContent, uid, onContentChange]);

  const toggleFocus = useCallback(() => setFocus((f) => !f), []);

  // Esc: leave focus mode first, then leave a text field, then go back to the list.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || confirmClear) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (focus) {
        setFocus(false);
        return;
      }
      if (isTypingTarget(document.activeElement)) {
        document.activeElement.blur();
        return;
      }
      onBack();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onBack, confirmClear, focus]);

  const cfg = configFor(problem.sheet);
  const isDark = theme === 'dark';
  const platform = platformFor(problem.url);
  const trail = [cfg.shortLabel, sectionLabelFor(problem.sheet, problem.day), problem.subTopic]
    .filter(Boolean)
    .join(' · ');

  const onTabKeyDown = (e, index) => {
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = APPROACHES[(index + delta + APPROACHES.length) % APPROACHES.length].id;
    setActiveTab(next);
    tabRefs.current[next]?.focus();
  };

  const clearApproach = () => {
    const blank = emptyApproach(workspace.approaches[current].lang);
    for (const [field, value] of Object.entries(blank)) update(current, field, value);
    setConfirmClear(false);
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {confirmClear && (
        <ConfirmDialog
          title={`Clear the ${currentDef.longLabel} approach?`}
          message="This removes its idea, code and complexity. Other approaches and your sketch are kept."
          confirmLabel="Clear approach"
          onConfirm={clearApproach}
          onCancel={() => setConfirmClear(false)}
        />
      )}

      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur sm:px-6">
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
          <button
            type="button"
            onClick={onBack}
            aria-label={`Back to ${cfg.shortLabel}`}
            title="Back to the list (Esc)"
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-fg transition-colors hover:text-strong"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-xs text-muted">
              {trail}
              {alsoIn.length > 0 && (
                <span title={alsoIn.map((s) => configFor(s).shortLabel).join(', ')}>
                  {' '}
                  · Also in {alsoIn.map((s) => configFor(s).shortLabel).join(', ')}
                </span>
              )}
            </span>
            <div className="flex min-w-0 items-center gap-2.5">
              <h1 className="truncate font-display text-lg font-bold leading-tight text-strong sm:text-xl">
                {problem.title}
              </h1>
              <DifficultyBadge difficulty={problem.difficulty} fixedWidth={false} />
            </div>
          </div>
        </div>

        <div className="flex flex-shrink-0 items-center gap-2">
          <span className="hidden md:inline">
            <SaveStatus status={status} />
          </span>
          <a
            href={problem.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[13px] font-semibold text-fg transition-colors hover:text-strong"
          >
            <span className="hidden sm:inline">Open on {platform || 'site'}</span>
            <span className="sm:hidden">Open</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          <button
            type="button"
            onClick={() => onToggleDone(uid)}
            aria-pressed={problem.done}
            className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-semibold transition-colors ${
              problem.done
                ? 'border-done/40 bg-done/10 text-done'
                : 'border-line bg-surface text-fg hover:text-strong'
            }`}
          >
            {problem.done ? (
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Circle className="h-4 w-4" aria-hidden="true" />
            )}
            {problem.done ? 'Solved' : 'Mark solved'}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="hidden h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-fg transition-colors hover:text-strong sm:flex"
          >
            {isDark ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] px-4 pb-16 pt-5 sm:px-6">
        <div className="mb-3 md:hidden">
          <SaveStatus status={status} />
        </div>

        {!ready ? (
          <div className="rounded-2xl border border-line bg-surface p-10 text-center text-sm text-muted">
            Loading your workspace…
          </div>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,58fr)_minmax(380px,42fr)]">
            <SketchPad
              sketch={workspace.sketch}
              onChange={updateSketch}
              theme={theme}
              focus={focus}
              onToggleFocus={toggleFocus}
            />

            <div className="flex min-w-0 flex-col gap-5">
              <section
                aria-labelledby="notes-label"
                className="flex flex-col gap-1.5 rounded-2xl border border-line bg-surface p-4"
              >
                <label
                  id="notes-label"
                  htmlFor={`notes-${uid}`}
                  className={`${LABEL} flex items-center gap-1.5`}
                >
                  <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
                  Notes
                </label>
                <textarea
                  id={`notes-${uid}`}
                  rows={3}
                  value={problem.notes}
                  onChange={(e) => onNotesChange(uid, e.target.value)}
                  placeholder="Quick reminders, patterns, mistakes to avoid… (searchable from the list)"
                  className={`${FIELD} resize-y py-2.5 leading-relaxed`}
                />
              </section>

              <section className="overflow-hidden rounded-2xl border border-line bg-surface">
                <div
                  role="tablist"
                  aria-label="Approach"
                  className="flex gap-1 border-b border-line px-3 pt-1.5"
                >
                  {APPROACHES.map((a, i) => {
                    const selected = a.id === current;
                    const written = approachHasContent(workspace.approaches[a.id]);
                    return (
                      <button
                        key={a.id}
                        ref={(el) => {
                          tabRefs.current[a.id] = el;
                        }}
                        type="button"
                        role="tab"
                        id={`tab-${a.id}`}
                        aria-selected={selected}
                        aria-controls={`panel-${a.id}`}
                        tabIndex={selected ? 0 : -1}
                        onClick={() => setActiveTab(a.id)}
                        onKeyDown={(e) => onTabKeyDown(e, i)}
                        className={`-mb-px flex items-center gap-2 border-b-2 px-3 pb-2.5 pt-2 text-[13px] font-semibold transition-colors ${
                          selected
                            ? 'border-indigo-500 text-strong'
                            : 'border-transparent text-muted hover:text-strong'
                        }`}
                      >
                        {a.label}
                        <span
                          className={`h-[7px] w-[7px] rounded-full ${written ? 'bg-done' : 'bg-transparent'}`}
                          aria-hidden="true"
                        />
                        <span className="sr-only">{written ? '(written)' : '(empty)'}</span>
                      </button>
                    );
                  })}
                </div>

                <div
                  role="tabpanel"
                  id={`panel-${current}`}
                  aria-labelledby={`tab-${current}`}
                  className="p-4"
                >
                  <ApproachPanel
                    key={`${uid}:${current}`}
                    approach={workspace.approaches[current]}
                    approachDef={currentDef}
                    onChange={(field, value) => update(current, field, value)}
                    theme={theme}
                    onClear={() => setConfirmClear(true)}
                  />
                </div>
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
