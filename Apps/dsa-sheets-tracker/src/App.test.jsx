// Component integration tests. The problem bank is replaced with a small fixture so
// tests are fast and deterministic; the real dataset is validated in
// src/data/problemsData.test.js.
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import App from './App.jsx';
import { INITIAL_PROBLEMS } from './data/problemsData.js';
import { STORAGE_KEY } from './lib/progress.js';

vi.mock('./data/problemsData.js', () => {
  const make = (sheet, prefix, id, day, topic, difficulty) => ({
    uid: `${prefix}-${id}`,
    id,
    sheet,
    day,
    topic,
    title: `${prefix} problem ${id}`,
    difficulty,
    url: `https://example.com/${prefix}/${id}`,
    done: false,
    notes: ''
  });
  return {
    INITIAL_PROBLEMS: [
      make('LeetCode 150', 'lc150', 1, 1, 'Arrays', 'Easy'),
      make('LeetCode 150', 'lc150', 2, 1, 'Arrays', 'Medium'),
      make('LeetCode 150', 'lc150', 3, 3, 'Hashing', 'Hard'),
      make('Striver SDE Sheet', 'striver', 1, 1, 'Arrays', 'Medium'),
      make('Love Babbar 450', 'babbar', 1, 1, 'Strings', 'Easy'),
      make('Striver A2Z Sheet', 'a2z', 1, 1, 'Learn the basics', 'Easy')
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
    expect(saved).toEqual({ [firstProblem.uid]: { done: true, notes: '' } });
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

  it('asks for confirmation before resetting, and Escape cancels', () => {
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
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('opens the random problem modal and marks the pick solved', () => {
    render(<App />);
    fireEvent.click(screen.getByTitle('Pick a random unsolved problem'));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAccessibleName('Random practice pick');
    fireEvent.click(within(dialog).getByText('Mark Solved'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(solvedLabel(1))).toBeInTheDocument();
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
});
