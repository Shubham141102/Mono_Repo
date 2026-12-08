// Saved links ("Resources"): DSA platforms, PDFs, videos and articles the user wants at hand.
// Pure helpers only (no React), so they can be unit-tested.
//
// Stored as { [id]: resource } where
//   resource = { id, url, title, category, note, createdAt, t }
// and t = when it last changed (ms since epoch). A deleted link is kept as a tombstone
// ({ id, deleted: true, t, ... }) so the deletion can sync to other devices, like progress.

export const RESOURCES_KEY = 'dsa_resources_v1';

/** localStorage key for a user's links (guest when userId is falsy). */
export const resourcesKeyFor = (userId) => (userId ? `${RESOURCES_KEY}:${userId}` : RESOURCES_KEY);

export const LIMITS = Object.freeze({ url: 2048, title: 200, note: 1000, count: 500 });

export const RESOURCE_CATEGORIES = Object.freeze([
  { id: 'platform', label: 'Platforms' },
  { id: 'notes', label: 'PDFs & notes' },
  { id: 'video', label: 'Videos' },
  { id: 'article', label: 'Articles' },
  { id: 'other', label: 'Other' }
]);
const CATEGORY_IDS = new Set(RESOURCE_CATEGORIES.map((c) => c.id));
export const categoryLabel = (id) => RESOURCE_CATEGORIES.find((c) => c.id === id)?.label ?? 'Other';

const PLATFORM_HOSTS = [
  'leetcode.com',
  'leetcode.cn',
  'geeksforgeeks.org',
  'codeforces.com',
  'codechef.com',
  'hackerrank.com',
  'hackerearth.com',
  'interviewbit.com',
  'atcoder.jp',
  'naukri.com',
  'takeuforward.org',
  'neetcode.io',
  'cses.fi',
  'spoj.com',
  'topcoder.com',
  'algoexpert.io',
  'binarysearch.com',
  'codestudio.com',
  'codingninjas.com',
  'workat.tech'
];
const VIDEO_HOSTS = ['youtube.com', 'youtu.be', 'vimeo.com'];
const NOTES_HOSTS = ['drive.google.com', 'docs.google.com', 'notion.so', 'notion.site'];

const hostIs = (host, list) => list.some((h) => host === h || host.endsWith(`.${h}`));

/**
 * The link as a canonical http(s) URL, or null if it isn't one. "leetcode.com" becomes
 * "https://leetcode.com/". Other schemes (javascript:, data:, file:) are refused: they
 * either run code when clicked or can't be opened from a web page.
 */
export function normalizeUrl(input) {
  const s = String(input ?? '').trim();
  if (!s || s.length > LIMITS.url || /\s/.test(s)) return null;
  const withScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(s) ? s : `https://${s.replace(/^\/+/, '')}`;
  let url;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const host = url.hostname;
  if (!host || (!host.includes('.') && host !== 'localhost')) return null;
  return url.href.length > LIMITS.url ? null : url.href;
}

const hostOf = (href) => new URL(href).hostname.replace(/^www\./, '');

/** Best guess at a category from the address alone. */
export function guessCategory(href) {
  let url;
  try {
    url = new URL(href);
  } catch {
    return 'other';
  }
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  if (/\.pdf$/i.test(url.pathname) || hostIs(host, NOTES_HOSTS)) return 'notes';
  if (hostIs(host, VIDEO_HOSTS)) return 'video';
  if (hostIs(host, PLATFORM_HOSTS)) return 'platform';
  if (hostIs(host, ['medium.com', 'dev.to', 'hashnode.dev', 'substack.com'])) return 'article';
  return 'other';
}

/** A readable default title: the PDF's file name, else the site's name. */
export function defaultTitle(href) {
  try {
    const url = new URL(href);
    const file = url.pathname.split('/').pop();
    if (file && /\.pdf$/i.test(file)) {
      let name = file;
      try {
        name = decodeURIComponent(file);
      } catch {
        // Malformed escape: keep it as written.
      }
      return (
        name
          .replace(/\.pdf$/i, '')
          .replace(/[-_]+/g, ' ')
          .trim() || hostOf(href)
      );
    }
    return hostOf(href);
  } catch {
    return href;
  }
}

/** Short "site.com" label shown under a link. */
export const displayHost = (href) => {
  try {
    return hostOf(href);
  } catch {
    return '';
  }
};

const newId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const clip = (s, max) =>
  String(s ?? '')
    .trim()
    .slice(0, max);

/**
 * Checks and tidies user input for a link. Returns { value } with url, title, category
 * and note filled in, or { error } with a message to show.
 */
export function prepareResource({ url, title, category, note }) {
  const href = normalizeUrl(url);
  if (!href) {
    return {
      error: String(url ?? '').trim()
        ? 'That doesn’t look like a web link. Use an address starting with http:// or https://.'
        : 'Paste a link first.'
    };
  }
  return {
    value: {
      url: href,
      title: clip(title, LIMITS.title) || defaultTitle(href),
      category: CATEGORY_IDS.has(category) ? category : guessCategory(href),
      note: clip(note, LIMITS.note)
    }
  };
}

export function createResource(fields, now = Date.now()) {
  return { id: newId(), ...fields, createdAt: now, t: now };
}

export const tombstone = (id, now = Date.now()) => ({
  id,
  deleted: true,
  url: '',
  title: '',
  category: 'other',
  note: '',
  createdAt: 0,
  t: now
});

/** A tidy resource from untrusted input (storage, a backup file, the cloud), or null. */
export function sanitizeResource(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !raw.id) return null;
  if (raw.id.length > 100) return null;
  const t = Number.isFinite(raw.t) && raw.t > 0 ? raw.t : 0;
  if (raw.deleted === true) return tombstone(raw.id, t);
  const url = normalizeUrl(raw.url);
  if (!url) return null;
  return {
    id: raw.id,
    url,
    title: clip(raw.title, LIMITS.title) || defaultTitle(url),
    category: CATEGORY_IDS.has(raw.category) ? raw.category : 'other',
    note: clip(raw.note, LIMITS.note),
    createdAt: Number.isFinite(raw.createdAt) && raw.createdAt > 0 ? raw.createdAt : t,
    t
  };
}

/** Accepts a { [id]: resource } map or an array of resources; returns a clean map. */
export function sanitizeResources(data) {
  const list = Array.isArray(data)
    ? data
    : data && typeof data === 'object'
      ? Object.values(data)
      : [];
  const out = {};
  for (const raw of list) {
    const r = sanitizeResource(raw);
    if (r && (!out[r.id] || r.t > out[r.id].t)) out[r.id] = r;
  }
  return out;
}

export function loadResources(key = RESOURCES_KEY) {
  try {
    return sanitizeResources(JSON.parse(localStorage.getItem(key) || '{}'));
  } catch {
    return {};
  }
}

/** Returns false when the browser refused to store them (full or blocked). */
export function saveResources(map, key = RESOURCES_KEY) {
  try {
    localStorage.setItem(key, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

/** Links that aren't deleted, newest first. */
export const liveResources = (map) =>
  Object.values(map)
    .filter((r) => !r.deleted)
    .sort((a, b) => b.createdAt - a.createdAt || a.title.localeCompare(b.title));

/** The live link with this address, if any (ignoring `exceptId`). */
export const findByUrl = (map, url, exceptId = null) =>
  Object.values(map).find((r) => !r.deleted && r.url === url && r.id !== exceptId) ?? null;

/**
 * Merge local and remote maps: per link, the most recent change wins (tombstones included).
 * Returns the merged map and the local entries the cloud is missing or has older.
 */
export function mergeResources(local, remote) {
  const merged = { ...local };
  for (const [id, r] of Object.entries(remote)) {
    const l = local[id];
    if (!l || r.t > l.t) merged[id] = r;
  }
  const toPush = Object.values(local).filter((l) => {
    const r = remote[l.id];
    return !r || l.t > r.t;
  });
  return { merged, toPush };
}

/**
 * Adds links from elsewhere (a backup, guest work) that this map doesn't have yet, matched
 * by address. They get fresh ids and are marked as changed now, so they sync.
 */
export function adoptResources(target, incoming, now = Date.now()) {
  const out = { ...target };
  let added = 0;
  let live = liveResources(out).length;
  for (const r of liveResources(incoming).reverse()) {
    if (live >= LIMITS.count) break;
    if (findByUrl(out, r.url)) continue;
    const copy = { ...r, id: newId(), t: now };
    out[copy.id] = copy;
    added += 1;
    live += 1;
  }
  return { resources: out, added };
}
