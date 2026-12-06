import { describe, expect, it } from 'vitest';
import { INITIAL_PROBLEMS } from '../data/problemsData.js';
import {
  buildCrossSheetIndex,
  describeGroups,
  normalizeTitle,
  practiceKey,
  withLinkedDone
} from './crossSheet.js';

const p = (uid, sheet, title, url) => ({ uid, sheet, title, url, done: false, notes: '' });

describe('practiceKey / normalizeTitle', () => {
  it('reduces LeetCode and GFG links to a problem slug', () => {
    expect(practiceKey('https://leetcode.com/problems/Two-Sum/description/')).toBe('lc:two-sum');
    expect(
      practiceKey('https://practice.geeksforgeeks.org/problems/kadanes-algorithm-1587115620/1')
    ).toBe('gfg:kadanes-algorithm');
    expect(practiceKey('https://www.geeksforgeeks.org/problems/subset-sum-problem2014/1')).toBe(
      'gfg:subset-sum-problem'
    );
    expect(practiceKey('https://www.geeksforgeeks.org/some-article/')).toBeNull();
    expect(practiceKey('not a url')).toBeNull();
  });

  it('normalises punctuation, case and filler words in titles', () => {
    expect(normalizeTitle('Merge K Sorted Lists')).toBe(normalizeTitle('merge k sorted-lists'));
    expect(normalizeTitle('The Celebrity Problem')).toBe('celebrity');
  });
});

describe('buildCrossSheetIndex', () => {
  const problems = [
    p('lc-1', 'LeetCode 150', 'Two Sum', 'https://leetcode.com/problems/two-sum/'),
    p('nc-1', 'NeetCode 150', 'Two Sum', 'https://leetcode.com/problems/two-sum'),
    p('gfg-1', 'Love Babbar 450', 'Two sum', 'https://www.geeksforgeeks.org/problems/two-sum/1'),
    // Mislabelled entry: titled like another problem but linking to Coin Change.
    p('a-1', 'Arsh Goyal Sheet', 'Coin Change II', 'https://leetcode.com/problems/coin-change'),
    p('f-1', 'Fraz Sheet', 'Coin Change II', 'https://leetcode.com/problems/coin-change-ii'),
    p('lc-2', 'LeetCode 150', 'Coin Change', 'https://leetcode.com/problems/coin-change/'),
    // Two lectures in one sheet that point at the same page.
    p('a2z-1', 'Striver A2Z Sheet', 'Morris Inorder', 'https://leetcode.com/problems/bt-inorder'),
    p('a2z-2', 'Striver A2Z Sheet', 'Morris Preorder', 'https://leetcode.com/problems/bt-inorder'),
    p(
      'sde-1',
      'Striver SDE Sheet',
      'Inorder Traversal',
      'https://leetcode.com/problems/bt-inorder'
    ),
    p('solo', 'Fraz Sheet', 'Only here', 'https://leetcode.com/problems/only-here')
  ];
  const idx = buildCrossSheetIndex(problems);

  it('links copies by link and by title across sites', () => {
    expect(idx.linkedUids('lc-1')).toEqual(['lc-1', 'nc-1', 'gfg-1']);
  });

  it('never merges two different LeetCode problems through a mislabelled title', () => {
    expect(idx.linkedUids('a-1')).toEqual(['a-1', 'lc-2']);
    expect(idx.linkedUids('f-1')).toEqual(['f-1']);
  });

  it('links to copies in other sheets but not to siblings in the same sheet', () => {
    expect(idx.linkedUids('a2z-1')).toEqual(['a2z-1', 'sde-1']);
    expect(idx.linkedUids('sde-1')).toEqual(['a2z-1', 'a2z-2', 'sde-1']);
  });

  it('lists only problems found in 2+ sheets', () => {
    expect(idx.groups.map((g) => g.uids.length).sort()).toEqual([2, 3, 3]);
    expect(idx.linkedUids('solo')).toEqual(['solo']);
  });

  it('counts a problem solved when any copy is', () => {
    const solved = problems.map((x) => (x.uid === 'gfg-1' ? { ...x, done: true } : x));
    const view = withLinkedDone(solved, idx.linkedUids);
    expect(view.filter((x) => x.done).map((x) => x.uid)).toEqual(['lc-1', 'nc-1', 'gfg-1']);
    expect(view.find((x) => x.uid === 'nc-1').linkedDone).toBe(true);
    expect(withLinkedDone(problems, idx.linkedUids)).toBe(problems);
  });

  it('describes each shared problem with a clean representative title', () => {
    const items = describeGroups(idx.groups, new Map(problems.map((x) => [x.uid, x])));
    const twoSum = items.find((i) => i.uids.includes('gfg-1'));
    expect(twoSum.rep.uid).toBe('lc-1');
    expect(twoSum.sheets).toEqual(['NeetCode 150', 'LeetCode 150', 'Love Babbar 450']);
  });
});

describe('the real sheets', () => {
  const idx = buildCrossSheetIndex(INITIAL_PROBLEMS);

  it('finds the problems every sheet shares', () => {
    const inAll = idx.groups.filter((g) => g.sheets.length === 9);
    expect(inAll.length).toBeGreaterThanOrEqual(10);
    const lru = INITIAL_PROBLEMS.find((x) => x.url.includes('leetcode.com/problems/lru-cache'));
    const sheets = new Set(idx.linkedUids(lru.uid).map((u) => u.split('-')[0]));
    expect(sheets.size).toBeGreaterThanOrEqual(8);
  });

  it('keeps every group pinned to at most one LeetCode problem', () => {
    const byUid = new Map(INITIAL_PROBLEMS.map((x) => [x.uid, x]));
    for (const g of idx.groups) {
      const slugs = new Set(
        g.uids.map((u) => practiceKey(byUid.get(u).url)).filter((k) => k?.startsWith('lc:'))
      );
      expect(slugs.size).toBeLessThanOrEqual(1);
    }
  });
});
