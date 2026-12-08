import { extractProgress } from './progress.js';

export const EXPORT_VERSION = 5;

/** Prepended to CSV so Excel detects UTF-8. */
export const UTF8_BOM = String.fromCharCode(0xfeff);

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Backup envelope. v5 adds `resources` (saved links, an array); v4 added `workspaces`
 * ({ [uid]: workspace }). v3 files (progress only) and older full-list exports are still
 * accepted on import.
 */
export function buildJsonExport(
  problems,
  { workspaces = {}, resources = [], now = new Date() } = {}
) {
  return {
    app: 'dsa-sheets-dashboard',
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    progress: extractProgress(problems),
    workspaces,
    resources
  };
}

const CSV_HEADERS = [
  'Sheet',
  'Done',
  'Day/Topic#',
  'Topic',
  'Sub-step',
  '#',
  'Problem',
  'Difficulty',
  'URL',
  'Notes'
];

const escapeCsv = (val) => {
  let s = String(val ?? '');
  // Guard against CSV formula injection when the file is opened in a spreadsheet app.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export function buildCsv(problems) {
  const rows = problems.map((p) =>
    [
      p.sheet,
      p.done ? 'Yes' : 'No',
      p.day,
      p.topic,
      p.subTopic,
      p.id,
      p.title,
      p.difficulty,
      p.url,
      p.notes
    ]
      .map(escapeCsv)
      .join(',')
  );
  return [CSV_HEADERS.join(','), ...rows].join('\r\n');
}

export function downloadFile(content, mimeType, extension) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dsa-sheets-progress-${today()}.${extension}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke on the next tick; revoking synchronously can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
