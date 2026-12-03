import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { clearAllWorkspaces } from '../lib/workspaceStore.js';

// jsdom does not implement scrolling.
window.scrollTo = vi.fn();
// jsdom has no canvas: drawing becomes a no-op, the sketch model is still exercised.
HTMLCanvasElement.prototype.getContext = vi.fn(() => null);
window.requestAnimationFrame ??= (cb) => setTimeout(() => cb(Date.now()), 0);
window.cancelAnimationFrame ??= (id) => clearTimeout(id);

// jsdom lacks PointerEvent; a MouseEvent subclass carrying the pointer fields is enough here.
if (!window.PointerEvent) {
  class PointerEvent extends MouseEvent {
    constructor(type, init = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? 'mouse';
      this.pressure = init.pressure ?? 0;
    }
  }
  window.PointerEvent = PointerEvent;
}

afterEach(async () => {
  cleanup();
  await clearAllWorkspaces();
  localStorage.clear();
  window.location.hash = '';
  document.documentElement.classList.remove('dark');
});
