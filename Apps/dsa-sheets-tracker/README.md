# DSA Sheets Tracker

A React + Vite + Tailwind CSS dashboard for tracking progress across four popular DSA sheets:

| Sheet                             | Problems | Structure                                    |
| --------------------------------- | -------: | -------------------------------------------- |
| LeetCode 150 Roadmap              |      150 | 89-day plan (77 problem days + 12 rest days) |
| Striver SDE Sheet                 |      191 | 27 days                                      |
| Love Babbar 450 DSA Cracker Sheet |      447 | 15 topics                                    |
| Striver A2Z DSA Sheet             |      455 | 18 steps, 61 sub-steps                       |

1,243 problems in total. Duplicates across and within sheets are kept and tracked independently (one `uid` per sheet entry). All counts shown in the UI are computed from the data, so they stay accurate when the data changes.

## Features

- Sidebar app: every sheet in the sidebar with live progress; each sheet has its own page and link (`#/a2z`, `#/leetcode-150`, `#/striver-sde`, `#/love-babbar-450`)
- Light and dark themes: follows your system setting until you pick one with the toggle, then remembers it
- Per-sheet header, overall progress ring, difficulty split and a "Next up" problem
- Collapsible days/steps/topics with progress bars (A2Z lectures shown as sub-headings), plus Expand all / Collapse all
- Sortable flat-table view; search, topic, difficulty and status filters
- Per-problem notes, random unsolved problem picker, practice platform labels
- JSON backup/restore and CSV export
- Progress is saved in the browser's `localStorage`; no account or server needed
- Responsive: the sidebar becomes a slide-out menu on small screens

## Getting started

Requires Node.js 20+.

```bash
cd Apps/dsa-sheets-tracker
npm install
npm run dev        # http://localhost:5173
```

## Scripts

| Command           | What it does                                       |
| ----------------- | -------------------------------------------------- |
| `npm run dev`     | Start the dev server                               |
| `npm run build`   | Production build into `dist/`                      |
| `npm run preview` | Serve the production build locally                 |
| `npm run lint`    | ESLint (`lint:fix` to auto-fix)                    |
| `npm run format`  | Prettier (`format:check` to verify only)           |
| `npm test`        | Run the test suite once (`test:watch` for watch)   |
| `npm run check`   | Lint + format check + tests + build (what CI runs) |

## Project structure

```
src/
  App.jsx               # Top-level state and composition
  components/           # Presentational components (Sidebar, TopBar, GroupedView, ...)
  hooks/
    useProgress.js      # Problem state + debounced localStorage persistence
    useSheetRoute.js    # Active sheet <-> URL hash
    useTheme.js         # Light/dark theme (system default, remembered choice)
    useToast.js
  lib/
    progress.js         # Storage format, migration, import normalisation
    selectors.js        # Pure filtering / sorting / grouping / stats
    exporters.js        # JSON + CSV export
    platform.js         # Problem URL -> platform name (LeetCode, GFG, ...)
  constants/sheets.js   # Sheet config and derived counts
  data/problemsData.js  # The problem bank (combines all sheets)
  data/a2zProblems.js   # Striver A2Z sheet (generated, see below)
scripts/
  import-a2z.mjs        # Regenerates the A2Z data from its public source
```

Business logic lives in `src/lib` as pure functions with unit tests; components stay presentational.

## Theming

Colours are CSS variables defined in `src/index.css` (one set for light, one under `.dark`) and exposed to Tailwind as semantic colours in `tailwind.config.js` (`bg-surface`, `text-strong`, `border-line`, `text-easy`, …). Components use only these, so a single class list works in both themes. A small inline script in `index.html` applies the saved theme before first paint to avoid a flash.

## Data and storage

- **Editing the problem bank:** add or change entries in `src/data/problemsData.js`. Every entry needs a unique, stable `uid` — progress is keyed by it. `src/data/problemsData.test.js` validates uids, sheets, difficulties and URLs.
- **Updating the A2Z sheet:** run `npm run import:a2z`. It downloads the public sheet from hynts.in, decodes it, and rewrites `src/data/a2zProblems.js`. Review the diff before committing. Uids come from the source's stable ids, so saved progress keeps matching even if problems are reordered.
- **What's stored:** only user state, as `{ [uid]: { done, notes } }` under the `dsa_progress_v3` key. Problem details always come from the data file, so adding/removing problems never wipes progress. Data from the older v2 format is migrated automatically on first load.
- **Backups:** _Export JSON_ produces `{ app, version, exportedAt, progress }`. _Import_ accepts that format as well as older full-list exports.

## Deployment

`npm run build` outputs a static site in `dist/` that can be hosted on any static host (Vercel, Netlify, GitHub Pages, Cloudflare Pages). For GitHub Pages under a sub-path, set `base` in `vite.config.js`.

## CI

`.github/workflows/dsa-sheets-tracker.yml` (at the monorepo root) runs lint, format check, tests and build on pushes to `main` and pull requests that touch `Apps/dsa-sheets-tracker/`.
