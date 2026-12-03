import { describe, expect, it } from 'vitest';
import { ALL_SHEETS, SHEET } from '../constants/sheets.js';
import { hrefForProblem, hrefForSheet, parseHash } from './useAppRoute.js';

describe('parseHash', () => {
  it('parses sheet routes, defaulting unknown slugs to all sheets', () => {
    expect(parseHash('')).toEqual({ sheet: ALL_SHEETS });
    expect(parseHash('#/')).toEqual({ sheet: ALL_SHEETS });
    expect(parseHash('#/a2z')).toEqual({ sheet: SHEET.A2Z });
    expect(parseHash('#/leetcode-150?x=1')).toEqual({ sheet: SHEET.LC150 });
    expect(parseHash('#/nope')).toEqual({ sheet: ALL_SHEETS });
  });

  it('parses problem routes and round-trips encoded uids', () => {
    expect(parseHash('#/p/lc150-1')).toEqual({ problemUid: 'lc150-1' });
    const uid = 'weird id/with?chars';
    expect(parseHash(hrefForProblem(uid))).toEqual({ problemUid: uid });
  });

  it('builds sheet links', () => {
    expect(hrefForSheet(ALL_SHEETS)).toBe('#/');
    expect(hrefForSheet(SHEET.BABBAR)).toBe('#/love-babbar-450');
  });
});
