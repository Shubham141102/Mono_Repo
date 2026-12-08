import { useMemo, useState } from 'react';
import {
  BookMarked,
  ExternalLink,
  FileText,
  Globe,
  Info,
  Link as LinkIcon,
  Menu,
  Moon,
  Newspaper,
  Pencil,
  Plus,
  Search,
  Sun,
  Trash2,
  Video
} from 'lucide-react';
import { RESOURCES_VIEW_CONFIG } from '../constants/sheets.js';
import {
  LIMITS,
  RESOURCE_CATEGORIES,
  categoryLabel,
  displayHost,
  guessCategory,
  normalizeUrl
} from '../lib/resources.js';
import Modal from './Modal.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';

const CATEGORY_ICONS = {
  platform: Globe,
  notes: FileText,
  video: Video,
  article: Newspaper,
  other: LinkIcon
};
const CATEGORY_BADGE = {
  platform: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
  notes: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  video: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  article: 'bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
  other: 'bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-200'
};

const INPUT =
  'h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-fg placeholder:text-muted focus:border-indigo-500 focus:outline-none';
const PRIMARY_BUTTON =
  'inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-500';
const ICON_BUTTON =
  'flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-inset hover:text-strong';

/** Category <select>. With `allowAuto`, the first option guesses from the address. */
function CategorySelect({ id, value, onChange, url, allowAuto = false }) {
  const href = normalizeUrl(url);
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={INPUT}>
      {allowAuto && (
        <option value="">Auto{href ? ` (${categoryLabel(guessCategory(href))})` : ''}</option>
      )}
      {RESOURCE_CATEGORIES.map((c) => (
        <option key={c.id} value={c.id}>
          {c.label}
        </option>
      ))}
    </select>
  );
}

function AddLinkForm({ onAdd, onAdded }) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [error, setError] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const result = onAdd({ url, title, category });
    if (result.error) {
      setError(result.error);
      return;
    }
    setUrl('');
    setTitle('');
    setCategory('');
    setError('');
    onAdded(result.resource);
  };

  return (
    <form
      onSubmit={submit}
      aria-label="Add a link"
      className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5"
      noValidate
    >
      <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1fr)_auto]">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted">Link</span>
          <input
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={url}
            maxLength={LIMITS.url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError('');
            }}
            placeholder="Paste a link, e.g. leetcode.com"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'add-link-error' : undefined}
            className={INPUT}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted">Title (optional)</span>
          <input
            type="text"
            value={title}
            maxLength={LIMITS.title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Defaults to the site or file name"
            className={INPUT}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted">Category</span>
          <CategorySelect value={category} onChange={setCategory} url={url} allowAuto />
        </label>
        <div className="flex items-end">
          <button type="submit" className={`${PRIMARY_BUTTON} w-full md:w-auto`}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add link
          </button>
        </div>
      </div>
      {error && (
        <p id="add-link-error" role="alert" className="text-[13px] font-medium text-hard">
          {error}
        </p>
      )}
      <p className="flex items-start gap-1.5 text-xs text-muted">
        <Info className="mt-px h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
        <span>
          Files on your computer can’t be opened from a website. Put PDFs in Google Drive (or
          similar), share them, and paste that link here.
        </span>
      </p>
    </form>
  );
}

function EditLinkDialog({ resource, onSave, onClose }) {
  const [url, setUrl] = useState(resource.url);
  const [title, setTitle] = useState(resource.title);
  const [category, setCategory] = useState(resource.category);
  const [note, setNote] = useState(resource.note);
  const [error, setError] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const result = onSave(resource.id, { url, title, category, note });
    if (result.error) setError(result.error);
    else onClose();
  };

  return (
    <Modal onClose={onClose} label="Edit link">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <h2 className="text-lg font-bold text-strong">Edit link</h2>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted">Link</span>
          <input
            type="text"
            inputMode="url"
            spellCheck={false}
            value={url}
            maxLength={LIMITS.url}
            onChange={(e) => setUrl(e.target.value)}
            className={INPUT}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted">Title</span>
          <input
            type="text"
            value={title}
            maxLength={LIMITS.title}
            onChange={(e) => setTitle(e.target.value)}
            className={INPUT}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted">Category</span>
          <CategorySelect value={category} onChange={setCategory} url={url} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted">Note (optional)</span>
          <textarea
            value={note}
            maxLength={LIMITS.note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder="Why it’s useful, which chapters to read…"
            className={`${INPUT} h-auto resize-y py-2`}
          />
        </label>
        {error && (
          <p role="alert" className="text-[13px] font-medium text-hard">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-line bg-surface px-4 py-2 text-sm text-fg transition-colors hover:bg-inset"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ResourceRow({ resource, onEdit, onDelete }) {
  const Icon = CATEGORY_ICONS[resource.category] ?? LinkIcon;
  return (
    <li className="flex items-start gap-3 px-4 py-3 sm:px-5">
      <span
        className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${
          CATEGORY_BADGE[resource.category] ?? CATEGORY_BADGE.other
        }`}
        aria-hidden="true"
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <a
          href={resource.url}
          target="_blank"
          rel="noopener noreferrer"
          className="group inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-strong hover:text-accent"
        >
          <span className="truncate">{resource.title}</span>
          <ExternalLink
            className="h-3.5 w-3.5 flex-shrink-0 text-muted group-hover:text-accent"
            aria-hidden="true"
          />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        <span className="truncate text-xs text-muted" title={resource.url}>
          {displayHost(resource.url)}
        </span>
        {resource.note && (
          <p className="whitespace-pre-line break-words text-[13px] text-fg">{resource.note}</p>
        )}
      </div>
      <div className="flex flex-shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={() => onEdit(resource)}
          aria-label={`Edit ${resource.title}`}
          className={ICON_BUTTON}
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(resource)}
          aria-label={`Delete ${resource.title}`}
          className={`${ICON_BUTTON} hover:!text-hard`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

/** Saved links: DSA platforms, PDFs, videos and articles, grouped by category. */
export default function ResourcesView({
  resources,
  onAdd,
  onUpdate,
  onRemove,
  onOpenMenu,
  theme,
  onToggleTheme,
  showToast
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const isDark = theme === 'dark';

  const countByCategory = useMemo(() => {
    const counts = {};
    for (const r of resources) counts[r.category] = (counts[r.category] ?? 0) + 1;
    return counts;
  }, [resources]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const shown = resources.filter(
      (r) =>
        (category === 'all' || r.category === category) &&
        (!q || `${r.title} ${r.url} ${r.note}`.toLowerCase().includes(q))
    );
    return RESOURCE_CATEGORIES.map((c) => ({
      ...c,
      items: shown.filter((r) => r.category === c.id)
    })).filter((g) => g.items.length > 0);
  }, [resources, query, category]);

  const chip = (id, label, count) => (
    <button
      key={id}
      type="button"
      onClick={() => setCategory(id)}
      aria-pressed={category === id}
      className={`rounded-full border px-3 py-1 text-[13px] font-medium transition-colors ${
        category === id
          ? 'border-indigo-500 bg-accent-soft text-strong'
          : 'border-line bg-surface text-fg hover:bg-inset'
      }`}
    >
      {label} <span className="tabular-nums text-muted">{count}</span>
    </button>
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {editing && (
        <EditLinkDialog
          resource={editing}
          onClose={() => setEditing(null)}
          onSave={(id, fields) => {
            const result = onUpdate(id, fields);
            if (result.ok) showToast('Link updated');
            return result;
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete this link?"
          message={`“${deleting.title}” will be removed from your resources.`}
          confirmLabel="Delete"
          onConfirm={() => {
            onRemove(deleting.id);
            showToast(`Deleted ${deleting.title}`);
            setDeleting(null);
          }}
          onCancel={() => setDeleting(null)}
        />
      )}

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
            className={`hidden h-9 w-9 flex-shrink-0 items-center justify-center rounded-[10px] sm:flex ${RESOURCES_VIEW_CONFIG.monoClass}`}
            aria-hidden="true"
          >
            <BookMarked className="h-[18px] w-[18px]" />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <h1 className="truncate font-display text-lg font-bold leading-tight text-strong sm:text-[22px]">
                {RESOURCES_VIEW_CONFIG.label}
              </h1>
              <span className="hidden flex-shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent md:inline">
                {RESOURCES_VIEW_CONFIG.tag}
              </span>
            </div>
            <p className="truncate text-xs text-muted">
              {resources.length
                ? `${resources.length} saved link${resources.length === 1 ? '' : 's'}`
                : RESOURCES_VIEW_CONFIG.description}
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

      <main className="mx-auto flex w-full max-w-[1000px] flex-col gap-5 px-4 pb-16 pt-6 sm:px-8">
        <AddLinkForm
          onAdd={onAdd}
          onAdded={(r) => showToast(`Saved ${r.title} to ${categoryLabel(r.category)}`)}
        />

        {resources.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
            <BookMarked className="h-8 w-8 text-muted" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-strong">No saved links yet</h2>
            <p className="max-w-md text-sm text-muted">
              Keep the platforms you practise on, PDFs of notes, and videos that explained a topic
              well, all in one place next to your sheets.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
                {chip('all', 'All', resources.length)}
                {RESOURCE_CATEGORIES.filter((c) => countByCategory[c.id]).map((c) =>
                  chip(c.id, c.label, countByCategory[c.id])
                )}
              </div>
              <label className="relative sm:w-64">
                <span className="sr-only">Search links</span>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search links"
                  className={`${INPUT} h-9 pl-9`}
                />
              </label>
            </div>

            {groups.length === 0 ? (
              <p className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted">
                No links match.
              </p>
            ) : (
              groups.map((g) => (
                <section
                  key={g.id}
                  aria-labelledby={`resources-${g.id}`}
                  className="overflow-hidden rounded-2xl border border-line bg-surface"
                >
                  <h2
                    id={`resources-${g.id}`}
                    className="flex items-center justify-between border-b border-line px-4 py-2.5 text-[13px] font-semibold text-strong sm:px-5"
                  >
                    {g.label}
                    <span className="text-xs font-medium tabular-nums text-muted">
                      {g.items.length}
                    </span>
                  </h2>
                  <ul className="divide-y divide-line" aria-label={g.label}>
                    {g.items.map((r) => (
                      <ResourceRow
                        key={r.id}
                        resource={r}
                        onEdit={setEditing}
                        onDelete={setDeleting}
                      />
                    ))}
                  </ul>
                </section>
              ))
            )}
          </>
        )}
      </main>
    </div>
  );
}
