import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowUpLeft,
  Eraser,
  Highlighter,
  LocateFixed,
  Maximize2,
  Minimize2,
  Pencil,
  Redo2,
  Trash2,
  Type,
  Undo2
} from 'lucide-react';
import {
  BACKGROUNDS,
  INKS,
  SHEET_W,
  SIZES,
  TEXT_LINE_HEIGHT,
  colorFor,
  eraseAt,
  eraseTextsAt,
  makePoint,
  makeText,
  outlineToPath,
  sheetHeight,
  sheetWidth,
  strokeBounds,
  strokeOutline,
  strokeWidth,
  textAt,
  textBounds,
  textMetrics
} from '../../lib/sketch.js';
import ConfirmDialog from '../ConfirmDialog.jsx';

const TOOL_META = {
  pen: { label: 'Pen', key: 'P', Icon: Pencil },
  highlighter: { label: 'Highlighter', key: 'H', Icon: Highlighter },
  text: { label: 'Text', key: 'T', Icon: Type },
  eraser: { label: 'Eraser', key: 'E', Icon: Eraser }
};
const INK_LABELS = {
  ink: 'Ink',
  blue: 'Blue',
  red: 'Red',
  green: 'Green',
  orange: 'Orange',
  purple: 'Purple',
  teal: 'Teal',
  pink: 'Pink',
  yellow: 'Yellow'
};
const SIZE_LABELS = ['Small', 'Medium', 'Large'];
const BG_LABELS = { dots: 'Dots', grid: 'Grid', blank: 'Blank' };
const ERASER_RADIUS = 10;
const DRAG_THRESHOLD = 3;
const HISTORY_LIMIT = 100;
/** In focus mode the paper is capped at this width so writing doesn't get huge on wide screens. */
const FOCUS_MAX_WIDTH = 1200;
const TEXT_FONT = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const PAPER = {
  light: { paper: '#ffffff', pattern: '#cbd5e1' },
  dark: { paper: '#0b1222', pattern: '#1e293b' }
};

const ICON_BTN =
  'flex h-8 w-8 items-center justify-center rounded-lg text-fg transition-colors hover:bg-inset hover:text-strong disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent';

const isTypingTarget = (el) =>
  el instanceof HTMLElement &&
  (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

const pathCache = new WeakMap();
function strokePath(stroke) {
  let path = pathCache.get(stroke);
  if (!path) {
    path = new Path2D(outlineToPath(strokeOutline(stroke)));
    pathCache.set(stroke, path);
  }
  return path;
}

function paperStyle(background, scale, theme) {
  const { paper, pattern } = PAPER[theme] ?? PAPER.light;
  const step = Math.max(8, 25 * scale);
  const style = { backgroundColor: paper };
  if (background === 'dots') {
    style.backgroundImage = `radial-gradient(${pattern} 1.2px, transparent 1.4px)`;
    style.backgroundSize = `${step}px ${step}px`;
  } else if (background === 'grid') {
    style.backgroundImage = `linear-gradient(${pattern} 1px, transparent 1px), linear-gradient(90deg, ${pattern} 1px, transparent 1px)`;
    style.backgroundSize = `${step}px ${step}px`;
  }
  return style;
}

const sameText = (a, b) =>
  a.text === b.text && a.color === b.color && a.size === b.size && a.x === b.x && a.y === b.y;

/** Keep the colour/size buttons from stealing focus from an open text box. */
const keepEditorFocus = (e) => e.preventDefault();

const NO_TEXTS = [];

/**
 * Pen-friendly sketch pad on one endless sheet that grows right and down as you write.
 * Ink strokes and text boxes are vectors in sheet units; the canvas covers only the visible
 * window and is redrawn as you scroll. Works with pen tablets (pressure, eraser end, side
 * button), mouse, touch and keyboard (text tool).
 */
export default function SketchPad({ sketch, onChange, theme, focus, onToggleFocus }) {
  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState('ink');
  const [size, setSize] = useState(1);
  const [history, setHistory] = useState({ undo: [], redo: [] });
  const [confirmClear, setConfirmClear] = useState(false);
  // w/h: the pad window; sbY/sbX: scrollbar thickness (vertical / horizontal).
  const [view, setView] = useState({ w: 0, h: 0, sbY: 0, sbX: 0 });
  const [panning, setPanning] = useState(false);
  // The text box being typed into: { id, x, y, text, color, size, isNew } or null.
  const [editing, setEditing] = useState(null);
  const [scrollPos, setScrollPos] = useState({ left: 0, top: 0 });

  const strokes = sketch.strokes;
  const texts = sketch.texts ?? NO_TEXTS;
  const scale = view.w / SHEET_W || 0;
  const canvasW = Math.max(0, view.w - view.sbY);
  const canvasH = Math.max(0, view.h - view.sbX);
  // The sheet always fills the window and extends past the content to the right and below.
  const docWidth = scale ? sheetWidth(strokes, canvasW / scale, texts) : 0;
  const docHeight = scale ? sheetHeight(strokes, canvasH / scale + 200, texts) : 0;

  const wrapRef = useRef(null);
  const frameRef = useRef(null);
  const scrollRef = useRef(null);
  const canvasRef = useRef(null);
  const cursorRef = useRef(null);
  const editorRef = useRef(null);
  const editingRef = useRef(null);
  const live = useRef({
    stroke: null,
    erasing: null,
    working: null,
    workingTexts: null,
    drag: null,
    pan: null
  });
  const latest = useRef({});
  const rafRef = useRef(0);
  const spaceRef = useRef(false);

  useEffect(() => {
    latest.current = { sketch, strokes, texts, theme, scale, canvasW, canvasH };
    editingRef.current = editing;
  });

  // ---- Layout: paper width follows the pad width; the window height is fixed (or full screen).
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const frame = frameRef.current;
    if (!wrap || !frame) return undefined;
    const measure = () => {
      const styles = window.getComputedStyle(wrap);
      const padX = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight) || 0;
      const avail = wrap.clientWidth - padX;
      if (!avail) return;
      const w = focus ? Math.min(avail, FOCUS_MAX_WIDTH) : avail;
      const scroller = scrollRef.current;
      const sbY = scroller ? scroller.offsetWidth - scroller.clientWidth : 0;
      const sbX = scroller ? scroller.offsetHeight - scroller.clientHeight : 0;
      const h = frame.clientHeight;
      setView((prev) =>
        Math.abs(prev.w - w) < 0.5 && prev.h === h && prev.sbY === sbY && prev.sbX === sbX
          ? prev
          : { w, h, sbY, sbX }
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    ro.observe(frame);
    return () => ro.disconnect();
  }, [focus]);

  // ---- Rendering: only ink and text inside the visible window are drawn.
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.('2d');
    if (!ctx) return;
    const {
      strokes: all,
      texts: allTexts,
      theme: t,
      scale: s,
      canvasW: cw,
      canvasH: ch
    } = latest.current;
    if (!s || !cw || !ch) return;
    const dpr = window.devicePixelRatio || 1;
    const pw = Math.round(cw * dpr);
    const ph = Math.round(ch * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const scrollTop = scrollRef.current?.scrollTop ?? 0;
    const scrollLeft = scrollRef.current?.scrollLeft ?? 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);
    ctx.setTransform(dpr * s, 0, 0, dpr * s, -scrollLeft * dpr, -scrollTop * dpr);
    const view = {
      top: scrollTop / s,
      bottom: (scrollTop + ch) / s,
      left: scrollLeft / s,
      right: (scrollLeft + cw) / s
    };
    const visible = (b) =>
      !(b.bottom < view.top || b.top > view.bottom || b.right < view.left || b.left > view.right);

    for (const stroke of live.current.working ?? all) {
      if (!visible(strokeBounds(stroke))) continue;
      ctx.globalAlpha = stroke.tool === 'highlighter' ? 0.32 : 1;
      ctx.fillStyle = colorFor(stroke, t);
      ctx.fill(strokePath(stroke));
    }
    const current = live.current.stroke;
    if (current) {
      const outline = strokeOutline(current, { last: false });
      if (outline.length) {
        ctx.globalAlpha = current.tool === 'highlighter' ? 0.32 : 1;
        ctx.fillStyle = colorFor(current, t);
        ctx.fill(new Path2D(outlineToPath(outline)));
      }
    }

    ctx.globalAlpha = 1;
    ctx.textBaseline = 'top';
    const editingId = editingRef.current?.id;
    for (const item of live.current.workingTexts ?? allTexts) {
      if (item.id === editingId || !visible(textBounds(item))) continue;
      const { fontSize, lineHeight } = textMetrics(item);
      ctx.font = `500 ${fontSize}px ${TEXT_FONT}`;
      ctx.fillStyle = colorFor(item, t);
      const pad = (lineHeight - fontSize) / 2;
      item.text.split('\n').forEach((line, i) => {
        ctx.fillText(line, item.x, item.y + i * lineHeight + pad);
      });
    }
  }, []);

  const scheduleDraw = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      draw();
    });
  }, [draw]);

  useEffect(() => {
    draw();
  }, [draw, strokes, texts, view, theme, editing?.id]);

  // Redraw once the text web font has loaded, so text isn't left in a fallback font.
  useEffect(() => {
    let cancelled = false;
    document.fonts?.ready?.then(() => !cancelled && draw());
    return () => {
      cancelled = true;
    };
  }, [draw]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  // ---- Editing (every change to ink or text is undoable)
  const content = useCallback(
    () => ({ strokes: latest.current.sketch.strokes, texts: latest.current.sketch.texts ?? [] }),
    []
  );

  const commit = useCallback(
    (prev, next) => {
      setHistory((h) => ({
        undo: [...h.undo.slice(-(HISTORY_LIMIT - 1)), prev],
        redo: []
      }));
      onChange({ ...latest.current.sketch, ...next });
    },
    [onChange]
  );

  /** Save the open text box (or drop it if it's empty) and close the editor. */
  const finishEditing = useCallback(() => {
    const ed = editingRef.current;
    if (!ed) return;
    editingRef.current = null;
    setEditing(null);
    const cur = {
      strokes: latest.current.sketch.strokes,
      texts: latest.current.sketch.texts ?? []
    };
    const existing = cur.texts.find((t) => t.id === ed.id);
    if (!ed.text.trim()) {
      if (existing) commit(cur, { ...cur, texts: cur.texts.filter((t) => t.id !== ed.id) });
      return;
    }
    const item = makeText(ed);
    if (existing && sameText(existing, item)) return;
    commit(cur, {
      ...cur,
      texts: existing ? cur.texts.map((t) => (t.id === ed.id ? item : t)) : [...cur.texts, item]
    });
  }, [commit]);

  const startEditing = (item, isNew) => {
    finishEditing();
    const next = { ...item, isNew };
    editingRef.current = next;
    setEditing(next);
    setScrollPos({
      left: scrollRef.current?.scrollLeft ?? 0,
      top: scrollRef.current?.scrollTop ?? 0
    });
  };

  useEffect(() => {
    if (editing?.id) editorRef.current?.focus();
  }, [editing?.id]);

  const undo = useCallback(() => {
    if (!history.undo.length) return;
    editingRef.current = null;
    setEditing(null);
    const prev = history.undo[history.undo.length - 1];
    const current = content();
    onChange({ ...latest.current.sketch, ...prev });
    setHistory({ undo: history.undo.slice(0, -1), redo: [...history.redo, current] });
  }, [history, onChange, content]);

  const redo = useCallback(() => {
    if (!history.redo.length) return;
    editingRef.current = null;
    setEditing(null);
    const next = history.redo[history.redo.length - 1];
    const current = content();
    onChange({ ...latest.current.sketch, ...next });
    setHistory({ undo: [...history.undo, current], redo: history.redo.slice(0, -1) });
  }, [history, onChange, content]);

  const clearAll = () => {
    editingRef.current = null;
    setEditing(null);
    const cur = content();
    if (cur.strokes.length || cur.texts.length) commit(cur, { strokes: [], texts: [] });
    setConfirmClear(false);
  };

  const pickColor = (ink) => {
    setColor(ink);
    if (tool === 'eraser') setTool('pen');
    if (editingRef.current) setEditing((ed) => ed && { ...ed, color: ink });
  };
  const pickSize = (i) => {
    setSize(i);
    if (editingRef.current) setEditing((ed) => ed && { ...ed, size: i });
  };

  const scrollToStart = () =>
    scrollRef.current?.scrollTo?.({ top: 0, left: 0, behavior: 'smooth' });
  /** Centre the view on the most recent stroke or text, wherever it is on the sheet. */
  const scrollToLast = () => {
    const el = scrollRef.current;
    const lastStroke = strokes[strokes.length - 1];
    const lastText = texts[texts.length - 1];
    const target = lastStroke ? strokeBounds(lastStroke) : lastText && textBounds(lastText);
    if (!el || !scale || !target) return;
    el.scrollTo?.({
      top: Math.max(0, ((target.top + target.bottom) / 2) * scale - canvasH / 2),
      left: Math.max(0, ((target.left + target.right) / 2) * scale - canvasW / 2),
      behavior: 'smooth'
    });
  };

  // ---- Pointer input
  const toSheet = (e) => {
    const canvas = canvasRef.current;
    const r = canvas.getBoundingClientRect();
    const l = latest.current;
    // Without layout (e.g. tests) fall back to the element box, 1 unit per pixel.
    const cssW = l.canvasW || r.width;
    const cssH = l.canvasH || r.height;
    const s = l.scale || cssW / SHEET_W;
    const scrollTop = scrollRef.current?.scrollTop ?? 0;
    const scrollLeft = scrollRef.current?.scrollLeft ?? 0;
    const pressure = e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5;
    return makePoint(
      ((e.clientX - r.left) * (cssW / (r.width || cssW)) + scrollLeft) / s,
      ((e.clientY - r.top) * (cssH / (r.height || cssH)) + scrollTop) / s,
      pressure
    );
  };

  const moveCursor = (e) => {
    const el = cursorRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas) return;
    if (spaceRef.current || live.current.pan || tool === 'text') {
      el.style.opacity = '0';
      return;
    }
    const r = canvas.getBoundingClientRect();
    const erasing = tool === 'eraser' || (e.buttons & 32) === 32;
    const d = Math.max(
      4,
      (erasing ? ERASER_RADIUS * 2 : strokeWidth({ tool, size })) * (latest.current.scale || 1)
    );
    el.style.width = `${d}px`;
    el.style.height = `${d}px`;
    el.style.transform = `translate(${e.clientX - r.left - d / 2}px, ${e.clientY - r.top - d / 2}px)`;
    el.style.opacity = '1';
    el.dataset.mode = erasing ? 'eraser' : 'pen';
  };

  const eraseAtPoint = (pt) => {
    const l = live.current;
    const strokesHit = eraseAt(l.working, pt[0], pt[1], ERASER_RADIUS);
    const textsHit = eraseTextsAt(l.workingTexts, pt[0], pt[1], ERASER_RADIUS);
    if (strokesHit.removed || textsHit.removed) {
      l.working = strokesHit.strokes;
      l.workingTexts = textsHit.texts;
      scheduleDraw();
    }
  };

  const onPointerDown = (e) => {
    const middle = e.pointerType === 'mouse' && e.button === 1;
    if (e.pointerType === 'mouse' && e.button !== 0 && !middle) return;
    e.preventDefault();
    finishEditing();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Capture can fail for synthetic events; drawing still works without it.
    }
    if (spaceRef.current || middle) {
      live.current.pan = {
        x: e.clientX,
        y: e.clientY,
        scrollLeft: scrollRef.current?.scrollLeft ?? 0,
        scrollTop: scrollRef.current?.scrollTop ?? 0
      };
      setPanning(true);
      return;
    }
    const erase =
      tool === 'eraser' ||
      (e.buttons & 32) === 32 ||
      (e.pointerType === 'pen' && (e.buttons & 2) === 2);
    const pt = toSheet(e);
    const { strokes: curStrokes, texts: curTexts } = content();
    if (erase) {
      live.current.erasing = { strokes: curStrokes, texts: curTexts };
      live.current.working = curStrokes;
      live.current.workingTexts = curTexts;
      eraseAtPoint(pt);
    } else if (tool === 'text') {
      const hit = textAt(curTexts, pt[0], pt[1]);
      if (hit) {
        // Drag to move it, or click to edit it (decided on release).
        live.current.drag = { item: hit, start: pt, moved: false };
      } else {
        const { lineHeight } = textMetrics({ size });
        startEditing(
          makeText({ x: pt[0], y: Math.max(0, pt[1] - lineHeight / 2), color, size }),
          true
        );
      }
    } else {
      live.current.stroke = { tool, color, size, points: [pt] };
      scheduleDraw();
    }
  };

  const onPointerMove = (e) => {
    moveCursor(e);
    const l = live.current;
    if (l.pan) {
      const el = scrollRef.current;
      if (el) {
        el.scrollLeft = l.pan.scrollLeft - (e.clientX - l.pan.x);
        el.scrollTop = l.pan.scrollTop - (e.clientY - l.pan.y);
      }
      return;
    }
    if (l.drag) {
      const pt = toSheet(e);
      const dx = pt[0] - l.drag.start[0];
      const dy = pt[1] - l.drag.start[1];
      if (!l.drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      l.drag.moved = true;
      const { item } = l.drag;
      const moved = makeText({ ...item, x: item.x + dx, y: item.y + dy });
      l.workingTexts = content().texts.map((t) => (t.id === item.id ? moved : t));
      scheduleDraw();
      return;
    }
    if (!l.stroke && !l.erasing) return;
    const events = e.nativeEvent?.getCoalescedEvents?.() ?? [];
    for (const ev of events.length ? events : [e]) {
      const pt = toSheet(ev);
      if (l.stroke) {
        const last = l.stroke.points[l.stroke.points.length - 1];
        if (last[0] !== pt[0] || last[1] !== pt[1]) l.stroke.points.push(pt);
      } else {
        eraseAtPoint(pt);
      }
    }
    if (l.stroke) scheduleDraw();
  };

  const endStroke = () => {
    const l = live.current;
    if (l.pan) {
      l.pan = null;
      setPanning(false);
    } else if (l.drag) {
      const { item, moved } = l.drag;
      const workingTexts = l.workingTexts;
      l.drag = null;
      l.workingTexts = null;
      if (moved && workingTexts) {
        const cur = content();
        commit(cur, { ...cur, texts: workingTexts });
      } else {
        startEditing(item, false);
      }
    } else if (l.stroke) {
      const stroke = l.stroke;
      l.stroke = null;
      const cur = content();
      commit(cur, { ...cur, strokes: [...cur.strokes, stroke] });
    } else if (l.erasing) {
      const before = l.erasing;
      const after = { strokes: l.working, texts: l.workingTexts };
      l.erasing = null;
      l.working = null;
      l.workingTexts = null;
      if (after.strokes !== before.strokes || after.texts !== before.texts) commit(before, after);
      else scheduleDraw();
    }
  };

  const onPointerLeave = (e) => {
    if (cursorRef.current) cursorRef.current.style.opacity = '0';
    if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) endStroke();
  };

  const onScroll = () => {
    scheduleDraw();
    if (editingRef.current && scrollRef.current) {
      setScrollPos({ left: scrollRef.current.scrollLeft, top: scrollRef.current.scrollTop });
    }
  };

  // Wheel over the drawing surface scrolls the sheet (the canvas itself does not scroll).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const onWheel = (e) => {
      const el = scrollRef.current;
      if (!el || e.ctrlKey) return;
      // Shift+wheel scrolls sideways (mouse); touchpads send deltaX directly.
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      const dy = e.shiftKey && !e.deltaX ? 0 : e.deltaY;
      const clampTo = (v, max) => Math.max(0, Math.min(max, v));
      const nextLeft = clampTo(el.scrollLeft + dx, el.scrollWidth - el.clientWidth);
      const nextTop = clampTo(el.scrollTop + dy, el.scrollHeight - el.clientHeight);
      if (nextLeft === el.scrollLeft && nextTop === el.scrollTop) return; // at an edge: let the page scroll
      e.preventDefault();
      el.scrollLeft = nextLeft;
      el.scrollTop = nextTop;
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, []);

  // ---- Keyboard shortcuts (ignored while typing in a field, a text box or the code editor)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (isTypingTarget(document.activeElement) || isTypingTarget(e.target)) return;
      const key = e.key.toLowerCase();
      if (key === ' ') {
        // Space still presses a focused button/link; otherwise it means "hold to pan".
        if (document.activeElement?.closest?.('button, a, [role="tab"], summary')) return;
        e.preventDefault();
        if (!spaceRef.current) {
          spaceRef.current = true;
          setPanning(true);
        }
        return;
      }
      if (e.ctrlKey || e.metaKey) {
        if (key === 'z') {
          e.preventDefault();
          if (e.shiftKey) redo();
          else undo();
        } else if (key === 'y') {
          e.preventDefault();
          redo();
        }
        return;
      }
      if (e.altKey) return;
      const actions = {
        p: () => setTool('pen'),
        h: () => setTool('highlighter'),
        t: () => setTool('text'),
        e: () => setTool('eraser'),
        f: () => onToggleFocus(),
        '[': () => setSize((s) => Math.max(0, s - 1)),
        ']': () => setSize((s) => Math.min(SIZES.length - 1, s + 1))
      };
      const digit = Number(key);
      if (digit >= 1 && digit <= INKS.length) {
        setColor(INKS[digit - 1]);
        setTool((t) => (t === 'eraser' ? 'pen' : t));
      } else if (actions[key]) {
        actions[key]();
      } else {
        return;
      }
      e.preventDefault();
    };
    const onKeyUp = (e) => {
      if (e.key === ' ' && spaceRef.current) {
        spaceRef.current = false;
        if (!live.current.pan) setPanning(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
    };
  }, [undo, redo, onToggleFocus]);

  // ---- Text editor overlay (positioned over the text box being typed)
  const effScale = scale || 1;
  let editorStyle = null;
  if (editing) {
    const { fontSize } = textMetrics(editing);
    const lines = editing.text.split('\n');
    editorStyle = {
      left: editing.x * effScale - scrollPos.left,
      top: editing.y * effScale - scrollPos.top,
      fontSize: `${fontSize * effScale}px`,
      lineHeight: TEXT_LINE_HEIGHT,
      fontFamily: TEXT_FONT,
      fontWeight: 500,
      color: colorFor(editing, theme),
      width: `${Math.max(4, ...lines.map((l) => l.length)) + 2}ch`
    };
  }

  const itemCount = `${strokes.length} stroke${strokes.length === 1 ? '' : 's'}${
    texts.length ? `, ${texts.length} text box${texts.length === 1 ? '' : 'es'}` : ''
  }`;
  const isEmpty = strokes.length === 0 && texts.length === 0;

  return (
    <section
      aria-label="Sketch pad"
      className={`flex min-w-0 flex-col overflow-hidden border border-line bg-surface ${
        focus ? 'fixed inset-0 z-40 rounded-none' : 'rounded-2xl'
      }`}
    >
      {confirmClear && (
        <ConfirmDialog
          title="Clear the whole sketch?"
          message="This removes all ink and text for this problem. You can undo it until you leave the workspace."
          confirmLabel="Clear sketch"
          onConfirm={clearAll}
          onCancel={() => setConfirmClear(false)}
        />
      )}

      <div
        role="toolbar"
        aria-label="Sketch tools"
        className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-3 py-2"
      >
        <div
          className="flex rounded-lg border border-line bg-inset p-0.5"
          role="group"
          aria-label="Tool"
        >
          {Object.entries(TOOL_META).map(([id, { label, key, Icon }]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTool(id)}
              aria-pressed={tool === id}
              aria-label={label}
              title={`${label} (${key})`}
              className={`flex h-8 w-9 items-center justify-center rounded-md transition-colors ${
                tool === id ? 'bg-indigo-600 text-white' : 'text-fg hover:text-strong'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Colour">
          {INKS.map((ink, i) => {
            const active = color === ink && tool !== 'eraser';
            return (
              <button
                key={ink}
                type="button"
                onMouseDown={keepEditorFocus}
                onClick={() => pickColor(ink)}
                aria-pressed={active}
                aria-label={`${INK_LABELS[ink]} colour`}
                title={`${INK_LABELS[ink]} (${i + 1})`}
                className={`h-[22px] w-[22px] rounded-full border-2 transition-transform ${
                  active ? 'scale-110 border-indigo-500' : 'border-line hover:scale-105'
                }`}
                style={{ backgroundColor: colorFor({ tool, color: ink }, theme) }}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-1" role="group" aria-label="Size">
          {SIZES.map((_, i) => (
            <button
              key={i}
              type="button"
              onMouseDown={keepEditorFocus}
              onClick={() => pickSize(i)}
              aria-pressed={size === i}
              aria-label={`${SIZE_LABELS[i]} size`}
              title={`${SIZE_LABELS[i]} ([ / ])`}
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                size === i
                  ? 'border-indigo-500 bg-accent-soft'
                  : 'border-transparent hover:bg-inset'
              }`}
            >
              <span
                className="block w-4 rounded-full bg-strong"
                style={{ height: `${[2, 4, 7][i]}px` }}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={undo}
            disabled={!history.undo.length}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            className={ICON_BTN}
          >
            <Undo2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!history.redo.length}
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
            className={ICON_BTN}
          >
            <Redo2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            disabled={isEmpty}
            aria-label="Clear sketch"
            title="Clear the whole sketch"
            className={ICON_BTN}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          className="flex rounded-lg border border-line bg-inset p-0.5"
          role="group"
          aria-label="Background"
        >
          {BACKGROUNDS.map((bg) => (
            <button
              key={bg}
              type="button"
              onClick={() => onChange({ ...sketch, background: bg })}
              aria-pressed={sketch.background === bg}
              className={`h-7 rounded-md px-2 text-xs font-semibold transition-colors ${
                sketch.background === bg
                  ? 'bg-surface text-strong shadow-sm'
                  : 'text-muted hover:text-strong'
              }`}
            >
              {BG_LABELS[bg]}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={scrollToStart}
            aria-label="Scroll to start"
            title="Back to the top-left corner"
            className={ICON_BTN}
          >
            <ArrowUpLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={scrollToLast}
            disabled={isEmpty}
            aria-label="Scroll to last writing"
            title="Scroll to your last writing"
            className={ICON_BTN}
          >
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleFocus}
            aria-pressed={focus}
            aria-label={focus ? 'Exit focus mode' : 'Focus mode'}
            title={focus ? 'Exit focus (F or Esc)' : 'Focus mode (F)'}
            className="ml-1 flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500"
          >
            {focus ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {focus ? 'Exit' : 'Focus'}
          </button>
        </div>
      </div>

      <div ref={wrapRef} className={focus ? 'flex min-h-0 flex-1 flex-col bg-inset p-3' : 'p-3'}>
        <div
          ref={frameRef}
          className={`relative mx-auto overflow-hidden rounded-lg border border-line ${
            focus ? 'min-h-0 flex-1' : 'h-[min(72vh,820px)] min-h-[420px]'
          }`}
          style={{ width: view.w || '100%' }}
        >
          <div
            ref={scrollRef}
            onScroll={onScroll}
            className="absolute inset-0 overflow-auto overscroll-contain"
          >
            <div
              aria-hidden="true"
              style={{
                width: docWidth * scale || '100%',
                height: docHeight * scale || '100%',
                ...paperStyle(sketch.background, scale, theme)
              }}
            />
          </div>
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={`Sketch, ${itemCount}. Draw with a pen, mouse or finger; use the text tool (T) to type; the paper extends right and down.`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endStroke}
            onPointerCancel={endStroke}
            onPointerLeave={onPointerLeave}
            onContextMenu={(e) => e.preventDefault()}
            className={`absolute left-0 top-0 touch-none ${
              panning
                ? 'cursor-grab active:cursor-grabbing'
                : tool === 'text'
                  ? 'cursor-text'
                  : 'cursor-none'
            }`}
            style={{ width: canvasW || '100%', height: canvasH || '100%' }}
          />
          <div
            ref={cursorRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 rounded-full border border-indigo-500/70 bg-indigo-500/10 opacity-0 data-[mode=eraser]:border-hard/70 data-[mode=eraser]:bg-hard/10"
          />
          {editing && (
            <textarea
              ref={editorRef}
              value={editing.text}
              onChange={(e) => {
                const text = e.target.value;
                setEditing((ed) => ed && { ...ed, text });
              }}
              onBlur={finishEditing}
              onKeyDown={(e) => {
                if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
                  e.preventDefault();
                  e.stopPropagation();
                  finishEditing();
                }
              }}
              rows={Math.max(1, editing.text.split('\n').length)}
              spellCheck={false}
              aria-label="Text on the sketch (Esc to finish)"
              placeholder="Type…"
              className="absolute z-10 m-0 resize-none overflow-hidden whitespace-pre rounded-sm border-0 bg-transparent p-0 outline-dashed outline-1 outline-offset-2 outline-indigo-500 placeholder:text-muted/70"
              style={editorStyle}
            />
          )}
          {isEmpty && !editing && (
            <p className="pointer-events-none absolute inset-x-0 top-1/3 px-6 text-center text-sm text-muted">
              Endless paper: keep writing to the right or downward.
              <br />P pen · H highlighter · T text · E eraser · Space+drag to move · F focus
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
