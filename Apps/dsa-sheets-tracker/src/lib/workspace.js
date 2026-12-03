// Pure helpers for a problem's solution workspace (no storage, no React).
import { emptySketch, normalizeSketch, sketchHasContent } from './sketch.js';

export const APPROACHES = [
  { id: 'brute', label: 'Brute', longLabel: 'brute force' },
  { id: 'better', label: 'Better', longLabel: 'better' },
  { id: 'optimal', label: 'Optimal', longLabel: 'optimal' }
];

export const LANGUAGES = [
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
  { id: 'python', label: 'Python' },
  { id: 'javascript', label: 'JavaScript' }
];

export const DEFAULT_LANGUAGE = 'cpp';
export const WORKSPACE_VERSION = 1;

const TEXT_FIELDS = ['idea', 'code', 'time', 'space'];

export function emptyApproach(lang = DEFAULT_LANGUAGE) {
  return { idea: '', code: '', lang, time: '', space: '' };
}

export function emptyWorkspace() {
  return {
    v: WORKSPACE_VERSION,
    approaches: Object.fromEntries(APPROACHES.map((a) => [a.id, emptyApproach()])),
    sketch: emptySketch(),
    updatedAt: null
  };
}

const isLanguage = (id) => LANGUAGES.some((l) => l.id === id);

/** Coerce untrusted/older data (storage, imports) into the current shape. */
export function normalizeWorkspace(raw) {
  const ws = emptyWorkspace();
  if (!raw || typeof raw !== 'object') return ws;
  const approaches = raw.approaches && typeof raw.approaches === 'object' ? raw.approaches : {};
  for (const { id } of APPROACHES) {
    const a = approaches[id];
    if (!a || typeof a !== 'object') continue;
    for (const f of TEXT_FIELDS) if (typeof a[f] === 'string') ws.approaches[id][f] = a[f];
    if (isLanguage(a.lang)) ws.approaches[id].lang = a.lang;
  }
  ws.sketch = normalizeSketch(raw.sketch);
  if (typeof raw.updatedAt === 'string') ws.updatedAt = raw.updatedAt;
  return ws;
}

export function approachHasContent(approach) {
  return TEXT_FIELDS.some((f) => (approach?.[f] ?? '').trim() !== '');
}

export function workspaceHasContent(ws) {
  return (
    APPROACHES.some(({ id }) => approachHasContent(ws?.approaches?.[id])) ||
    sketchHasContent(ws?.sketch)
  );
}

export function setSketch(ws, sketch, now = new Date()) {
  return { ...ws, sketch, updatedAt: now.toISOString() };
}

/** Approach ids that have something written, e.g. ['brute', 'optimal']. */
export function writtenApproaches(ws) {
  return APPROACHES.filter(({ id }) => approachHasContent(ws?.approaches?.[id])).map((a) => a.id);
}

/** Immutable update of one field of one approach. */
export function updateApproach(ws, approachId, field, value, now = new Date()) {
  return {
    ...ws,
    approaches: {
      ...ws.approaches,
      [approachId]: { ...ws.approaches[approachId], [field]: value }
    },
    updatedAt: now.toISOString()
  };
}

/** Tab to open first: the most advanced approach written so far, else Optimal. */
export function initialApproach(ws) {
  const written = writtenApproaches(ws);
  return written.length ? written[written.length - 1] : 'optimal';
}
