import { useCallback, useEffect, useMemo, useState } from 'react';
import { ALL_SHEETS, SHEET, configFor } from './constants/sheets.js';
import { useProgress } from './hooks/useProgress.js';
import { useSheetRoute } from './hooks/useSheetRoute.js';
import { useTheme } from './hooks/useTheme.js';
import { useToast } from './hooks/useToast.js';
import { normalizeProgress } from './lib/progress.js';
import { UTF8_BOM, buildCsv, buildJsonExport, downloadFile } from './lib/exporters.js';
import {
  DEFAULT_FILTERS,
  buildSections,
  computeSheetCounts,
  computeStats,
  filterProblems,
  getTopics,
  hasActiveFilters,
  pickRandomUnsolved,
  scopeToSheet,
  sortProblems
} from './lib/selectors.js';
import Sidebar from './components/Sidebar.jsx';
import PageHeader from './components/PageHeader.jsx';
import StatsCards from './components/StatsCards.jsx';
import FilterBar from './components/FilterBar.jsx';
import GroupedView from './components/GroupedView.jsx';
import ProblemTable from './components/ProblemTable.jsx';
import EmptyState from './components/EmptyState.jsx';
import RandomProblemModal from './components/RandomProblemModal.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import Toast from './components/Toast.jsx';

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export default function App() {
  const { problems, toggleDone, setDone, setSectionDone, updateNote, importProgress, resetAll } =
    useProgress();
  const { message: toastMessage, showToast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const [activeSheet, navigate] = useSheetRoute();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [viewMode, setViewMode] = useState('grouped');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [showRestDays, setShowRestDays] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [expandedNotes, setExpandedNotes] = useState({});
  const [sortConfig, setSortConfig] = useState({ key: 'id', direction: 'asc' });
  const [randomProblem, setRandomProblem] = useState(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  // Reset per-sheet UI state whenever the sheet changes (link, sidebar or back button).
  // Adjusting state during render is React's recommended alternative to an effect here.
  const [renderedSheet, setRenderedSheet] = useState(activeSheet);
  if (renderedSheet !== activeSheet) {
    setRenderedSheet(activeSheet);
    setFilters((f) => ({ ...f, topic: DEFAULT_FILTERS.topic }));
    setCollapsedGroups({});
  }

  // Close the mobile menu with Escape.
  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKeyDown = (e) => e.key === 'Escape' && setSidebarOpen(false);
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  // ---- Derived data ----
  const sheetProblems = useMemo(() => scopeToSheet(problems, activeSheet), [problems, activeSheet]);
  const topics = useMemo(() => getTopics(sheetProblems), [sheetProblems]);
  const sheetCounts = useMemo(() => computeSheetCounts(problems), [problems]);
  const stats = useMemo(() => computeStats(sheetProblems), [sheetProblems]);
  const filtersActive = hasActiveFilters(filters);
  const filteredProblems = useMemo(
    () => filterProblems(sheetProblems, filters),
    [sheetProblems, filters]
  );
  const tableProblems = useMemo(
    () => (viewMode === 'table' ? sortProblems(filteredProblems, sortConfig) : []),
    [viewMode, filteredProblems, sortConfig]
  );
  const sections = useMemo(
    () =>
      viewMode === 'grouped'
        ? buildSections(filteredProblems, sheetProblems, {
            activeSheet,
            showRestDays,
            filtersActive
          })
        : [],
    [viewMode, filteredProblems, sheetProblems, activeSheet, showRestDays, filtersActive]
  );
  const sectionNoun =
    activeSheet === ALL_SHEETS ? 'Sections' : capitalize(configFor(activeSheet).sectionPlural);

  // ---- Handlers ----
  const goToSheet = (sheet) => {
    navigate(sheet);
    setSidebarOpen(false);
    window.scrollTo?.({ top: 0 });
  };

  const changeFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  const clearFilters = () => setFilters(DEFAULT_FILTERS);

  const toggleNote = useCallback(
    (uid) => setExpandedNotes((prev) => ({ ...prev, [uid]: !prev[uid] })),
    []
  );
  const toggleCollapsed = useCallback(
    (key, collapsed) => setCollapsedGroups((prev) => ({ ...prev, [key]: collapsed })),
    []
  );
  const setAllCollapsed = (collapsed) =>
    setCollapsedGroups(
      Object.fromEntries(sections.filter((s) => !s.isRestDay).map((s) => [s.key, collapsed]))
    );

  const toggleSection = (section, done) => {
    setSectionDone(section.sheet, section.day, done);
    showToast(
      done
        ? `Marked ${section.sheet} — ${section.label} complete!`
        : `Unmarked ${section.sheet} — ${section.label}`
    );
  };

  const handleSort = (key) =>
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));

  const pickRandom = () => {
    const chosen = pickRandomUnsolved(filteredProblems, sheetProblems);
    if (chosen) setRandomProblem(chosen);
    else showToast('All problems in this view are already solved!');
  };

  const markSolved = (problem) => {
    setDone(problem.uid, true);
    showToast(`Solved ${problem.title}!`);
  };

  const exportJson = () => {
    downloadFile(JSON.stringify(buildJsonExport(problems), null, 2), 'application/json', 'json');
    showToast('Exported all sheets progress as JSON');
  };

  const exportCsv = () => {
    // BOM so Excel opens the UTF-8 file with the right encoding.
    downloadFile(UTF8_BOM + buildCsv(problems), 'text/csv;charset=utf-8', 'csv');
    showToast('Exported all sheets progress as CSV');
  };

  const importFile = async (file) => {
    try {
      const progress = normalizeProgress(JSON.parse(await file.text()));
      if (!progress) {
        showToast('Invalid backup file format.');
        return;
      }
      const result = importProgress(progress);
      if (!result) {
        showToast('No problems in this file match the current sheets.');
        return;
      }
      const { matched, skipped } = result;
      showToast(
        `Imported progress for ${matched} problem${matched === 1 ? '' : 's'}` +
          (skipped > 0 ? ` (${skipped} unknown skipped)` : '')
      );
    } catch {
      showToast('Failed to read or parse the JSON file.');
    }
  };

  const confirmReset = () => {
    resetAll();
    setConfirmingReset(false);
    showToast('All sheets reset to 0%');
  };

  return (
    <div className="flex min-h-screen bg-bg text-fg selection:bg-indigo-500/30">
      <Toast message={toastMessage} />

      {randomProblem && (
        <RandomProblemModal
          problem={randomProblem}
          onClose={() => setRandomProblem(null)}
          onMarkSolved={(p) => {
            markSolved(p);
            setRandomProblem(null);
          }}
        />
      )}

      {confirmingReset && (
        <ConfirmDialog
          title="Reset all progress?"
          message="This clears solved status and notes across all sheets. Export a backup first if you might want it back."
          confirmLabel="Reset everything"
          onConfirm={confirmReset}
          onCancel={() => setConfirmingReset(false)}
        />
      )}

      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeSheet={activeSheet}
        counts={sheetCounts}
        onNavigate={goToSheet}
        onExportJson={exportJson}
        onExportCsv={exportCsv}
        onImportFile={importFile}
        onReset={() => setConfirmingReset(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <PageHeader
          sheet={activeSheet}
          onNavigate={goToSheet}
          onOpenMenu={() => setSidebarOpen(true)}
          onRandom={pickRandom}
          onExport={exportJson}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        <main className="mx-auto flex w-full max-w-[1320px] flex-col gap-6 px-4 pb-16 pt-6 sm:px-8">
          <StatsCards stats={stats} activeSheet={activeSheet} onMarkDone={markSolved} />

          <FilterBar
            filters={filters}
            onFilterChange={changeFilter}
            onClearFilters={clearFilters}
            filtersActive={filtersActive}
            topics={topics}
            diffStats={stats.diffStats}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            sectionNoun={sectionNoun}
            onExpandAll={() => setAllCollapsed(false)}
            onCollapseAll={() => setAllCollapsed(true)}
            shownCount={filteredProblems.length}
            totalCount={sheetProblems.length}
            showRestDaysToggle={
              viewMode === 'grouped' && activeSheet === SHEET.LC150 && !filtersActive
            }
            showRestDays={showRestDays}
            onShowRestDaysChange={setShowRestDays}
          />

          {filteredProblems.length === 0 ? (
            <EmptyState onReset={clearFilters} />
          ) : viewMode === 'grouped' ? (
            <GroupedView
              sections={sections}
              activeSheet={activeSheet}
              collapsedGroups={collapsedGroups}
              filtersActive={filtersActive}
              onToggleCollapsed={toggleCollapsed}
              onToggleSection={toggleSection}
              expandedNotes={expandedNotes}
              onToggleDone={toggleDone}
              onToggleNote={toggleNote}
              onNoteChange={updateNote}
            />
          ) : (
            <ProblemTable
              problems={tableProblems}
              showSheet={activeSheet === ALL_SHEETS}
              sortConfig={sortConfig}
              onSort={handleSort}
              expandedNotes={expandedNotes}
              onToggleDone={toggleDone}
              onToggleNote={toggleNote}
              onNoteChange={updateNote}
            />
          )}
        </main>
      </div>
    </div>
  );
}
