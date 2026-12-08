// Database calls for cloud sync. Row-level security (supabase/schema.sql) guarantees every
// query only ever sees the signed-in user's rows, even though it runs in the browser.

const PAGE_SIZE = 1000;
const UPSERT_CHUNK = 500;
const FETCH_CHUNK = 100;

const toMs = (iso) => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : 0;
};
const toIso = (ms) => new Date(ms || Date.now()).toISOString();

function check({ data, error }) {
  if (error) throw error;
  return data;
}

/** Reads every row of a query, a page at a time (the API caps each response). */
async function selectAll(buildQuery) {
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const page = check(await buildQuery().range(from, from + PAGE_SIZE - 1));
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

function chunks(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** The user's progress as { [uid]: { done, notes, t } }. */
export async function fetchRemoteProgress(sb) {
  const rows = await selectAll(() =>
    sb.from('progress').select('uid, done, notes, updated_at').order('uid')
  );
  return Object.fromEntries(
    rows.map((r) => [r.uid, { done: r.done, notes: r.notes ?? '', t: toMs(r.updated_at) }])
  );
}

/** Upserts progress entries [{ uid, done, notes, t }]. */
export async function pushProgress(sb, userId, entries) {
  for (const part of chunks(entries, UPSERT_CHUNK)) {
    check(
      await sb.from('progress').upsert(
        part.map((e) => ({
          user_id: userId,
          uid: e.uid,
          done: e.done,
          notes: e.notes,
          updated_at: toIso(e.t)
        })),
        { onConflict: 'user_id,uid' }
      )
    );
  }
}

/** { [uid]: updatedAtMs } for every workspace the user has in the cloud. */
export async function fetchRemoteWorkspaceIndex(sb) {
  const rows = await selectAll(() => sb.from('workspaces').select('uid, updated_at').order('uid'));
  return Object.fromEntries(rows.map((r) => [r.uid, toMs(r.updated_at)]));
}

/** Full workspace data for the given uids: { [uid]: workspace }. */
export async function fetchRemoteWorkspaces(sb, uids) {
  const out = {};
  for (const part of chunks(uids, FETCH_CHUNK)) {
    const rows = check(await sb.from('workspaces').select('uid, data').in('uid', part));
    for (const r of rows) out[r.uid] = r.data;
  }
  return out;
}

export async function pushWorkspace(sb, userId, uid, ws) {
  check(
    await sb.from('workspaces').upsert(
      {
        user_id: userId,
        uid,
        data: ws,
        updated_at: toIso(toMs(ws.updatedAt))
      },
      { onConflict: 'user_id,uid' }
    )
  );
}

export async function deleteRemoteWorkspace(sb, uid) {
  check(await sb.from('workspaces').delete().eq('uid', uid));
}

/** The user's saved links as { [id]: resource } (tombstones included). */
export async function fetchRemoteResources(sb) {
  const rows = await selectAll(() =>
    sb
      .from('resources')
      .select('id, url, title, category, note, deleted, created_at, updated_at')
      .order('id')
  );
  return Object.fromEntries(
    rows.map((r) => [
      r.id,
      {
        id: r.id,
        url: r.url ?? '',
        title: r.title ?? '',
        category: r.category ?? 'other',
        note: r.note ?? '',
        deleted: r.deleted === true,
        createdAt: toMs(r.created_at),
        t: toMs(r.updated_at)
      }
    ])
  );
}

/** Upserts saved links (and tombstones). */
export async function pushResources(sb, userId, resources) {
  for (const part of chunks(resources, UPSERT_CHUNK)) {
    check(
      await sb.from('resources').upsert(
        part.map((r) => ({
          user_id: userId,
          id: r.id,
          url: r.deleted ? '' : r.url,
          title: r.deleted ? '' : r.title,
          category: r.category,
          note: r.deleted ? '' : r.note,
          deleted: r.deleted === true,
          created_at: toIso(r.createdAt || r.t),
          updated_at: toIso(r.t)
        })),
        { onConflict: 'user_id,id' }
      )
    );
  }
}

/** True when the error means the resources table hasn't been created yet (old schema). */
export const isMissingTable = (error) =>
  error?.code === 'PGRST205' ||
  error?.code === '42P01' ||
  /could not find the table|relation .* does not exist/i.test(error?.message ?? '');
