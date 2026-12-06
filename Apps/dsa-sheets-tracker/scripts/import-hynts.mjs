// Regenerates sheet data files in src/data/ from the public DSA sheet pages on hynts.in.
// Each page embeds its sheet as serialized Astro island props; this decodes them.
//
// Usage:
//   npm run import:sheets            # every sheet below
//   npm run import:sheets -- fraz    # only some (keys from SHEETS)
//
// Review the diff afterwards. uids are derived from the source's stable ids, so existing
// user progress keeps matching even if problems are reordered or renamed upstream.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = 'https://hynts.in/preparation/dsa-sheets';

/**
 * key → how to import it. `steps: true` is the Striver A2Z format ("Step N : Name" sections
 * with lecture sub-steps); every other sheet is a flat list of topics.
 */
const SHEETS = {
  a2z: {
    slug: 'striver-a2z-dsa-sheet',
    sheet: 'Striver A2Z Sheet',
    prefix: 'a2z',
    file: 'a2zProblems.js',
    exportName: 'A2Z_PROBLEMS',
    steps: true,
    fallbackUrl: 'https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2',
    // Step 5 and Step 18 are both "Strings"; keep topic filters distinct.
    renameTopics: { 18: 'Advanced Strings' }
  },
  neetcode: {
    slug: 'neetcode-dsa-sheet',
    sheet: 'NeetCode 150',
    prefix: 'neetcode',
    file: 'neetcodeProblems.js',
    exportName: 'NEETCODE_PROBLEMS'
  },
  shradha: {
    slug: 'shradha-khapra-dsa-sheet',
    sheet: 'Shradha Khapra Sheet',
    prefix: 'shradha',
    file: 'shradhaProblems.js',
    exportName: 'SHRADHA_PROBLEMS'
  },
  negi: {
    slug: 'rohit-negi-dsa-sheet',
    sheet: 'Rohit Negi Sheet',
    prefix: 'negi',
    file: 'negiProblems.js',
    exportName: 'NEGI_PROBLEMS'
  },
  arsh: {
    slug: 'arsh-goyal-dsa-sheet',
    sheet: 'Arsh Goyal Sheet',
    prefix: 'arsh',
    file: 'arshProblems.js',
    exportName: 'ARSH_PROBLEMS'
  },
  fraz: {
    slug: 'fraz-dsa-sheet',
    sheet: 'Fraz Sheet',
    prefix: 'fraz',
    file: 'frazProblems.js',
    exportName: 'FRAZ_PROBLEMS'
  }
};

const DIFFICULTY = { Basic: 'Easy', Easy: 'Easy', Medium: 'Medium', Hard: 'Hard' };

const decodeEntities = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

// Astro serializes props as [type, value]; 0 = plain value/object, 1 = array.
function decodeAstro(v) {
  if (Array.isArray(v) && v.length === 2 && Number.isInteger(v[0])) {
    const [type, value] = v;
    if (type === 1) return value.map(decodeAstro);
    if (type === 0 && value && typeof value === 'object') return decodeAstro(value);
    return value;
  }
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, decodeAstro(x)]));
  }
  return v;
}

const clean = (s) =>
  String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim();

/** https URL for a problem; upgrades http://, trims stray spaces; null if unusable. */
function normalizeUrl(raw) {
  const url = String(raw ?? '').trim();
  if (url.startsWith('https://')) return url;
  if (url.startsWith('http://')) return `https://${url.slice('http://'.length)}`;
  return null;
}

async function fetchSheet(slug) {
  const res = await fetch(`${BASE}/${slug}/`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`${slug}: fetch failed (HTTP ${res.status})`);
  const html = await res.text();
  const match = html.match(
    /<astro-island[^>]*component-export="DsaSheetPageClient"[^>]*props="([^"]*)"/
  );
  if (!match) throw new Error(`${slug}: sheet data not found; the site layout may have changed.`);
  return decodeAstro(JSON.parse(decodeEntities(match[1])));
}

function buildProblems(cfg, data, warnings) {
  const fallbackUrl = cfg.fallbackUrl ?? `${BASE}/${cfg.slug}/`;
  const problems = [];
  const seenTopics = new Map();

  data.sections.forEach((section, index) => {
    let day;
    let topic;
    let subTopic;
    if (cfg.steps) {
      const m = section.topic.match(/^\s*Step\s*(\d+)\s*:\s*(.*)$/);
      if (!m) throw new Error(`${cfg.slug}: unexpected step heading: ${section.topic}`);
      day = Number(m[1]);
      topic = cfg.renameTopics?.[day] ?? m[2].replace(/\s*\[.*\]\s*$/, '').trim();
      subTopic = clean(section.subTopic).replace(/^Lec\s*(\d+)\s*:\s*/, 'Lec $1: ');
    } else {
      day = index + 1;
      topic = clean(section.topic);
      // Keep topic names unique within a sheet so the topic filter stays unambiguous.
      const n = (seenTopics.get(topic) ?? 0) + 1;
      seenTopics.set(topic, n);
      if (n > 1) topic = `${topic} (${n})`;
      const sub = clean(section.subTopic);
      subTopic = sub && sub.toLowerCase() !== 'general' ? sub : undefined;
    }

    for (const p of section.problems) {
      let url = normalizeUrl(p.problemUrl);
      if (!url) {
        warnings.push(`${cfg.sheet}: "${p.title}" has no usable link -> sheet page`);
        url = fallbackUrl;
      }
      const difficulty = DIFFICULTY[p.difficulty];
      if (!difficulty) throw new Error(`${cfg.slug}: unknown difficulty "${p.difficulty}"`);
      problems.push({
        uid: `${cfg.prefix}-${p._id}`,
        id: problems.length + 1,
        sheet: cfg.sheet,
        day,
        topic,
        ...(subTopic ? { subTopic } : {}),
        title: clean(p.title),
        difficulty,
        url,
        done: false,
        notes: ''
      });
    }
  });

  if (problems.length !== data.totalProblems) {
    throw new Error(
      `${cfg.slug}: expected ${data.totalProblems} problems, parsed ${problems.length}`
    );
  }
  const uids = new Set(problems.map((p) => p.uid));
  if (uids.size !== problems.length) throw new Error(`${cfg.slug}: duplicate problem ids`);
  return problems;
}

async function importSheet(key) {
  const cfg = SHEETS[key];
  const data = await fetchSheet(cfg.slug);
  const warnings = [];
  const problems = buildProblems(cfg, data, warnings);
  const header = [
    `// ${data.title ?? cfg.sheet} by ${data.creatorName ?? 'unknown'} (${problems.length} problems, ${data.sections.length} sections).`,
    `// Generated by scripts/import-hynts.mjs from ${BASE}/${cfg.slug}/`,
    "// uids use the source's stable ids so progress survives reordering upstream.",
    "// 'Basic' difficulty from the source is mapped to 'Easy'. Do not edit by hand."
  ].join('\n');
  const out = fileURLToPath(new URL(`../src/data/${cfg.file}`, import.meta.url));
  await writeFile(
    out,
    `${header}\nexport const ${cfg.exportName} = ${JSON.stringify(problems, null, 2)};\n`
  );
  console.log(`${cfg.sheet}: wrote ${problems.length} problems to src/data/${cfg.file}`);
  warnings.forEach((w) => console.warn(`warning: ${w}`));
}

async function main() {
  const requested = process.argv.slice(2);
  const keys = requested.length ? requested : Object.keys(SHEETS);
  const unknown = keys.filter((k) => !SHEETS[k]);
  if (unknown.length) {
    throw new Error(
      `Unknown sheet(s): ${unknown.join(', ')}. Known: ${Object.keys(SHEETS).join(', ')}`
    );
  }
  for (const key of keys) await importSheet(key);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
