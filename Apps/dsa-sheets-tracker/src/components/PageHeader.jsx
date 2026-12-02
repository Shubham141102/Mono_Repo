import { Download, Menu, Moon, Shuffle, Sun } from 'lucide-react';
import { ALL_SHEETS, configFor, sheetFacts } from '../constants/sheets.js';
import { hrefForSheet } from '../hooks/useSheetRoute.js';

const ACTION =
  'flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[13px] font-semibold text-fg transition-colors hover:text-strong';

/** Slim one-line page header: sheet badge, title, breadcrumb + facts, and page actions. */
export default function PageHeader({
  sheet,
  onNavigate,
  onOpenMenu,
  onRandom,
  onExport,
  theme,
  onToggleTheme
}) {
  const cfg = configFor(sheet);
  const isDark = theme === 'dark';

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur sm:gap-5 sm:px-8 sm:py-4">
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
          className={`hidden h-9 w-9 flex-shrink-0 items-center justify-center rounded-[10px] font-display text-[12px] font-bold sm:flex ${cfg.monoClass}`}
          aria-hidden="true"
        >
          {cfg.mono}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <h1 className="truncate font-display text-lg font-bold leading-tight text-strong sm:text-[22px]">
              {cfg.label}
            </h1>
            <span className="hidden flex-shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent md:inline">
              {cfg.tag}
            </span>
          </div>
          <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
            <nav aria-label="Breadcrumb" className="flex flex-shrink-0 items-center gap-1.5">
              <a
                href={hrefForSheet(ALL_SHEETS)}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(ALL_SHEETS);
                }}
                className="hover:text-strong"
              >
                Sheets
              </a>
              {sheet !== ALL_SHEETS && (
                <>
                  <span aria-hidden="true">/</span>
                  <span aria-current="page">{cfg.shortLabel}</span>
                </>
              )}
            </nav>
            <ul className="hidden min-w-0 items-center truncate sm:flex">
              {sheetFacts(sheet).map(([value, label]) => (
                <li key={label} className="before:mx-1.5 before:content-['·']">
                  {value} {label}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="flex flex-shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onRandom}
          className={ACTION}
          title="Pick a random unsolved problem"
        >
          <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Random</span>
          <span className="sr-only sm:hidden">Random problem</span>
        </button>
        <button
          type="button"
          onClick={onExport}
          className={ACTION}
          title="Download a JSON backup of your progress"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Export</span>
          <span className="sr-only sm:hidden">Export backup</span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={isDark ? 'Light theme' : 'Dark theme'}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-fg transition-colors hover:text-strong"
        >
          {isDark ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  );
}
