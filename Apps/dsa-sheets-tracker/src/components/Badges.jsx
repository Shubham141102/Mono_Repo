import { DIFFICULTY_STYLES, SHEET_CONFIG } from '../constants/sheets.js';

export function DifficultyBadge({ difficulty, fixedWidth = true }) {
  const style = DIFFICULTY_STYLES[difficulty]?.badge ?? DIFFICULTY_STYLES.Hard.badge;
  const size = fixedWidth ? 'w-[70px] text-center inline-block' : 'px-2';
  return (
    <span className={`rounded-full border py-0.5 text-xs font-semibold ${size} ${style}`}>
      {difficulty}
    </span>
  );
}

export function SheetBadge({ sheet, size = 'sm' }) {
  const cfg = SHEET_CONFIG[sheet];
  const style = cfg?.badgeClass ?? 'bg-inset text-fg border-line';
  const text = size === 'xs' ? 'text-[11px]' : 'text-xs';
  return (
    <span
      className={`whitespace-nowrap rounded-md border px-2 py-0.5 font-semibold ${text} ${style}`}
    >
      {cfg?.shortLabel ?? sheet}
    </span>
  );
}
