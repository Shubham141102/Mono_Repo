import { describe, expect, it } from 'vitest';
import { SHEET, isSectionCollapsed } from './sheets.js';

const a2z = { key: `${SHEET.A2Z}::1`, sheet: SHEET.A2Z };
const lc = { key: `${SHEET.LC150}::1`, sheet: SHEET.LC150 };

describe('isSectionCollapsed', () => {
  it('collapses every sheet’s sections by default', () => {
    expect(isSectionCollapsed(a2z, {}, false)).toBe(true);
    expect(isSectionCollapsed(lc, {}, false)).toBe(true);
  });

  it('expands sections while filtering so matches are visible', () => {
    expect(isSectionCollapsed(a2z, {}, true)).toBe(false);
    expect(isSectionCollapsed(lc, {}, true)).toBe(false);
  });

  it('respects explicit user toggles in both directions', () => {
    expect(isSectionCollapsed(a2z, { [a2z.key]: false }, false)).toBe(false);
    expect(isSectionCollapsed(lc, { [lc.key]: true }, true)).toBe(true);
  });
});
