import { describe, expect, it } from 'vitest';
import { platformFor } from './platform.js';

describe('platformFor', () => {
  it('names known practice sites, including subdomains', () => {
    expect(platformFor('https://leetcode.com/problems/two-sum/')).toBe('LeetCode');
    expect(platformFor('https://www.geeksforgeeks.org/problems/x/1')).toBe('GFG');
    expect(platformFor('https://practice.geeksforgeeks.org/problems/y/1')).toBe('GFG');
    expect(platformFor('https://takeuforward.org/plus/dsa/problems/z')).toBe('takeUforward');
  });

  it('falls back to the hostname, or empty for invalid URLs', () => {
    expect(platformFor('https://example.org/a')).toBe('example.org');
    expect(platformFor('not a url')).toBe('');
  });
});
