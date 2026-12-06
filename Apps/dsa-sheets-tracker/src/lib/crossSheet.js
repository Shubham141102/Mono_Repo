// Finds the same problem across different sheets, so solving it once can count everywhere
// and the "Common problems" view can rank problems by how many sheets include them.
//
// Two entries are the same problem when they share a practice link (LeetCode or GFG problem
// slug) or a normalised title. Matches are transitive (union-find), so a LeetCode copy and
// a GFG copy that share a title end up together with every other copy of either link.

import { SHEET, SHEET_ORDER } from '../constants/sheets.js';

const STOP_WORDS = /\b(the|a|an|of|in|problem|gfg|leetcode)\b/g;

export function normalizeTitle(title) {
  return String(title ?? '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(STOP_WORDS, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** "lc:two-sum" / "gfg:kadanes-algorithm" for a practice link, or null for anything else. */
export function practiceKey(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^(www|practice)\./, '');
  const parts = parsed.pathname.split('/').filter(Boolean);
  const after = parts.indexOf('problems');
  if (host === 'leetcode.com') {
    return after >= 0 && parts[after + 1] ? `lc:${parts[after + 1].toLowerCase()}` : null;
  }
  if (host.endsWith('geeksforgeeks.org')) {
    const slug = (after >= 0 ? parts[after + 1] : parts[parts.length - 1]) ?? '';
    // GFG appends a numeric id ("kadanes-algorithm-1587115620"); drop it.
    const clean = slug.toLowerCase().replace(/-?\d+$/, '');
    return clean && after >= 0 ? `gfg:${clean}` : null;
  }
  return null;
}

// Titles too generic to identify a problem on their own (e.g. "Implementation", "BFS").
const MIN_TITLE_KEY_LENGTH = 6;

/**
 * Groups problems that appear in more than one sheet.
 * Returns:
 *   linkedUids(uid) -> every uid of the same problem (including uid), in input order
 *   groups          -> [{ uids, sheets }] for problems in 2+ sheets
 */
export function buildCrossSheetIndex(problems) {
  const parent = problems.map((_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  // The LeetCode problem a group is pinned to; two different ones are never merged.
  const leetcodeOf = new Map();
  const union = (x, y) => {
    const a = find(x);
    const b = find(y);
    if (a === b) return;
    const la = leetcodeOf.get(a);
    const lb = leetcodeOf.get(b);
    if (la && lb && la !== lb) return;
    parent[b] = a;
    if (!la && lb) leetcodeOf.set(a, lb);
  };

  const firstByKey = new Map();
  problems.forEach((p, i) => {
    const key = practiceKey(p.url);
    const keys = [key];
    if (key?.startsWith('lc:')) {
      // Trust the link over the title (sheets sometimes link a variant), and let copies
      // hosted elsewhere find it by the LeetCode problem's own name.
      leetcodeOf.set(i, key);
      keys.push(`t:${normalizeTitle(key.slice(3).replace(/-/g, ' '))}`);
    }
    const title = normalizeTitle(p.title);
    if (title.length >= MIN_TITLE_KEY_LENGTH) keys.push(`t:${title}`);
    for (const k of keys) {
      if (!k) continue;
      if (firstByKey.has(k)) union(firstByKey.get(k), i);
      else firstByKey.set(k, i);
    }
  });

  const membersByRoot = new Map();
  problems.forEach((p, i) => {
    const root = find(i);
    if (!membersByRoot.has(root)) membersByRoot.set(root, []);
    membersByRoot.get(root).push(p);
  });

  const linked = new Map();
  const groups = [];
  for (const members of membersByRoot.values()) {
    const sheets = [...new Set(members.map((p) => p.sheet))];
    if (sheets.length < 2) continue;
    // A problem links to its copies in *other* sheets. Entries inside one sheet that share
    // a link (e.g. A2Z's Morris preorder and inorder lectures both point at one LeetCode
    // page) are separate items in that sheet, so they never tick each other.
    for (const p of members) {
      linked.set(
        p.uid,
        members.filter((m) => m === p || m.sheet !== p.sheet).map((m) => m.uid)
      );
    }
    groups.push({ uids: members.map((p) => p.uid), sheets });
  }

  return {
    linkedUids: (uid) => linked.get(uid) ?? [uid],
    groups
  };
}

/**
 * With "solved everywhere" on, a problem counts as solved when any copy of it is solved.
 * Returns the same array when nothing changes.
 */
export function withLinkedDone(problems, linkedUids) {
  const done = new Set(problems.filter((p) => p.done).map((p) => p.uid));
  let changed = false;
  const out = problems.map((p) => {
    if (p.done || !linkedUids(p.uid).some((uid) => done.has(uid))) return p;
    changed = true;
    return { ...p, done: true, linkedDone: true };
  });
  return changed ? out : problems;
}

// Clean titles first: LeetCode-style sheets name problems exactly as LeetCode does.
const TITLE_SOURCE_ORDER = [SHEET.LC150, SHEET.NEETCODE, SHEET.FRAZ, SHEET.ARSH];
const sourceRank = (p) => {
  const i = TITLE_SOURCE_ORDER.indexOf(p.sheet);
  return (i < 0 ? TITLE_SOURCE_ORDER.length : i) * 2 + (p.url.includes('leetcode.com') ? 0 : 1);
};

/**
 * One row per problem that appears in 2+ sheets: a representative copy (title, link,
 * workspace) plus every sheet that lists it. Static, so computed once per problem list.
 */
export function describeGroups(groups, problemsByUid) {
  return groups.map((g) => {
    const members = g.uids.map((uid) => problemsByUid.get(uid));
    const rep = [...members].sort((a, b) => sourceRank(a) - sourceRank(b))[0];
    return {
      key: rep.uid,
      uids: g.uids,
      rep,
      sheets: SHEET_ORDER.filter((s) => g.sheets.includes(s))
    };
  });
}
