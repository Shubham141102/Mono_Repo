import { ALL_SHEETS, DIFFICULTIES, DIFFICULTY_STYLES, configFor } from '../constants/sheets.js';
import ProgressBar from './ProgressBar.jsx';

const RING_RADIUS = 34;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const CARD = 'rounded-2xl border border-line bg-surface p-5';
const CARD_LABEL = 'text-xs font-semibold uppercase tracking-wider text-muted';

function OverallCard({ stats, activeSheet }) {
  const offset = RING_CIRCUMFERENCE - (stats.percentage / 100) * RING_CIRCUMFERENCE;
  const unit = activeSheet === ALL_SHEETS ? 'sections' : configFor(activeSheet).sectionPlural;
  return (
    <div className={`${CARD} flex items-center gap-4`}>
      <svg
        width="84"
        height="84"
        viewBox="0 0 84 84"
        role="img"
        aria-label={`${stats.percentage.toFixed(1)}% complete`}
        className="flex-shrink-0"
      >
        <circle
          cx="42"
          cy="42"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="8"
          className="stroke-track"
        />
        <circle
          cx="42"
          cy="42"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={offset}
          transform="rotate(-90 42 42)"
          className="stroke-indigo-500 transition-all duration-500"
        />
        <text
          x="42"
          y="47"
          textAnchor="middle"
          className="fill-strong text-[15px] font-bold"
          aria-hidden="true"
        >
          {stats.percentage.toFixed(1)}%
        </text>
      </svg>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className={CARD_LABEL}>Overall</span>
        <span className="text-2xl font-bold text-strong">
          {stats.solved} <span className="text-sm font-medium text-muted">/ {stats.total}</span>
        </span>
        <span className="text-xs text-muted">
          {stats.total - stats.solved} to go · {stats.completedSections} of {stats.totalSections}{' '}
          {unit} done
        </span>
      </div>
    </div>
  );
}

function DifficultyCard({ diffStats }) {
  return (
    <div className={`${CARD} flex flex-col gap-2.5`}>
      <span className={CARD_LABEL}>By difficulty</span>
      {DIFFICULTIES.map((level) => {
        const d = diffStats[level];
        const pct = d.total > 0 ? (d.solved / d.total) * 100 : 0;
        return (
          <div key={level} className="flex flex-col gap-1.5">
            <div className="flex justify-between text-[13px]">
              <span className={`font-semibold ${DIFFICULTY_STYLES[level].text}`}>{level}</span>
              <span className="tabular-nums text-muted">
                {d.solved} / {d.total}
              </span>
            </div>
            <ProgressBar
              value={pct}
              label={`${level} problems solved`}
              barClass={DIFFICULTY_STYLES[level].bar}
            />
          </div>
        );
      })}
    </div>
  );
}

function NextUpCard({ problem, onMarkDone }) {
  return (
    <div className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-accent-line bg-accent-soft p-5">
      <span className="text-xs font-semibold uppercase tracking-wider text-accent">Next up</span>
      {problem ? (
        <>
          <div className="flex min-w-0 flex-col gap-1">
            <a
              href={problem.url}
              target="_blank"
              rel="noopener noreferrer"
              className="truncate text-[17px] font-bold text-strong hover:text-accent"
            >
              {problem.title}
            </a>
            <span className="truncate text-xs text-muted">
              {[configFor(problem.sheet).shortLabel, problem.subTopic, problem.difficulty]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
          <div className="flex gap-2">
            <a
              href={problem.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-[38px] flex-1 items-center justify-center rounded-lg bg-indigo-600 text-[13px] font-semibold text-white transition-colors hover:bg-indigo-500"
            >
              Solve now
            </a>
            <button
              type="button"
              onClick={() => onMarkDone(problem)}
              aria-label={`Mark "${problem.title}" as solved`}
              className="h-[38px] rounded-lg border border-line bg-surface px-3.5 text-[13px] font-semibold text-fg transition-colors hover:text-strong"
            >
              Mark done
            </button>
          </div>
        </>
      ) : (
        <div>
          <p className="text-[15px] font-bold text-done">All done here!</p>
          <p className="mt-1 text-xs text-muted">Every problem in this view is solved.</p>
        </div>
      )}
    </div>
  );
}

/** The three summary cards: overall ring, difficulty split, and the next problem. */
export default function StatsCards({ stats, activeSheet, onMarkDone }) {
  return (
    <section aria-label="Progress summary" className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <OverallCard stats={stats} activeSheet={activeSheet} />
      <DifficultyCard diffStats={stats.diffStats} />
      <NextUpCard problem={stats.nextProblem} onMarkDone={onMarkDone} />
    </section>
  );
}
