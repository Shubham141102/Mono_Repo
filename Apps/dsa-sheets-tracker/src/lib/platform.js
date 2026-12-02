const PLATFORMS = [
  ['leetcode.com', 'LeetCode'],
  ['geeksforgeeks.org', 'GFG'],
  ['takeuforward.org', 'takeUforward'],
  ['naukri.com', 'Coding Ninjas'],
  ['codingninjas.com', 'Coding Ninjas'],
  ['hackerrank.com', 'HackerRank'],
  ['interviewbit.com', 'InterviewBit'],
  ['spoj.com', 'SPOJ'],
  ['codechef.com', 'CodeChef'],
  ['codeforces.com', 'Codeforces']
];

const cache = new Map();

/** Human-readable practice platform for a problem URL, e.g. "LeetCode". */
export function platformFor(url) {
  if (cache.has(url)) return cache.get(url);
  let name;
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    name =
      PLATFORMS.find(([domain]) => host === domain || host.endsWith(`.${domain}`))?.[1] ?? host;
  } catch {
    name = '';
  }
  cache.set(url, name);
  return name;
}
