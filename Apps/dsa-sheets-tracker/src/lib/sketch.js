// Pure model for the pen sketch pad: one endless sheet of paper that grows to the right and
// downward as you write (it starts at the top-left corner). Strokes are stored as vectors in
// sheet units — the pad shows SHEET_W units across — so drawings stay sharp, scale with the
// window and are small to store.
import { getStroke } from 'perfect-freehand';

/** Sheet units visible across the pad's width (sets how big writing appears). */
export const SHEET_W = 1000;
/** Hard caps on how far right / down the sheet can grow (sheet units). */
export const MAX_SHEET_W = 50000;
export const MAX_SHEET_H = 50000;
/** Blank space kept below / to the right of the content, so there is always room to keep writing. */
export const SHEET_TAIL = 700;
export const SHEET_TAIL_X = 600;
/** Page height used by the earlier paged format; old pages are stacked at this spacing. */
export const LEGACY_PAGE_H = 700;

const MAX_POINTS = 4000;
const MAX_STROKES = 8000;
const SKETCH_VERSION = 2;

export const TOOLS = ['pen', 'highlighter', 'text', 'eraser'];
export const INKS = ['ink', 'blue', 'red', 'green', 'orange', 'purple', 'teal', 'pink', 'yellow'];
export const SIZES = [2.5, 4, 7];
/** Font size (sheet units) of text boxes for each size step. */
export const TEXT_SIZES = [16, 22, 30];
export const TEXT_LINE_HEIGHT = 1.35;
/** Advance width of one monospace character, as a fraction of the font size. */
const MONO_ADVANCE = 0.6;
const MAX_TEXT_LENGTH = 2000;
const MAX_TEXTS = 1000;
export const BACKGROUNDS = ['dots', 'grid', 'blank'];

/**
 * Ink colours per theme, so the same drawing reads well in light and dark mode.
 * Each colour has a darker shade on light paper and a brighter one on dark paper.
 */
export const INK_COLORS = {
  light: {
    ink: '#1e293b',
    blue: '#2563eb',
    red: '#dc2626',
    green: '#16a34a',
    orange: '#ea580c',
    purple: '#7c3aed',
    teal: '#0d9488',
    pink: '#db2777',
    yellow: '#b45309'
  },
  dark: {
    ink: '#e2e8f0',
    blue: '#60a5fa',
    red: '#f87171',
    green: '#4ade80',
    orange: '#fb923c',
    purple: '#a78bfa',
    teal: '#2dd4bf',
    pink: '#f472b6',
    yellow: '#facc15'
  }
};

/** Highlighter-only overrides: yellow is a deep gold as ink/text but bright as a highlighter. */
const HIGHLIGHT_OVERRIDES = {
  light: { yellow: '#facc15' },
  dark: { yellow: '#fde047' }
};

/** Display colour for an item (stroke or text) in a theme. */
export function colorFor(item, theme) {
  const t = INK_COLORS[theme] ? theme : 'light';
  if (item.tool === 'highlighter' && HIGHLIGHT_OVERRIDES[t][item.color]) {
    return HIGHLIGHT_OVERRIDES[t][item.color];
  }
  return INK_COLORS[t][item.color] ?? INK_COLORS[t].ink;
}

export function emptySketch() {
  return { v: SKETCH_VERSION, strokes: [], texts: [], background: 'dots' };
}

const round1 = (n) => Math.round(n * 10) / 10;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** A point in sheet units: [x, y, pressure]. */
export function makePoint(x, y, pressure = 0.5) {
  return [
    round1(clamp(x, 0, MAX_SHEET_W)),
    round1(clamp(y, 0, MAX_SHEET_H)),
    Math.round(clamp(pressure, 0, 1) * 100) / 100
  ];
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

function normalizeStroke(raw, yOffset = 0) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.points)) return null;
  const tool = raw.tool === 'highlighter' ? 'highlighter' : 'pen';
  const color = INKS.includes(raw.color) ? raw.color : 'ink';
  const size =
    Number.isInteger(raw.size) && raw.size >= 0 && raw.size < SIZES.length ? raw.size : 1;
  const points = raw.points
    .filter((p) => Array.isArray(p) && p.length >= 2 && isNum(p[0]) && isNum(p[1]))
    .slice(0, MAX_POINTS)
    .map(([x, y, pr]) => makePoint(x, y + yOffset, isNum(pr) ? pr : 0.5));
  if (points.length === 0) return null;
  return { tool, color, size, points };
}

let textSeq = 0;
/** Unique id for a new text box. */
export function newTextId() {
  textSeq += 1;
  return `t${Date.now().toString(36)}${textSeq.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** A text box on the sheet: top-left corner (x, y) in sheet units. */
export function makeText({ id = newTextId(), x, y, text = '', color = 'ink', size = 1 }) {
  return {
    id,
    x: round1(clamp(x, 0, MAX_SHEET_W)),
    y: round1(clamp(y, 0, MAX_SHEET_H)),
    text: String(text).slice(0, MAX_TEXT_LENGTH),
    color: INKS.includes(color) ? color : 'ink',
    size: Number.isInteger(size) && size >= 0 && size < TEXT_SIZES.length ? size : 1
  };
}

function normalizeText(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.text !== 'string') return null;
  if (!raw.text.trim() || !isNum(raw.x) || !isNum(raw.y)) return null;
  return makeText({
    id: typeof raw.id === 'string' && raw.id ? raw.id : undefined,
    x: raw.x,
    y: raw.y,
    text: raw.text,
    color: raw.color,
    size: raw.size
  });
}

/**
 * Coerce stored/imported data into a valid sketch. The earlier paged format
 * ({ pages: [{ strokes }] }) is migrated by stacking the pages top to bottom.
 */
export function normalizeSketch(raw) {
  const sketch = emptySketch();
  if (!raw || typeof raw !== 'object') return sketch;
  let strokes = [];
  if (Array.isArray(raw.strokes)) {
    strokes = raw.strokes.map((s) => normalizeStroke(s));
  } else if (Array.isArray(raw.pages)) {
    raw.pages.forEach((page, i) => {
      if (!Array.isArray(page?.strokes)) return;
      for (const s of page.strokes) strokes.push(normalizeStroke(s, i * LEGACY_PAGE_H));
    });
  }
  sketch.strokes = strokes.filter(Boolean).slice(0, MAX_STROKES);
  if (Array.isArray(raw.texts)) {
    const seen = new Set();
    sketch.texts = raw.texts
      .map(normalizeText)
      .filter((t) => t && !seen.has(t.id) && seen.add(t.id))
      .slice(0, MAX_TEXTS);
  }
  if (BACKGROUNDS.includes(raw.background)) sketch.background = raw.background;
  return sketch;
}

export function sketchHasContent(sketch) {
  return Boolean(sketch?.strokes?.length || sketch?.texts?.length);
}

/** Font size and line height of a text box, in sheet units. */
export function textMetrics(item) {
  const fontSize = TEXT_SIZES[item.size] ?? TEXT_SIZES[1];
  return { fontSize, lineHeight: fontSize * TEXT_LINE_HEIGHT };
}

/** Bounding box of a text box (monospace, so width follows the longest line). */
export function textBounds(item) {
  const { fontSize, lineHeight } = textMetrics(item);
  const lines = item.text.split('\n');
  const longest = Math.max(1, ...lines.map((l) => l.length));
  return {
    left: item.x,
    top: item.y,
    right: item.x + longest * fontSize * MONO_ADVANCE,
    bottom: item.y + lines.length * lineHeight
  };
}

/** Top-most text box under a point (with a little tolerance), or null. */
export function textAt(texts, x, y, tolerance = 4) {
  for (let i = texts.length - 1; i >= 0; i--) {
    const b = textBounds(texts[i]);
    if (
      x >= b.left - tolerance &&
      x <= b.right + tolerance &&
      y >= b.top - tolerance &&
      y <= b.bottom + tolerance
    ) {
      return texts[i];
    }
  }
  return null;
}

/** Eraser for text: removes text boxes touched by a circle at (x, y). */
export function eraseTextsAt(texts, x, y, radius) {
  const remaining = texts.filter((t) => {
    const b = textBounds(t);
    const dx = Math.max(b.left - x, 0, x - b.right);
    const dy = Math.max(b.top - y, 0, y - b.bottom);
    return Math.hypot(dx, dy) > radius;
  });
  return { texts: remaining, removed: texts.length - remaining.length };
}

/** Width of a stroke in sheet units (used for drawing and eraser hit-testing). */
export function strokeWidth(stroke) {
  const base = SIZES[stroke.size] ?? SIZES[1];
  return stroke.tool === 'highlighter' ? base * 4.5 : base * 2;
}

const bboxCache = new WeakMap();

/** Bounding box of a stroke (cached; strokes are never mutated once committed). */
export function strokeBounds(stroke) {
  let b = bboxCache.get(stroke);
  if (!b) {
    let top = Infinity;
    let bottom = -Infinity;
    let left = Infinity;
    let right = -Infinity;
    for (const p of stroke.points) {
      if (p[0] < left) left = p[0];
      if (p[0] > right) right = p[0];
      if (p[1] < top) top = p[1];
      if (p[1] > bottom) bottom = p[1];
    }
    const pad = strokeWidth(stroke);
    b = { top: top - pad, bottom: bottom + pad, left: left - pad, right: right + pad };
    bboxCache.set(stroke, b);
  }
  return b;
}

/** Lowest point drawn or written so far (0 for an empty sheet). */
export function contentBottom(strokes, texts = []) {
  let bottom = 0;
  for (const s of strokes) bottom = Math.max(bottom, strokeBounds(s).bottom);
  for (const t of texts) bottom = Math.max(bottom, textBounds(t).bottom);
  return bottom;
}

/** Right-most point drawn or written so far (0 for an empty sheet). */
export function contentRight(strokes, texts = []) {
  let right = 0;
  for (const s of strokes) right = Math.max(right, strokeBounds(s).right);
  for (const t of texts) right = Math.max(right, textBounds(t).right);
  return right;
}

/** How tall the sheet should be: the content plus blank space below, at least `minHeight`. */
export function sheetHeight(strokes, minHeight = 0, texts = []) {
  return Math.min(MAX_SHEET_H, Math.max(minHeight, contentBottom(strokes, texts) + SHEET_TAIL));
}

/** How wide the sheet should be: the content plus blank space to the right, at least `minWidth`. */
export function sheetWidth(strokes, minWidth = 0, texts = []) {
  return Math.min(MAX_SHEET_W, Math.max(minWidth, contentRight(strokes, texts) + SHEET_TAIL_X));
}

function distToSegment(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function strokeHitsPoint(stroke, x, y, radius) {
  const reach = radius + strokeWidth(stroke) / 2;
  const b = strokeBounds(stroke);
  if (y < b.top - radius || y > b.bottom + radius) return false;
  if (x < b.left - radius || x > b.right + radius) return false;
  const pts = stroke.points;
  if (pts.length === 1) return Math.hypot(x - pts[0][0], y - pts[0][1]) <= reach;
  for (let i = 1; i < pts.length; i++) {
    if (distToSegment(x, y, pts[i - 1], pts[i]) <= reach) return true;
  }
  return false;
}

/** Stroke eraser: removes whole strokes touched by a circle at (x, y). */
export function eraseAt(strokes, x, y, radius) {
  const remaining = strokes.filter((s) => !strokeHitsPoint(s, x, y, radius));
  return { strokes: remaining, removed: strokes.length - remaining.length };
}

/** Mouse strokes have no real pressure (always 0.5); perfect-freehand then simulates it. */
export const usesSimulatedPressure = (stroke) => stroke.points.every((p) => p[2] === 0.5);

/** Outline polygon for a stroke (perfect-freehand). */
export function strokeOutline(stroke, { last = true } = {}) {
  const highlighter = stroke.tool === 'highlighter';
  return getStroke(stroke.points, {
    size: strokeWidth(stroke),
    thinning: highlighter ? 0 : 0.6,
    smoothing: 0.5,
    streamline: 0.45,
    simulatePressure: highlighter ? false : usesSimulatedPressure(stroke),
    last
  });
}

/** SVG path data for an outline (also usable with Path2D). */
export function outlineToPath(outline) {
  if (outline.length === 0) return '';
  const [first, ...rest] = outline;
  return `M${first[0].toFixed(1)},${first[1].toFixed(1)}${rest
    .map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`)
    .join('')}Z`;
}
