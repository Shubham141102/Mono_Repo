import { describe, expect, it } from 'vitest';
import {
  adoptResources,
  createResource,
  defaultTitle,
  guessCategory,
  liveResources,
  loadResources,
  mergeResources,
  normalizeUrl,
  prepareResource,
  sanitizeResources,
  saveResources,
  tombstone
} from './resources.js';

describe('normalizeUrl', () => {
  it('adds https:// to bare addresses and keeps http(s) links', () => {
    expect(normalizeUrl('leetcode.com')).toBe('https://leetcode.com/');
    expect(normalizeUrl('  https://neetcode.io/roadmap ')).toBe('https://neetcode.io/roadmap');
    expect(normalizeUrl('http://example.com/a?b=1')).toBe('http://example.com/a?b=1');
  });

  it('refuses links that could run code or cannot open from a website', () => {
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeUrl('JavaScript://%0aalert(1)')).toBeNull();
    expect(normalizeUrl('data:text/html,<script>x</script>')).toBeNull();
    expect(normalizeUrl('file:///C:/notes/dp.pdf')).toBeNull();
    expect(normalizeUrl('C:\\notes\\dp.pdf')).toBeNull();
    expect(normalizeUrl('ftp://example.com/x')).toBeNull();
  });

  it('refuses things that are not addresses', () => {
    expect(normalizeUrl('')).toBeNull();
    expect(normalizeUrl('dynamic programming')).toBeNull();
    expect(normalizeUrl('notaurl')).toBeNull();
    expect(normalizeUrl(`https://example.com/${'a'.repeat(3000)}`)).toBeNull();
  });
});

describe('guessCategory and defaultTitle', () => {
  it('recognises platforms, PDFs, videos and articles', () => {
    expect(guessCategory('https://leetcode.com/problems/two-sum/')).toBe('platform');
    expect(guessCategory('https://www.geeksforgeeks.org/dsa/')).toBe('platform');
    expect(guessCategory('https://example.com/files/Graphs.PDF')).toBe('notes');
    expect(guessCategory('https://drive.google.com/file/d/abc/view')).toBe('notes');
    expect(guessCategory('https://www.youtube.com/watch?v=x')).toBe('video');
    expect(guessCategory('https://youtu.be/x')).toBe('video');
    expect(guessCategory('https://medium.com/@a/b')).toBe('article');
    expect(guessCategory('https://example.com/')).toBe('other');
  });

  it('uses the PDF file name, else the site name', () => {
    expect(defaultTitle('https://example.com/a/Striver_DP-notes.pdf')).toBe('Striver DP notes');
    expect(defaultTitle('https://example.com/My%20Notes.pdf')).toBe('My Notes');
    expect(defaultTitle('https://www.codeforces.com/problemset')).toBe('codeforces.com');
  });
});

describe('prepareResource', () => {
  it('fills in title and category', () => {
    expect(prepareResource({ url: 'youtube.com/watch?v=1', title: ' ', category: '' })).toEqual({
      value: {
        url: 'https://youtube.com/watch?v=1',
        title: 'youtube.com',
        category: 'video',
        note: ''
      }
    });
  });

  it('keeps a chosen category and trims fields', () => {
    const { value } = prepareResource({
      url: 'leetcode.com',
      title: '  LC  ',
      category: 'other',
      note: ' hi '
    });
    expect(value).toMatchObject({ title: 'LC', category: 'other', note: 'hi' });
  });

  it('explains what is wrong', () => {
    expect(prepareResource({ url: '' }).error).toMatch(/paste a link/i);
    expect(prepareResource({ url: 'javascript:alert(1)' }).error).toMatch(/http/);
  });
});

describe('storage and sanitizing', () => {
  it('round-trips through localStorage and drops bad entries', () => {
    const good = createResource(
      { url: 'https://a.com/', title: 'A', category: 'platform', note: '' },
      5
    );
    saveResources({
      [good.id]: good,
      bad: { id: 'bad', url: 'javascript:alert(1)', t: 1 },
      gone: tombstone('gone', 9),
      junk: 'x'
    });
    const loaded = loadResources();
    expect(Object.keys(loaded).sort()).toEqual([good.id, 'gone'].sort());
    expect(loaded[good.id]).toEqual(good);
    expect(loaded.gone.deleted).toBe(true);
  });

  it('returns an empty map for corrupt storage', () => {
    localStorage.setItem('dsa_resources_v1', '{not json');
    expect(loadResources()).toEqual({});
  });

  it('accepts arrays (backup files) and keeps the newest copy of an id', () => {
    const out = sanitizeResources([
      { id: 'x', url: 'https://a.com', title: 'old', t: 1 },
      { id: 'x', url: 'https://a.com', title: 'new', t: 2 },
      { id: 'y', url: 'https://b.com', title: 'B', category: 'nonsense', t: 3 }
    ]);
    expect(out.x.title).toBe('new');
    expect(out.y.category).toBe('other');
  });
});

describe('mergeResources', () => {
  const link = (id, t, title = id) => ({
    id,
    url: `https://${id}.com/`,
    title,
    category: 'other',
    note: '',
    createdAt: 1,
    t
  });

  it('keeps the newest change per link and lists what the cloud needs', () => {
    const local = { a: link('a', 10, 'local'), b: link('b', 5), c: link('c', 7) };
    const remote = { a: link('a', 20, 'remote'), b: link('b', 5), d: link('d', 3) };
    const { merged, toPush } = mergeResources(local, remote);
    expect(merged.a.title).toBe('remote');
    expect(Object.keys(merged).sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(toPush.map((r) => r.id)).toEqual(['c']);
  });

  it('lets a newer deletion win in either direction', () => {
    const { merged: m1 } = mergeResources({ a: link('a', 1) }, { a: tombstone('a', 2) });
    expect(m1.a.deleted).toBe(true);
    const { merged: m2, toPush } = mergeResources({ a: tombstone('a', 3) }, { a: link('a', 2) });
    expect(m2.a.deleted).toBe(true);
    expect(toPush).toHaveLength(1);
    expect(liveResources(m2)).toEqual([]);
  });
});

describe('adoptResources', () => {
  it('adds only links whose address is not saved yet, as new changes', () => {
    const mine = createResource(
      { url: 'https://a.com/', title: 'A', category: 'other', note: '' },
      1
    );
    const theirsSame = { ...mine, id: 'other-id', title: 'Same address' };
    const theirsNew = createResource(
      { url: 'https://b.com/', title: 'B', category: 'other', note: '' },
      2
    );
    const { resources, added } = adoptResources(
      { [mine.id]: mine },
      { [theirsSame.id]: theirsSame, [theirsNew.id]: theirsNew, gone: tombstone('gone', 3) },
      100
    );
    expect(added).toBe(1);
    const live = liveResources(resources);
    expect(live.map((r) => r.title).sort()).toEqual(['A', 'B']);
    expect(live.find((r) => r.title === 'B').t).toBe(100);
  });
});
