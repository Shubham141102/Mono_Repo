# DSA Sheets Tracker

A React + Vite + Tailwind CSS dashboard for tracking progress across nine popular DSA sheets:

| Sheet                             | Problems | Structure                                    |
| --------------------------------- | -------: | -------------------------------------------- |
| Striver A2Z DSA Sheet             |      455 | 18 steps, 61 lectures                        |
| NeetCode 150                      |      150 | 18 topics                                    |
| LeetCode 150 Roadmap              |      150 | 89-day plan (77 problem days + 12 rest days) |
| Striver SDE Sheet                 |      191 | 27 days                                      |
| Love Babbar 450 DSA Cracker Sheet |      447 | 15 topics                                    |
| Shradha Khapra (Apna College)     |      403 | 17 topics                                    |
| Rohit Negi (Coder Army)           |      726 | 17 topics                                    |
| Arsh Goyal                        |      287 | 16 topics                                    |
| Fraz                              |      279 | 16 topics                                    |

3,088 problems in total. Duplicates across and within sheets are kept and tracked independently (one `uid` per sheet entry). All counts shown in the UI are computed from the data, so they stay accurate when the data changes.

## Features

- Sidebar app: every sheet in the sidebar with live progress; each sheet has its own page and link (`#/a2z`, `#/neetcode-150`, `#/leetcode-150`, `#/striver-sde`, `#/love-babbar-450`, `#/shradha-khapra`, `#/rohit-negi`, `#/arsh-goyal`, `#/fraz`)
- Light and dark themes: follows your system setting until you pick one with the toggle, then remembers it
- Per-sheet header, overall progress ring, difficulty split and a "Next up" problem
- Collapsible days/steps/topics with progress bars (A2Z lectures shown as sub-headings), plus Expand all / Collapse all
- Sortable flat-table view; search, topic, difficulty and status filters, plus **Has work** (only problems with notes, a sketch or a written solution)
- Problem names link to the practice site (LeetCode, GFG, …); the workspace button next to the difficulty opens your **workspace** for that problem (filled when it has saved work)
- **Workspace** (`#/p/<uid>`): a pen-friendly **sketch pad** on the left and **Notes** plus **Brute / Better / Optimal** approaches on the right (idea, syntax-highlighted code in C++/Java/Python/JavaScript, time and space complexity). Auto-saves as you work
- **Sketch pad:** pressure-sensitive ink (pen tablets), highlighter, **text tool** (click to type labels like `arr[i]` or `T(n) = 2T(n/2) + n`; click to edit, drag to move), stroke eraser that also removes text (and the pen's eraser end / side button), 9 colours (ink, blue, red, green, orange, purple, teal, pink, yellow — each with a light- and dark-mode shade), 3 sizes, undo/redo, **endless paper** that grows to the right and downward (wheel scrolls down, Shift+wheel or a touchpad scrolls sideways, or hold Space / the middle button and drag), dots/grid/blank paper, focus mode. Shortcuts: `P` pen · `H` highlighter · `T` text · `E` eraser · `1–9` colour · `[` `]` size · `Ctrl+Z` / `Ctrl+Y` · `Space`+drag scroll · `F` focus · `Esc` back
- **Common problems** (`#/common`): every problem that appears in 2+ sheets, ranked by how many sheets include it (filter to "in 6+ sheets", "in all 9", by difficulty or status), with chips showing which sheets list it and where you've solved it
- **Resources** (`#/resources`): save links you want at hand (practice platforms, PDFs of notes, videos, articles). Paste a link and it fills in a title and a category (Platforms, PDFs & notes, Videos, Articles, Other), which you can change; add a note, edit, delete, search and filter by category. Only `http(s)` links are accepted. Files on your computer can't be opened from a website, so share PDFs from Google Drive (or similar) and save that link. Links sync with your account and are included in backups
- **Solved in every sheet** (sidebar switch, on by default): solving a problem in one sheet ticks its copies in every other sheet, and unticking clears them all. Copies are matched by LeetCode/GFG link or title (`src/lib/crossSheet.js`); two different LeetCode problems are never merged, and entries within the same sheet never tick each other. Turning the switch off shows each sheet's own record again
- **Accounts (optional):** sign in with Google, GitHub or an email link to save everything to your account and sync it across devices; each user's data is private to them. Without signing in, everything works and stays in the browser
- Random unsolved problem picker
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
    useWorkspace.js     # One problem's workspace: load + debounced auto-save
    useAppRoute.js      # Hash routes: #/, #/<sheet>, #/p/<problem-uid>
    useAuth.js          # Supabase session, sign-in / sign-out
    useAccount.js       # Guest → account migration, sync start, safe sign-out
    useCloudSync.js     # Two-way sync of progress, workspaces and saved links
    useTheme.js         # Light/dark theme (system default, remembered choice)
    useToast.js
    useLinkSolved.js    # "Solved in every sheet" preference
    useResources.js     # Saved links (Resources page): state + localStorage
  lib/
    progress.js         # Storage format, migration, import normalisation
    selectors.js        # Pure filtering / sorting / grouping / stats
    exporters.js        # JSON + CSV export
    platform.js         # Problem URL -> platform name (LeetCode, GFG, ...)
    workspace.js        # Workspace data model (pure)
    sketch.js           # Sketch pad model: endless sheet of vector strokes + text boxes, colours, hit-testing
    workspaceStore.js   # Workspaces in IndexedDB (idb-keyval), one database per account
    supabaseClient.js   # Lazily loaded Supabase client (only when configured)
    cloud.js            # Database calls (progress, workspaces, resources)
    sync.js             # Pure merge / sync decisions
    crossSheet.js       # Matches the same problem across sheets (common problems, linked solving)
    resources.js        # Saved links: URL checks, title/category guesses, merge (pure)
  constants/sheets.js   # Sheet config and derived counts
  data/problemsData.js  # The problem bank (combines all sheets)
  data/*Problems.js     # Sheets imported from hynts.in (generated, see below)
  components/auth/      # Sign-in dialog, sidebar account panel
supabase/
  schema.sql            # Tables + row-level security for accounts and sync
scripts/
  import-hynts.mjs      # Regenerates the hynts.in sheets (A2Z, NeetCode, Shradha, Negi, Arsh, Fraz)
```

Business logic lives in `src/lib` as pure functions with unit tests; components stay presentational.

## Theming

Colours are CSS variables defined in `src/index.css` (one set for light, one under `.dark`) and exposed to Tailwind as semantic colours in `tailwind.config.js` (`bg-surface`, `text-strong`, `border-line`, `text-easy`, …). Components use only these, so a single class list works in both themes. A small inline script in `index.html` applies the saved theme before first paint to avoid a flash.

## Data and storage

- **Editing the problem bank:** add or change entries in `src/data/problemsData.js`. Every entry needs a unique, stable `uid` — progress is keyed by it. `src/data/problemsData.test.js` validates uids, sheets, difficulties and URLs.
- **Updating the imported sheets:** run `npm run import:sheets` (or `npm run import:sheets -- fraz` for one). It downloads each public sheet from hynts.in, decodes it and rewrites `src/data/<name>Problems.js`. Review the diff before committing. Uids come from the source's stable ids, so saved progress keeps matching even if problems are reordered.
- **What's stored:** only user state, as `{ [uid]: { done, notes } }` under the `dsa_progress_v3` key. Problem details always come from the data file, so adding/removing problems never wipes progress. Data from the older v2 format is migrated automatically on first load.
- **Solution workspaces** live in IndexedDB (database `dsa-sheets-tracker`, store `workspaces`), keyed by problem uid. Empty workspaces are not stored. Drawings are stored as vector strokes in page units, so they stay sharp at any size and are small; they still would not fit in localStorage.
- **Saved links** (Resources) are stored under `dsa_resources_v1` as `{ [id]: { id, url, title, category, note, createdAt, t } }`; deleted links are kept as tombstones so the deletion syncs.
- **Backups:** _Export_ produces `{ app, version: 5, exportedAt, progress, workspaces, resources }`. _Import_ accepts that format as well as v4 (no links), v3 (progress only) and older full-list exports; imported links whose address is already saved are skipped. _Reset progress_ also clears workspaces, but keeps saved links.

## Accounts and sync (Supabase)

Sign-in and sync are optional. With no configuration the app runs in **guest mode**
exactly as before: data stays in the browser. To let people sign in and keep their data:

1. **Create a project** at [supabase.com](https://supabase.com) (the free tier is enough).
2. **Create the tables:** Supabase → _SQL Editor_ → paste and run [`supabase/schema.sql`](supabase/schema.sql).
   It creates `progress`, `workspaces` and `resources` with **row-level security**, so each user
   can only read and write their own rows. The script is safe to run again: if you set up sync
   before the Resources page existed, run it once more to add the `resources` table. Until you
   do, saved links stay on each device and everything else keeps syncing.
3. **Allow your URLs:** _Authentication → URL Configuration_. Set _Site URL_ to your deployed
   site and add `http://localhost:5173` (and the deployed URL) to _Redirect URLs_.
4. **Turn on sign-in methods** under _Authentication → Providers_:
   - **Email** is on by default (magic links; no passwords).
   - **Google:** create an OAuth client in Google Cloud Console; authorised redirect URI
     `https://<your-project>.supabase.co/auth/v1/callback`. Paste its ID and secret into Supabase.
   - **GitHub:** _Settings → Developer settings → OAuth Apps_, same callback URL.
5. **Configure the app:** copy `.env.example` to `.env.local` and fill in the project URL and
   the **anon / publishable** key from _Project Settings → API_. Restart `npm run dev`.
   `VITE_AUTH_PROVIDERS` controls which buttons appear.

**Security:** the anon/publishable key is designed to be public; row-level security is what
protects the data. Never put the `service_role` / secret key in the app or in git.

**How sync works**

- Signed-in users get their own local copy (separate `localStorage` key and IndexedDB database),
  so people sharing a browser never see each other's data.
- Everything syncs in the background: on sign-in, when the tab regains focus, when the
  connection returns, every few minutes, and shortly after each change. It keeps working
  offline and catches up later.
- Conflicts are resolved per problem: the most recent change wins. Clearing a problem is
  recorded (as a "tombstone") so it clears on other devices too.
- The first time someone signs in on a browser that has guest work, they're asked whether to
  move it into their account (nothing already in the account is overwritten).
- Signing out uploads pending changes first.

## Deployment

`npm run build` outputs a static site in `dist/` that can be hosted on any static host (Vercel, Netlify, GitHub Pages, Cloudflare Pages). For GitHub Pages under a sub-path, set `base` in `vite.config.js`.

**Vercel (recommended for sharing with others):** import the `Mono_Repo` repository, set
_Root Directory_ to `Apps/dsa-sheets-tracker` (framework preset: Vite), and add the same
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_AUTH_PROVIDERS` environment variables.
Then add the Vercel URL to Supabase's _Site URL_ / _Redirect URLs_ (step 3 above).

## CI

`.github/workflows/dsa-sheets-tracker.yml` (at the monorepo root) runs lint, format check, tests and build on pushes to `main` and pull requests that touch `Apps/dsa-sheets-tracker/`.
