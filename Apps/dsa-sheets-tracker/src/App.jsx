import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ALL_SHEETS, COMMON_VIEW, RESOURCES_VIEW, SHEET, configFor } from './constants/sheets.js';
import { useProgress } from './hooks/useProgress.js';
import { useAuth } from './hooks/useAuth.js';
import { useAccount } from './hooks/useAccount.js';
import { useAppRoute } from './hooks/useAppRoute.js';
import { useTheme } from './hooks/useTheme.js';
import { useWorkspaceIndex } from './hooks/useWorkspaceIndex.js';
import { useToast } from './hooks/useToast.js';
import { useLinkSolved } from './hooks/useLinkSolved.js';
import { useResources } from './hooks/useResources.js';
import { INITIAL_PROBLEMS } from './data/problemsData.js';
import { normalizeProgress, storageKeyFor } from './lib/progress.js';
import {
  adoptResources,
  liveResources,
  resourcesKeyFor,
  sanitizeResources
} from './lib/resources.js';
import { buildCrossSheetIndex, describeGroups, withLinkedDone } from './lib/crossSheet.js';
import {
  clearAllWorkspaces,
  importWorkspaces,
  loadAllWorkspaces,
  setWorkspaceNamespace
} from './lib/workspaceStore.js';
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
import WorkspacePage from './components/workspace/WorkspacePage.jsx';
import AuthDialog from './components/auth/AuthDialog.jsx';
import AccountPanel from './components/auth/AccountPanel.jsx';
import CommonProblemsView from './components/CommonProblemsView.jsx';
import ResourcesView from './components/ResourcesView.jsx';

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const SHEET_BY_UID = new Map(INITIAL_PROBLEMS.map((p) => [p.uid, p.sheet]));
const sheetOfProblem = (uid) => SHEET_BY_UID.get(uid);

// Copies of the same problem across sheets (static: derived from the problem list).
const CROSS_SHEET = buildCrossSheetIndex(INITIAL_PROBLEMS);
const COMMON_ITEMS = describeGroups(
  CROSS_SHEET.groups,
  new Map(INITIAL_PROBLEMS.map((p) => [p.uid, p]))
);
/** Other sheets that also list this problem, in sidebar order. */
const otherSheetsOf = (problem) => [
  ...new Set(
    CROSS_SHEET.linkedUids(problem.uid)
      .map(sheetOfProblem)
      .filter((sheet) => sheet !== problem.sheet)
  )
];

export default function App() {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  // Each account (and the guest) has its own local workspace database. Setting it during
  // render (idempotent) guarantees children read the right one on their first render.
  setWorkspaceNamespace(userId ? `u-${userId}` : null);

  const [linkSolved, setLinkSolved] = useLinkSolved();
  const {
    problems: storedProblems,
    toggleDone,
    setDone,
    setDoneFor,
    setSectionDone,
    updateNote,
    importProgress,
    resetAll,
    replaceProgress,
    getProgressMap
  } = useProgress(storageKeyFor(userId), {
    linkedUids: linkSolved ? CROSS_SHEET.linkedUids : null
  });
  // What the lists show: with "solved in every sheet" on, a problem is solved when any of
  // its copies is. `storedProblems` keeps each sheet's own record (backups and sync use it).
  const problems = useMemo(
    () => (linkSolved ? withLinkedDone(storedProblems, CROSS_SHEET.linkedUids) : storedProblems),
    [linkSolved, storedProblems]
  );
  const { message: toastMessage, showToast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const { writtenUids, setWritten, reloadWritten } = useWorkspaceIndex(userId);
  const {
    resourceMap,
    add: addResource,
    update: updateResource,
    remove: removeResource,
    replaceResources,
    getResourceMap
  } = useResources(resourcesKeyFor(userId));
  const resources = useMemo(() => liveResources(resourceMap), [resourceMap]);
  const account = useAccount({
    auth,
    problems: storedProblems,
    getProgressMap,
    replaceProgress,
    reloadWritten,
    showToast,
    resources: resourceMap,
    getResourceMap,
    replaceResources
  });
  const [authOpen, setAuthOpen] = useState(false);
  if (authOpen && userId) setAuthOpen(false);
  const {
    sheet: activeSheet,
    problemUid,
    navigate,
    openProblem: openProblemRoute,
    closeProblem
  } = useAppRoute(sheetOfProblem);
  const openProblem = problemUid ? problems.find((p) => p.uid === problemUid) : null;

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [viewMode, setViewMode] = useState('grouped');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [showRestDays, setShowRestDays] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState({});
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

  // Remember the list's scroll position while a workspace is open and restore it on return.
  const listScrollRef = useRef(0);
  const handleOpenProblem = useCallback(
    (uid) => {
      listScrollRef.current = window.scrollY;
      openProblemRoute(uid);
      window.scrollTo?.({ top: 0 });
    },
    [openProblemRoute]
  );
  const wasInWorkspaceRef = useRef(Boolean(problemUid));
  useLayoutEffect(() => {
    if (wasInWorkspaceRef.current && !problemUid) window.scrollTo?.({ top: listScrollRef.current });
    wasInWorkspaceRef.current = Boolean(problemUid);
  }, [problemUid]);

  // ---- Derived data ----
  const sheetProblems = useMemo(() => scopeToSheet(problems, activeSheet), [problems, activeSheet]);
  const topics = useMemo(() => getTopics(sheetProblems), [sheetProblems]);
  const sheetCounts = useMemo(() => computeSheetCounts(problems), [problems]);
  const stats = useMemo(() => computeStats(sheetProblems), [sheetProblems]);
  const filtersActive = hasActiveFilters(filters);
  const filteredProblems = useMemo(
    () => filterProblems(sheetProblems, filters, writtenUids),
    [sheetProblems, filters, writtenUids]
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
  const sectionPlural = configFor(activeSheet).sectionPlural;
  const sectionNoun = sectionPlural ? capitalize(sectionPlural) : 'Sections';

  // ---- Handlers ----
  const goToSheet = (sheet) => {
    navigate(sheet);
    setSidebarOpen(false);
    window.scrollTo?.({ top: 0 });
  };

  const changeFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  const clearFilters = () => setFilters(DEFAULT_FILTERS);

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

  const problemsByUid = useMemo(() => new Map(problems.map((p) => [p.uid, p])), [problems]);
  const setGroupDone = useCallback(
    (item, done) => {
      setDoneFor(item.uids, done);
      showToast(
        done
          ? `Solved ${item.rep.title} in ${item.sheets.length} sheets!`
          : `Unmarked ${item.rep.title} in every sheet`
      );
    },
    [setDoneFor, showToast]
  );

  const markSolved = (problem) => {
    setDone(problem.uid, true);
    showToast(`Solved ${problem.title}!`);
  };

  const exportJson = async () => {
    let workspaces = {};
    let workspacesFailed = false;
    try {
      workspaces = await loadAllWorkspaces();
    } catch (e) {
      console.error('Could not read workspaces for backup:', e);
      workspacesFailed = true;
    }
    const payload = buildJsonExport(storedProblems, { workspaces, resources });
    downloadFile(JSON.stringify(payload, null, 2), 'application/json', 'json');
    const count = Object.keys(workspaces).length;
    const extras = [
      count && `${count} solution workspace${count === 1 ? '' : 's'}`,
      resources.length && `${resources.length} saved link${resources.length === 1 ? '' : 's'}`
    ].filter(Boolean);
    showToast(
      workspacesFailed
        ? 'Backup saved without solutions: browser storage is unavailable'
        : `Exported progress${extras.length ? ` and ${extras.join(' and ')}` : ''}`
    );
  };

  const exportCsv = () => {
    // BOM so Excel opens the UTF-8 file with the right encoding.
    downloadFile(UTF8_BOM + buildCsv(problems), 'text/csv;charset=utf-8', 'csv');
    showToast('Exported all sheets progress as CSV');
  };

  const importFile = async (file) => {
    try {
      const data = JSON.parse(await file.text());
      const progress = normalizeProgress(data);
      if (!progress) {
        showToast('Invalid backup file format.');
        return;
      }
      // Saved links: added unless one with the same address is already saved.
      let links = 0;
      if (data && typeof data === 'object' && !Array.isArray(data) && data.resources) {
        const adopted = adoptResources(getResourceMap(), sanitizeResources(data.resources));
        links = adopted.added;
        if (links) replaceResources(adopted.resources);
      }
      const linksText = links ? ` and ${links} saved link${links === 1 ? '' : 's'}` : '';
      const result = importProgress(progress);
      if (!result) {
        showToast(
          links
            ? `Imported ${links} saved link${links === 1 ? '' : 's'}; no problems in this file match the current sheets.`
            : 'No problems in this file match the current sheets.'
        );
        return;
      }
      let solutions = 0;
      if (data && typeof data === 'object' && !Array.isArray(data) && data.workspaces) {
        try {
          solutions = await importWorkspaces(data.workspaces);
          await reloadWritten();
        } catch (e) {
          console.error('Could not import workspaces:', e);
        }
      }
      const { matched, skipped } = result;
      showToast(
        `Imported progress for ${matched} problem${matched === 1 ? '' : 's'}` +
          (solutions ? ` and ${solutions} solution workspace${solutions === 1 ? '' : 's'}` : '') +
          linksText +
          (skipped > 0 ? ` (${skipped} unknown skipped)` : '')
      );
    } catch {
      showToast('Failed to read or parse the JSON file.');
    }
  };

  const confirmReset = () => {
    resetAll();
    clearAllWorkspaces()
      .catch((e) => console.error('Could not clear workspaces:', e))
      .finally(reloadWritten);
    setConfirmingReset(false);
    showToast('All sheets reset to 0%');
  };

  if (!auth.ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg text-sm text-muted">
        Loading your account…
      </div>
    );
  }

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
          message={`This clears solved status, notes and every written solution across all sheets${
            userId ? ', in this browser and in your account' : ''
          }. Export a backup first if you might want it back.`}
          confirmLabel="Reset everything"
          onConfirm={confirmReset}
          onCancel={() => setConfirmingReset(false)}
        />
      )}

      {authOpen && !userId && (
        <AuthDialog
          onClose={() => setAuthOpen(false)}
          signInWithProvider={auth.signInWithProvider}
          signInWithEmail={auth.signInWithEmail}
        />
      )}

      {account.guestOffer && (
        <ConfirmDialog
          title="Move your guest work into your account?"
          message={`This browser has work from before you signed in (${account.guestOffer.progressCount} problem${
            account.guestOffer.progressCount === 1 ? '' : 's'
          }, ${account.guestOffer.workspaceCount} workspace${
            account.guestOffer.workspaceCount === 1 ? '' : 's'
          }${
            account.guestOffer.resourceCount
              ? ` and ${account.guestOffer.resourceCount} saved link${
                  account.guestOffer.resourceCount === 1 ? '' : 's'
                }`
              : ''
          }). Move it into your account so it is saved and syncs to your other devices? Nothing already in your account is overwritten.`}
          confirmLabel="Move it"
          cancelLabel="Keep separate"
          tone="primary"
          onConfirm={account.acceptGuestWork}
          onCancel={account.keepGuestWorkSeparate}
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
        linkSolved={linkSolved}
        onLinkSolvedChange={setLinkSolved}
        resourceCount={resources.length}
        account={
          auth.enabled ? (
            <AccountPanel
              user={auth.user}
              status={account.cloud.status}
              lastSyncedAt={account.cloud.lastSyncedAt}
              onSignIn={() => setAuthOpen(true)}
              onSignOut={account.signOut}
              onSyncNow={account.cloud.syncNow}
            />
          ) : null
        }
      />

      {problemUid ? (
        openProblem ? (
          <WorkspacePage
            key={`${userId ?? 'guest'}:${openProblem.uid}`}
            problem={openProblem}
            alsoIn={otherSheetsOf(openProblem)}
            onBack={closeProblem}
            onToggleDone={toggleDone}
            onNotesChange={updateNote}
            onContentChange={setWritten}
            onOpenMenu={() => setSidebarOpen(true)}
            theme={theme}
            onToggleTheme={toggleTheme}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
            <h1 className="font-display text-xl font-bold text-strong">Problem not found</h1>
            <p className="text-sm text-muted">
              This link points to a problem that is not in any sheet.
            </p>
            <button
              type="button"
              onClick={() => goToSheet(activeSheet)}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Back to the list
            </button>
          </div>
        )
      ) : activeSheet === RESOURCES_VIEW ? (
        <ResourcesView
          resources={resources}
          onAdd={addResource}
          onUpdate={updateResource}
          onRemove={removeResource}
          onOpenMenu={() => setSidebarOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
          showToast={showToast}
        />
      ) : activeSheet === COMMON_VIEW ? (
        <CommonProblemsView
          items={COMMON_ITEMS}
          problemsByUid={problemsByUid}
          writtenUids={writtenUids}
          onSetGroupDone={setGroupDone}
          onOpenProblem={handleOpenProblem}
          onOpenMenu={() => setSidebarOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
          linkSolved={linkSolved}
          onLinkSolvedChange={setLinkSolved}
        />
      ) : (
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
                writtenUids={writtenUids}
                onToggleDone={toggleDone}
                onOpenProblem={handleOpenProblem}
              />
            ) : (
              <ProblemTable
                problems={tableProblems}
                showSheet={activeSheet === ALL_SHEETS}
                sortConfig={sortConfig}
                onSort={handleSort}
                writtenUids={writtenUids}
                onToggleDone={toggleDone}
                onOpenProblem={handleOpenProblem}
              />
            )}
          </main>
        </div>
      )}
    </div>
  );
}
