import { describe, expect, it } from 'vitest';
import {
  LEGACY_PAGE_H,
  MAX_SHEET_W,
  SHEET_TAIL_X,
  MAX_SHEET_H,
  SHEET_TAIL,
  SHEET_W,
  contentBottom,
  INKS,
  INK_COLORS,
  colorFor,
  contentRight,
  eraseTextsAt,
  makeText,
  textAt,
  textBounds,
  emptySketch,
  eraseAt,
  makePoint,
  normalizeSketch,
  outlineToPath,
  sheetHeight,
  sheetWidth,
  sketchHasContent,
  strokeHitsPoint,
  strokeOutline
} from './sketch.js';

const line = (x1, y1, x2, y2, extra = {}) => ({
  tool: 'pen',
  color: 'ink',
  size: 1,
  points: [makePoint(x1, y1), makePoint(x2, y2)],
  ...extra
});

describe('makePoint', () => {
  it('lets x go past the visible width, clamps to the sheet limits, and rounds', () => {
    expect(makePoint(-5, -1, 2)).toEqual([0, 0, 1]);
    expect(makePoint(SHEET_W + 1, 10)).toEqual([SHEET_W + 1, 10, 0.5]);
    expect(makePoint(MAX_SHEET_W + 10, MAX_SHEET_H + 10)).toEqual([MAX_SHEET_W, MAX_SHEET_H, 0.5]);
    expect(makePoint(12.3456, 7891.234, 0.4567)).toEqual([12.3, 7891.2, 0.46]);
  });
});

describe('normalizeSketch', () => {
  it('returns an empty dotted sheet for missing data', () => {
    expect(normalizeSketch(undefined)).toEqual(emptySketch());
  });

  it('keeps valid strokes and drops broken ones', () => {
    const sk = normalizeSketch({
      background: 'grid',
      strokes: [
        { tool: 'highlighter', color: 'red', size: 2, points: [[10, 1500, 0.3]] },
        { tool: 'laser', color: 'magenta', size: 9, points: [[1, 2]] },
        { tool: 'pen', points: [['x', 1]] },
        null
      ]
    });
    expect(sk.background).toBe('grid');
    expect(sk.strokes).toEqual([
      { tool: 'highlighter', color: 'red', size: 2, points: [[10, 1500, 0.3]] },
      { tool: 'pen', color: 'ink', size: 1, points: [[1, 2, 0.5]] }
    ]);
  });

  it('migrates the old paged format by stacking pages top to bottom', () => {
    const sk = normalizeSketch({
      background: 'blank',
      pages: [
        { strokes: [line(10, 20, 30, 40)] },
        { strokes: [] },
        { strokes: [line(50, 60, 70, 80)] }
      ]
    });
    expect(sk.background).toBe('blank');
    expect(sk.strokes).toHaveLength(2);
    expect(sk.strokes[0].points[0]).toEqual([10, 20, 0.5]);
    expect(sk.strokes[1].points[0]).toEqual([50, 60 + 2 * LEGACY_PAGE_H, 0.5]);
  });
});

describe('sheet height', () => {
  it('keeps blank space below the lowest stroke and respects a minimum', () => {
    expect(contentBottom([])).toBe(0);
    expect(sheetHeight([], 900)).toBe(900);
    const strokes = [line(0, 100, 10, 2000)];
    expect(contentBottom(strokes)).toBeGreaterThanOrEqual(2000);
    expect(sheetHeight(strokes, 900)).toBe(contentBottom(strokes) + SHEET_TAIL);
  });
});

describe('sheet width', () => {
  it('fills the window and extends past the right-most stroke', () => {
    expect(contentRight([])).toBe(0);
    expect(sheetWidth([], SHEET_W)).toBe(SHEET_W);
    const strokes = [line(100, 10, 2400, 20)];
    expect(contentRight(strokes)).toBeGreaterThanOrEqual(2400);
    expect(sheetWidth(strokes, SHEET_W)).toBe(contentRight(strokes) + SHEET_TAIL_X);
  });
});

describe('eraser hit-testing', () => {
  it('detects points near a segment, not far away', () => {
    const s = line(0, 0, 100, 0);
    expect(strokeHitsPoint(s, 50, 3, 2)).toBe(true);
    expect(strokeHitsPoint(s, 50, 40, 5)).toBe(false);
    expect(strokeHitsPoint({ ...s, points: [makePoint(10, 10)] }, 12, 12, 3)).toBe(true);
  });

  it('finds strokes far to the right', () => {
    const far = line(3000, 50, 3200, 50);
    expect(strokeHitsPoint(far, 3100, 52, 4)).toBe(true);
    expect(strokeHitsPoint(far, 100, 52, 4)).toBe(false);
  });

  it('removes only the touched strokes, anywhere on the sheet', () => {
    const a = line(0, 5000, 100, 5000);
    const b = line(0, 300, 100, 300);
    const { strokes, removed } = eraseAt([a, b], 50, 5001, 5);
    expect(removed).toBe(1);
    expect(strokes).toEqual([b]);
  });
});

describe('content and rendering helpers', () => {
  it('knows whether anything is drawn', () => {
    expect(sketchHasContent(emptySketch())).toBe(false);
    expect(sketchHasContent({ ...emptySketch(), strokes: [line(0, 0, 1, 1)] })).toBe(true);
  });

  it('produces a closed path outline for a stroke', () => {
    const path = outlineToPath(strokeOutline(line(10, 10, 200, 120)));
    expect(path.startsWith('M')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
  });
});

describe('colours', () => {
  it('has 9 inks, each with a light and a dark shade', () => {
    expect(INKS).toEqual([
      'ink',
      'blue',
      'red',
      'green',
      'orange',
      'purple',
      'teal',
      'pink',
      'yellow'
    ]);
    for (const ink of INKS) {
      expect(INK_COLORS.light[ink]).toMatch(/^#[0-9a-f]{6}$/);
      expect(INK_COLORS.dark[ink]).toMatch(/^#[0-9a-f]{6}$/);
      expect(INK_COLORS.light[ink]).not.toBe(INK_COLORS.dark[ink]);
    }
  });

  it('uses bright yellow only for the highlighter', () => {
    expect(colorFor({ tool: 'pen', color: 'yellow' }, 'light')).toBe(INK_COLORS.light.yellow);
    expect(colorFor({ tool: 'highlighter', color: 'yellow' }, 'light')).toBe('#facc15');
    expect(colorFor({ color: 'nope' }, 'dark')).toBe(INK_COLORS.dark.ink);
  });
});

describe('text boxes', () => {
  const box = makeText({ id: 'a', x: 100, y: 200, text: 'arr[i]\nO(n)', color: 'blue', size: 1 });

  it('measures multi-line monospace text', () => {
    const b = textBounds(box);
    expect(b.left).toBe(100);
    expect(b.top).toBe(200);
    expect(b.right).toBeGreaterThan(100 + 5 * 22 * 0.5);
    expect(b.bottom).toBeCloseTo(200 + 2 * 22 * 1.35);
  });

  it('finds and erases text boxes by position', () => {
    expect(textAt([box], 110, 210)?.id).toBe('a');
    expect(textAt([box], 900, 900)).toBeNull();
    expect(eraseTextsAt([box], 105, 205, 5).removed).toBe(1);
    expect(eraseTextsAt([box], 900, 900, 5).removed).toBe(0);
  });

  it('grows the sheet for text and keeps only valid, non-empty boxes', () => {
    const far = makeText({ x: 4000, y: 3000, text: 'note' });
    expect(contentRight([], [far])).toBeGreaterThan(4000);
    expect(contentBottom([], [far])).toBeGreaterThan(3000);
    const sk = normalizeSketch({
      strokes: [],
      texts: [box, { ...box }, { x: 1, y: 1, text: '   ' }, { x: 'a', y: 1, text: 'x' }, far]
    });
    expect(sk.texts.map((t) => t.text)).toEqual(['arr[i]\nO(n)', 'note']);
    expect(sketchHasContent({ strokes: [], texts: [far] })).toBe(true);
  });
});
