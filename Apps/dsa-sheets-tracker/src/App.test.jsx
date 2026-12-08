// Component integration tests. The problem bank is replaced with a small fixture so
// tests are fast and deterministic; the real dataset is validated in
// src/data/problemsData.test.js.
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from './App.jsx';
import { INITIAL_PROBLEMS } from './data/problemsData.js';
import { STORAGE_KEY } from './lib/progress.js';
import { loadWorkspace, saveWorkspace } from './lib/workspaceStore.js';
import { emptyWorkspace, updateApproach } from './lib/workspace.js';

// CodeMirror needs real layout APIs that jsdom lacks; a textarea stands in for it here.
vi.mock('./components/workspace/CodeEditor.jsx', () => ({
  default: ({ value, onChange, label }) => (
    <textarea aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
  )
}));

vi.mock('./data/problemsData.js', () => {
  const SHARED_URL = 'https://leetcode.com/problems/shared-problem/';
  const make = (sheet, prefix, id, day, topic, difficulty, url) => ({
    uid: `${prefix}-${id}`,
    id,
    sheet,
    day,
    topic,
    title: `${prefix} problem ${id}`,
    difficulty,
    url: url ?? `https://example.com/${prefix}/${id}`,
    done: false,
    notes: ''
  });
  return {
    INITIAL_PROBLEMS: [
      make('LeetCode 150', 'lc150', 1, 1, 'Arrays', 'Easy'),
      make('LeetCode 150', 'lc150', 2, 1, 'Arrays', 'Medium', SHARED_URL),
      make('LeetCode 150', 'lc150', 3, 3, 'Hashing', 'Hard'),
      make('Striver SDE Sheet', 'striver', 1, 1, 'Arrays', 'Medium'),
      make('Love Babbar 450', 'babbar', 1, 1, 'Strings', 'Easy'),
      make('Striver A2Z Sheet', 'a2z', 1, 1, 'Learn the basics', 'Easy'),
      // The same problem as "lc150 problem 2" (same link), listed in another sheet.
      make('NeetCode 150', 'neetcode', 1, 1, 'Arrays', 'Medium', SHARED_URL)
    ]
  };
});

const firstProblem = INITIAL_PROBLEMS[0];
// Screen-reader progress text on the sidebar's "All sheets" link.
const solvedLabel = (n) => `${n} of ${INITIAL_PROBLEMS.length} solved`;

describe('App', () => {
  it('renders the combined view with counts derived from the data', () => {
    render(<App />);
    expect(screen.getByText(solvedLabel(0))).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('All sheets');
    const facts = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(facts).toContain(`${INITIAL_PROBLEMS.length} problems`);
  });

  it('marks a problem solved and persists it', () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Expand LeetCode 150 Day 1'));
    // The "Next up" card has a Done button with the same label; pick the row toggle.
    const toggle = screen
      .getAllByLabelText(`Mark "${firstProblem.title}" as solved`)
      .find((el) => el.hasAttribute('aria-pressed'));
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(solvedLabel(1))).toBeInTheDocument();

    // Hiding the tab flushes the debounced save immediately.
    act(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });

    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    expect(saved[firstProblem.uid]).toMatchObject({ done: true, notes: '' });
    expect(saved[firstProblem.uid].t).toBeGreaterThan(0);
  });

  it('restores progress saved by a previous session', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ [firstProblem.uid]: { done: true, notes: '' } })
    );
    render(<App />);
    expect(screen.getByText(solvedLabel(1))).toBeInTheDocument();
  });

  it('filters by search and shows an empty state', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Search problems'), {
      target: { value: 'zzzz-no-match' }
    });
    expect(screen.getByText('No matching problems found')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Reset Filters'));
    expect(screen.queryByText('No matching problems found')).not.toBeInTheDocument();
  });

  it('asks for confirmation before resetting, and Escape cancels', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ [firstProblem.uid]: { done: true, notes: '' } })
    );
    render(<App />);
    fireEvent.click(screen.getByLabelText('Reset all progress'));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Reset all progress?');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(solvedLabel(1))).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Reset all progress'));
    fireEvent.click(screen.getByText('Reset everything'));
    expect(screen.getByText(solvedLabel(0))).toBeInTheDocument();
    // Cleared entries are kept as tombstones (so a reset can sync), but nothing is solved.
    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
      expect(Object.values(stored).every((e) => !e.done && !e.notes)).toBe(true);
    });
  });

  it('opens the random problem modal and marks the pick solved', () => {
    // Pick the first unsolved problem, which has no copies in other sheets.
    vi.spyOn(Math, 'random').mockReturnValue(0);
    render(<App />);
    fireEvent.click(screen.getByTitle('Pick a random unsolved problem'));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAccessibleName('Random practice pick');
    fireEvent.click(within(dialog).getByText('Mark Solved'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(solvedLabel(1))).toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it('ticks a problem in every sheet that has it, unless that is switched off', async () => {
    const shared = 'lc150 problem 2';
    render(<App />);
    fireEvent.click(screen.getByLabelText('Expand LeetCode 150 Day 1'));
    const toggle = () =>
      screen
        .getAllByLabelText(new RegExp(`Mark "${shared}" as`))
        .find((el) => el.hasAttribute('aria-pressed'));

    fireEvent.click(toggle());
    expect(screen.getByText(solvedLabel(2))).toBeInTheDocument();
    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
      expect(stored['lc150-2'].done && stored['neetcode-1'].done).toBe(true);
    });

    fireEvent.click(toggle());
    expect(screen.getByText(solvedLabel(0))).toBeInTheDocument();

    fireEvent.click(screen.getByRole('switch', { name: 'Solved in every sheet' }));
    expect(localStorage.getItem('dsa_link_solved')).toBe('0');
    fireEvent.click(toggle());
    expect(screen.getByText(solvedLabel(1))).toBeInTheDocument();
  });

  it('lists problems shared by several sheets and ticks every copy', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('link', { name: 'Common problems' }));
    expect(window.location.hash).toBe('#/common');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Common problems');

    const list = screen.getByRole('list', { name: 'Common problems' });
    const rows = within(list).getAllByRole('listitem');
    expect(within(list).getByText('lc150 problem 2')).toBeInTheDocument();
    expect(within(list).queryByText('a2z problem 1')).not.toBeInTheDocument();
    expect(rows[0]).toHaveTextContent('×2');

    fireEvent.click(within(list).getByLabelText('Mark "lc150 problem 2" as solved'));
    expect(screen.getByText(solvedLabel(2))).toBeInTheDocument();
    expect(within(list).getByLabelText('Mark "lc150 problem 2" as unsolved')).toBeInTheDocument();
  });

  describe('resources', () => {
    const addLink = (url, title = '') => {
      const form = screen.getByRole('form', { name: 'Add a link' });
      fireEvent.change(within(form).getByLabelText('Link'), { target: { value: url } });
      fireEvent.change(within(form).getByLabelText('Title (optional)'), {
        target: { value: title }
      });
      fireEvent.click(within(form).getByRole('button', { name: 'Add link' }));
    };

    it('opens from the sidebar, saves links by category and remembers them', () => {
      const { unmount } = render(<App />);
      fireEvent.click(screen.getByRole('link', { name: /^Resources/ }));
      expect(window.location.hash).toBe('#/resources');
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Resources');
      expect(screen.getByText('No saved links yet')).toBeInTheDocument();

      addLink('leetcode.com');
      addLink('https://example.com/notes/Graph_Theory.pdf');
      addLink('youtube.com/watch?v=abc', 'DP playlist');

      const platforms = screen.getByRole('list', { name: 'Platforms' });
      const link = within(platforms).getByRole('link', { name: /leetcode\.com/ });
      expect(link).toHaveAttribute('href', 'https://leetcode.com/');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(
        within(screen.getByRole('list', { name: 'PDFs & notes' })).getByText('Graph Theory')
      ).toBeInTheDocument();
      expect(
        within(screen.getByRole('list', { name: 'Videos' })).getByText('DP playlist')
      ).toBeInTheDocument();
      expect(screen.getByText('3 saved links')).toBeInTheDocument();

      unmount();
      window.location.hash = '#/resources';
      render(<App />);
      expect(screen.getByText('DP playlist')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /^Resources 3 saved links/ })).toBeInTheDocument();
    });

    it('refuses unsafe or duplicate links with a message', () => {
      window.location.hash = '#/resources';
      render(<App />);
      addLink('javascript:alert(1)');
      expect(screen.getByRole('alert')).toHaveTextContent(/http/);
      expect(screen.getByText('No saved links yet')).toBeInTheDocument();

      addLink('https://leetcode.com/', 'LC');
      addLink('leetcode.com');
      expect(screen.getByRole('alert')).toHaveTextContent('Already saved as “LC”');
    });

    it('edits, filters and deletes links', () => {
      window.location.hash = '#/resources';
      render(<App />);
      addLink('codeforces.com', 'CF');
      addLink('youtube.com/watch?v=1', 'Video one');

      fireEvent.click(screen.getByRole('button', { name: 'Edit CF' }));
      const dialog = screen.getByRole('dialog', { name: 'Edit link' });
      fireEvent.change(within(dialog).getByLabelText('Title'), { target: { value: 'Codeforces' } });
      fireEvent.change(within(dialog).getByLabelText('Note (optional)'), {
        target: { value: 'Div 2 practice' }
      });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByText('Div 2 practice')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /^Videos/ }));
      expect(screen.queryByText('Codeforces')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /^All/ }));
      fireEvent.change(screen.getByLabelText('Search links'), { target: { value: 'div 2' } });
      expect(screen.getByText('Codeforces')).toBeInTheDocument();
      expect(screen.queryByText('Video one')).not.toBeInTheDocument();
      fireEvent.change(screen.getByLabelText('Search links'), { target: { value: '' } });

      fireEvent.click(screen.getByRole('button', { name: 'Delete Codeforces' }));
      fireEvent.click(
        within(screen.getByRole('dialog', { name: 'Delete this link?' })).getByRole('button', {
          name: 'Delete'
        })
      );
      expect(screen.queryByText('Codeforces')).not.toBeInTheDocument();
      expect(screen.getByText('1 saved link')).toBeInTheDocument();
    });

    it('restores links from a backup file without duplicating saved ones', async () => {
      window.location.hash = '#/resources';
      render(<App />);
      addLink('leetcode.com', 'Mine');
      const backup = {
        version: 5,
        progress: { [firstProblem.uid]: { done: true, notes: '', t: 1 } },
        resources: [
          { id: 'r1', url: 'https://leetcode.com/', title: 'Dup', category: 'platform', t: 1 },
          {
            id: 'r2',
            url: 'https://cses.fi/problemset/',
            title: 'CSES',
            category: 'platform',
            t: 2
          },
          { id: 'r3', url: 'javascript:alert(1)', title: 'Evil', category: 'other', t: 3 }
        ]
      };
      const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' });
      // jsdom's File has no text(); the browser's does.
      file.text = () => Promise.resolve(JSON.stringify(backup));
      fireEvent.change(screen.getByTestId('import-input'), { target: { files: [file] } });

      expect(await screen.findByText('CSES')).toBeInTheDocument();
      expect(screen.getByText('Mine')).toBeInTheDocument();
      expect(screen.queryByText('Dup')).not.toBeInTheDocument();
      expect(screen.queryByText('Evil')).not.toBeInTheDocument();
      expect(screen.getByText(/and 1 saved link/)).toBeInTheDocument();
    });
  });

  it('starts every day/step collapsed and expands them on click', () => {
    render(<App />);
    for (const name of [
      'lc150 problem 2',
      'striver problem 1',
      'babbar problem 1',
      'a2z problem 1'
    ]) {
      expect(screen.queryByText(name)).not.toBeInTheDocument();
    }
    expect(screen.getByLabelText('Expand LeetCode 150 Day 1')).toBeInTheDocument();
    expect(screen.getByLabelText('Expand Love Babbar 450 Topic 1')).toBeInTheDocument();

    const toggle = screen.getByLabelText('Expand Striver A2Z Sheet Step 1');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(screen.getByText('a2z problem 1')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Collapse Striver A2Z Sheet Step 1'));
    expect(screen.queryByText('a2z problem 1')).not.toBeInTheDocument();
  });

  it('shows matching problems while searching even though sections start collapsed', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Search problems'), {
      target: { value: 'a2z problem' }
    });
    expect(screen.getByText('a2z problem 1')).toBeInTheDocument();
  });

  it('navigates to a sheet page from the sidebar and updates the URL', () => {
    render(<App />);
    const sidebar = screen.getByRole('navigation', { name: 'Sheets' });
    fireEvent.click(within(sidebar).getByText('Striver A2Z'));
    expect(window.location.hash).toBe('#/a2z');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Striver A2Z Sheet');
    expect(screen.getByLabelText('Expand Striver A2Z Sheet Step 1')).toBeInTheDocument();
    expect(screen.queryByLabelText('Expand LeetCode 150 Day 1')).not.toBeInTheDocument();
  });

  it('opens the sheet named in the URL on load', () => {
    window.location.hash = '#/leetcode-150';
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('LeetCode 150 Roadmap');
  });

  it('toggles between light and dark themes and remembers the choice', () => {
    render(<App />);
    const html = document.documentElement;
    const startedDark = html.classList.contains('dark');
    fireEvent.click(screen.getByLabelText(/Switch to (light|dark) theme/));
    expect(html.classList.contains('dark')).toBe(!startedDark);
    expect(localStorage.getItem('dsa_theme')).toBe(startedDark ? 'light' : 'dark');
  });

  it('expands and collapses every section at once', () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Expand all'));
    expect(screen.getByText('a2z problem 1')).toBeInTheDocument();
    expect(screen.getByText('lc150 problem 3')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Collapse all'));
    expect(screen.queryByText('a2z problem 1')).not.toBeInTheDocument();
  });

  it('filters by topic from the dropdown beside the search box', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Filter by topic'), { target: { value: 'Hashing' } });
    // Scope to the list: the "Next up" card always shows the sheet's first unsolved problem.
    const list = screen.getByRole('region', { name: 'Problems grouped by section' });
    expect(within(list).getByText('lc150 problem 3')).toBeInTheDocument();
    expect(within(list).queryByText('lc150 problem 1')).not.toBeInTheDocument();
  });

  it('shows the compact header with sheet title, facts and actions', () => {
    window.location.hash = '#/a2z';
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Striver A2Z Sheet');
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent(
      'Sheets/Striver A2Z'
    );
    expect(screen.getByTitle('Download a JSON backup of your progress')).toBeInTheDocument();
  });

  describe('solution workspace', () => {
    const openFromList = async () => {
      render(<App />);
      fireEvent.click(screen.getByLabelText('Expand LeetCode 150 Day 1'));
      fireEvent.click(screen.getByLabelText('Open workspace for "lc150 problem 1"'));
      return screen.findByLabelText('Idea');
    };

    const drawLine = (canvas, from, to) => {
      // jsdom has no layout; give the canvas a 1000×700 box so page coordinates map 1:1.
      canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 700 });
      fireEvent.pointerDown(canvas, {
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        buttons: 1,
        clientX: from[0],
        clientY: from[1]
      });
      fireEvent.pointerMove(canvas, {
        pointerId: 1,
        pointerType: 'mouse',
        buttons: 1,
        clientX: to[0],
        clientY: to[1]
      });
      fireEvent.pointerUp(canvas, {
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        clientX: to[0],
        clientY: to[1]
      });
    };

    it('keeps the problem name as a link to the practice site', () => {
      render(<App />);
      fireEvent.click(screen.getByLabelText('Expand LeetCode 150 Day 1'));
      const list = screen.getByRole('region', { name: 'Problems grouped by section' });
      const link = within(list).getByText('lc150 problem 1').closest('a');
      expect(link).toHaveAttribute('href', 'https://example.com/lc150/1');
      expect(link).toHaveAttribute('target', '_blank');
      expect(within(list).queryByPlaceholderText(/Approach, time\/space/)).not.toBeInTheDocument();
    });

    it('opens from the workspace button, auto-saves, and returns to the list', async () => {
      const idea = await openFromList();
      expect(window.location.hash).toBe('#/p/lc150-1');
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('lc150 problem 1');
      expect(screen.getByRole('tab', { name: /Optimal/ })).toHaveAttribute('aria-selected', 'true');

      fireEvent.change(idea, { target: { value: 'use a hash set' } });
      fireEvent.change(screen.getByPlaceholderText('e.g. O(n log n)'), {
        target: { value: 'O(n)' }
      });
      await waitFor(async () => {
        const ws = await loadWorkspace('lc150-1');
        expect(ws.approaches.optimal).toMatchObject({ idea: 'use a hash set', time: 'O(n)' });
      });

      fireEvent.click(screen.getByLabelText('Back to LeetCode 150'));
      await waitFor(() =>
        expect(screen.queryByRole('tablist', { name: 'Approach' })).not.toBeInTheDocument()
      );
      // Came back to the same list, with the section still expanded.
      expect(screen.getByLabelText('Collapse LeetCode 150 Day 1')).toBeInTheDocument();
    });

    it('loads saved work on a direct link and opens the most advanced approach', async () => {
      await saveWorkspace(
        'lc150-2',
        updateApproach(emptyWorkspace(), 'better', 'idea', 'sort then scan')
      );
      window.location.hash = '#/p/lc150-2';
      render(<App />);
      expect(await screen.findByDisplayValue('sort then scan')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /Better/ })).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('tab', { name: /Better/ })).toHaveTextContent('(written)');
      expect(screen.getByRole('tab', { name: /Brute/ })).toHaveTextContent('(empty)');
    });

    it('switches approaches with tabs and edits code per approach', async () => {
      await openFromList();
      fireEvent.click(screen.getByRole('tab', { name: /Brute/ }));
      const code = await screen.findByLabelText('Code for the brute force approach');
      fireEvent.change(code, { target: { value: 'for i, for j' } });
      expect(screen.getByRole('tab', { name: /Brute/ })).toHaveTextContent('(written)');
      fireEvent.click(screen.getByRole('tab', { name: /Optimal/ }));
      expect(await screen.findByLabelText('Code for the optimal approach')).toHaveValue('');
    });

    it('marks the problem solved from the workspace', async () => {
      await openFromList();
      fireEvent.click(screen.getByRole('button', { name: 'Mark solved' }));
      expect(screen.getByRole('button', { name: 'Solved' })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
      expect(screen.getByText(solvedLabel(1))).toBeInTheDocument();
    });

    it('shows a not-found page for unknown problem links', () => {
      window.location.hash = '#/p/does-not-exist';
      render(<App />);
      expect(screen.getByRole('heading', { name: 'Problem not found' })).toBeInTheDocument();
    });

    it('edits the problem notes from the workspace and fills the list button', async () => {
      await openFromList();
      fireEvent.change(screen.getByRole('textbox', { name: 'Notes' }), {
        target: { value: 'watch duplicates' }
      });
      fireEvent.click(screen.getByLabelText('Back to LeetCode 150'));
      await waitFor(() =>
        expect(
          screen.getByLabelText('Open workspace for "lc150 problem 1" (has saved work)')
        ).toBeInTheDocument()
      );
      fireEvent.change(screen.getByLabelText('Search problems'), {
        target: { value: 'duplicates' }
      });
      const list = screen.getByRole('region', { name: 'Problems grouped by section' });
      expect(within(list).getByText('lc150 problem 1')).toBeInTheDocument();
    });

    it('draws on the sketch pad, undoes, redoes and saves the drawing', async () => {
      await openFromList();
      const canvas = screen.getByRole('img', { name: /Sketch, 0 strokes/ });
      drawLine(canvas, [100, 100], [300, 200]);
      expect(screen.getByRole('img', { name: /, 1 stroke\./ })).toBeInTheDocument();

      fireEvent.click(screen.getByLabelText('Undo'));
      expect(screen.getByRole('img', { name: /0 strokes/ })).toBeInTheDocument();
      fireEvent.click(screen.getByLabelText('Redo'));
      expect(screen.getByRole('img', { name: /, 1 stroke\./ })).toBeInTheDocument();

      await waitFor(async () => {
        const ws = await loadWorkspace('lc150-1');
        expect(ws.sketch.strokes).toHaveLength(1);
        expect(ws.sketch.strokes[0].points[0]).toEqual([100, 100, 0.5]);
      });
    });

    it('erases strokes and supports keyboard shortcuts on endless paper', async () => {
      await openFromList();
      const canvas = screen.getByRole('img', { name: /Sketch, 0 strokes/ });
      drawLine(canvas, [100, 100], [300, 100]);

      fireEvent.keyDown(document, { key: 'e' });
      expect(screen.getByLabelText('Eraser')).toHaveAttribute('aria-pressed', 'true');
      drawLine(canvas, [200, 102], [200, 103]);
      expect(screen.getByRole('img', { name: /0 strokes/ })).toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'p' });
      expect(screen.getByLabelText('Pen')).toHaveAttribute('aria-pressed', 'true');

      // Endless paper: drawing anywhere just works, no pages to manage.
      drawLine(canvas, [100, 650], [400, 690]);
      expect(screen.getByRole('img', { name: /, 1 stroke\./ })).toBeInTheDocument();
      expect(screen.queryByLabelText('Add page')).not.toBeInTheDocument();
      expect(screen.getByLabelText('Scroll to start')).toBeInTheDocument();
    });

    it('opens focus mode with F and leaves it with Esc before leaving the workspace', async () => {
      await openFromList();
      fireEvent.keyDown(document, { key: 'f' });
      expect(screen.getByLabelText('Exit focus mode')).toBeInTheDocument();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.getByLabelText('Focus mode')).toBeInTheDocument();
      expect(screen.getByRole('tablist', { name: 'Approach' })).toBeInTheDocument();
    });

    it('types text on the sheet with the text tool, edits, erases and saves it', async () => {
      await openFromList();
      const canvas = screen.getByRole('img', { name: /Sketch, 0 strokes/ });
      canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 700 });
      const click = (x, y) => {
        fireEvent.pointerDown(canvas, {
          pointerId: 1,
          pointerType: 'mouse',
          button: 0,
          buttons: 1,
          clientX: x,
          clientY: y
        });
        fireEvent.pointerUp(canvas, {
          pointerId: 1,
          pointerType: 'mouse',
          button: 0,
          clientX: x,
          clientY: y
        });
      };

      fireEvent.keyDown(document, { key: 't' });
      expect(screen.getByLabelText('Text')).toHaveAttribute('aria-pressed', 'true');
      fireEvent.click(screen.getByLabelText('Teal colour'));

      click(200, 150);
      const editor = screen.getByLabelText('Text on the sketch (Esc to finish)');
      fireEvent.change(editor, { target: { value: 'i → j' } });
      fireEvent.keyDown(editor, { key: 'Escape' });
      // Esc finishes the text box; it does not leave the workspace.
      expect(screen.queryByLabelText('Text on the sketch (Esc to finish)')).not.toBeInTheDocument();
      expect(screen.getByRole('tablist', { name: 'Approach' })).toBeInTheDocument();
      expect(canvas).toHaveAccessibleName(/0 strokes, 1 text box\./);

      // Clicking the text again edits it.
      click(205, 150);
      expect(screen.getByLabelText('Text on the sketch (Esc to finish)')).toHaveValue('i → j');
      fireEvent.keyDown(screen.getByLabelText('Text on the sketch (Esc to finish)'), {
        key: 'Escape'
      });

      await waitFor(async () => {
        const ws = await loadWorkspace('lc150-1');
        expect(ws.sketch.texts).toHaveLength(1);
        expect(ws.sketch.texts[0]).toMatchObject({ text: 'i → j', color: 'teal' });
      });

      // The eraser removes the whole text box; undo brings it back.
      fireEvent.keyDown(document, { key: 'e' });
      click(205, 150);
      expect(canvas).toHaveAccessibleName(/Sketch, 0 strokes\./);
      fireEvent.click(screen.getByLabelText('Undo'));
      expect(canvas).toHaveAccessibleName(/1 text box/);
    });

    it('offers nine colours with number-key shortcuts', async () => {
      await openFromList();
      const colours = within(screen.getByRole('group', { name: 'Colour' })).getAllByRole('button');
      expect(colours).toHaveLength(9);
      fireEvent.keyDown(document, { key: '9' });
      expect(screen.getByLabelText('Yellow colour')).toHaveAttribute('aria-pressed', 'true');
    });

    it('filters the list to problems with saved work', async () => {
      await openFromList();
      fireEvent.change(screen.getByRole('textbox', { name: 'Notes' }), {
        target: { value: 'two pointers' }
      });
      fireEvent.click(screen.getByLabelText('Back to LeetCode 150'));
      await waitFor(() =>
        expect(screen.queryByRole('tablist', { name: 'Approach' })).not.toBeInTheDocument()
      );
      fireEvent.click(screen.getByRole('button', { name: 'Has work' }));
      const list = screen.getByRole('region', { name: 'Problems grouped by section' });
      expect(within(list).getByText('lc150 problem 1')).toBeInTheDocument();
      expect(within(list).queryByText('lc150 problem 2')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Has work' })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
    });
  });
});
