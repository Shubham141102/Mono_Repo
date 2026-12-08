import { useRef } from 'react';
import {
  BookMarked,
  Download,
  FileSpreadsheet,
  LayoutGrid,
  Layers,
  Link2,
  RotateCcw,
  Upload,
  X
} from 'lucide-react';
import {
  ALL_SHEETS,
  COMMON_VIEW,
  RESOURCES_VIEW,
  SHEET_CONFIG,
  SHEET_ORDER
} from '../constants/sheets.js';
import { hrefForSheet } from '../hooks/useAppRoute.js';

const NAV_ITEM =
  'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors';
const ACTION_ITEM =
  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] text-fg transition-colors hover:bg-inset';

function SectionLabel({ children }) {
  return (
    <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
      {children}
    </div>
  );
}

function SheetLink({ sheet, count, active, onNavigate }) {
  const cfg = SHEET_CONFIG[sheet];
  const pct = count.total > 0 ? (count.solved / count.total) * 100 : 0;
  return (
    <a
      href={hrefForSheet(sheet)}
      onClick={(e) => {
        e.preventDefault();
        onNavigate(sheet);
      }}
      aria-current={active ? 'page' : undefined}
      className={`flex flex-col gap-2 rounded-lg px-2.5 py-2.5 transition-colors ${
        active ? 'bg-accent-soft text-strong' : 'text-fg hover:bg-inset'
      }`}
    >
      <span className="flex items-center gap-2.5">
        <span className={`h-2 w-2 flex-shrink-0 rounded-full ${cfg.dotClass}`} aria-hidden="true" />
        <span className="flex-1 truncate text-[13px] font-semibold">{cfg.shortLabel}</span>
        <span className="text-xs tabular-nums text-muted">{Math.round(pct)}%</span>
      </span>
      <span className="block h-1 overflow-hidden rounded-full bg-track" aria-hidden="true">
        <span
          className={`block h-full rounded-full transition-all duration-300 ${cfg.dotClass}`}
          style={{ width: `${pct}%` }}
        />
      </span>
      <span className="sr-only">
        {count.solved} of {count.total} solved
      </span>
    </a>
  );
}

export default function Sidebar({
  open,
  onClose,
  activeSheet,
  counts,
  onNavigate,
  onExportJson,
  onExportCsv,
  onImportFile,
  onReset,
  linkSolved,
  onLinkSolvedChange,
  resourceCount = 0,
  account = null
}) {
  const fileInputRef = useRef(null);
  const allCount = counts[ALL_SHEETS] ?? { solved: 0, total: 0 };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) onImportFile(file);
    e.target.value = '';
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        id="app-sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col gap-6 overflow-y-auto border-r border-line bg-side px-3.5 py-5 transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-2">
          <a
            href={hrefForSheet(ALL_SHEETS)}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(ALL_SHEETS);
            }}
            className="flex items-center gap-2.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600">
              <Layers className="h-[18px] w-[18px] text-white" aria-hidden="true" />
            </span>
            <span className="font-display text-[17px] font-bold text-strong">DSA Tracker</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="rounded-lg p-1.5 text-muted hover:bg-inset hover:text-strong lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Sheets" className="flex flex-col gap-1">
          <a
            href={hrefForSheet(ALL_SHEETS)}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(ALL_SHEETS);
            }}
            aria-current={activeSheet === ALL_SHEETS ? 'page' : undefined}
            className={`${NAV_ITEM} ${
              activeSheet === ALL_SHEETS ? 'bg-accent-soft text-strong' : 'text-fg hover:bg-inset'
            }`}
          >
            <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            <span className="flex-1">All sheets</span>
            <span className="text-xs tabular-nums text-muted">
              {allCount.total > 0 ? Math.round((allCount.solved / allCount.total) * 100) : 0}%
            </span>
            <span className="sr-only">
              {allCount.solved} of {allCount.total} solved
            </span>
          </a>

          <a
            href={hrefForSheet(COMMON_VIEW)}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(COMMON_VIEW);
            }}
            aria-current={activeSheet === COMMON_VIEW ? 'page' : undefined}
            className={`${NAV_ITEM} ${
              activeSheet === COMMON_VIEW ? 'bg-accent-soft text-strong' : 'text-fg hover:bg-inset'
            }`}
          >
            <span
              className="flex h-4 w-4 items-center justify-center font-display text-[15px] font-bold leading-none"
              aria-hidden="true"
            >
              ∩
            </span>
            <span className="flex-1">Common problems</span>
          </a>

          <a
            href={hrefForSheet(RESOURCES_VIEW)}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(RESOURCES_VIEW);
            }}
            aria-current={activeSheet === RESOURCES_VIEW ? 'page' : undefined}
            className={`${NAV_ITEM} ${
              activeSheet === RESOURCES_VIEW
                ? 'bg-accent-soft text-strong'
                : 'text-fg hover:bg-inset'
            }`}
          >
            <BookMarked className="h-4 w-4" aria-hidden="true" />
            <span className="flex-1">Resources</span>
            {resourceCount > 0 && (
              <span className="text-xs tabular-nums text-muted">
                {resourceCount}
                <span className="sr-only"> saved links</span>
              </span>
            )}
          </a>

          <div className="mt-4">
            <SectionLabel>Sheets</SectionLabel>
            <div className="flex flex-col gap-0.5">
              {SHEET_ORDER.map((sheet) => (
                <SheetLink
                  key={sheet}
                  sheet={sheet}
                  count={counts[sheet] ?? { solved: 0, total: 0 }}
                  active={activeSheet === sheet}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          </div>
        </nav>

        {account && <div className="mt-auto">{account}</div>}

        <div className={`flex flex-col gap-0.5 ${account ? '' : 'mt-auto'}`}>
          <SectionLabel>Your data</SectionLabel>
          {onLinkSolvedChange && (
            <label
              className={`${ACTION_ITEM} cursor-pointer`}
              title="Solving a problem in one sheet also ticks it in every other sheet that has it"
            >
              <Link2 className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
              <span className="flex-1">Solved in every sheet</span>
              <input
                type="checkbox"
                role="switch"
                checked={linkSolved}
                onChange={(e) => onLinkSolvedChange(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>
          )}
          <button
            type="button"
            onClick={onExportJson}
            aria-label="Export progress as JSON"
            className={ACTION_ITEM}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export backup
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Import JSON backup"
            className={ACTION_ITEM}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
            data-testid="import-input"
          />
          <button
            type="button"
            onClick={onExportCsv}
            aria-label="Export progress as CSV"
            className={ACTION_ITEM}
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset all progress"
            className={`${ACTION_ITEM} !text-hard`}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset progress
          </button>
        </div>
      </aside>
    </>
  );
}
