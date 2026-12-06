import { describe, expect, it } from 'vitest';
import { adoptGuestProgress, hasGuestWork, mergeProgress, planWorkspaceSync } from './sync.js';

describe('mergeProgress (newest change per problem wins)', () => {
  it('takes newer remote entries and pushes newer local ones', () => {
    const local = {
      a: { done: true, notes: '', t: 200 }, // local newer
      b: { done: false, notes: 'old', t: 100 }, // remote newer
      c: { done: true, notes: '', t: 50 } // only local
    };
    const remote = {
      a: { done: false, notes: '', t: 150 },
      b: { done: true, notes: 'new', t: 300 },
      d: { done: true, notes: 'phone', t: 400 } // only remote
    };
    const { merged, toPush } = mergeProgress(local, remote);
    expect(merged).toEqual({
      a: local.a,
      b: remote.b,
      c: local.c,
      d: remote.d
    });
    expect(toPush.map((e) => e.uid).sort()).toEqual(['a', 'c']);
  });

  it('lets a remote tombstone clear an older local entry', () => {
    const { merged, toPush } = mergeProgress(
      { a: { done: true, notes: 'x', t: 10 } },
      { a: { done: false, notes: '', t: 20 } }
    );
    expect(merged.a).toEqual({ done: false, notes: '', t: 20 });
    expect(toPush).toEqual([]);
  });

  it('uploads local entries without a change time when the cloud has nothing', () => {
    const { toPush } = mergeProgress({ a: { done: true, notes: '', t: 0 } }, {});
    expect(toPush).toEqual([{ uid: 'a', done: true, notes: '', t: 0 }]);
  });
});

describe('planWorkspaceSync', () => {
  it('pulls newer/remote-only, pushes newer/new local, deletes ones removed elsewhere', () => {
    const local = { both_newer_local: 300, both_newer_remote: 100, new_local: 900, gone: 50 };
    const remote = { both_newer_local: 200, both_newer_remote: 400, remote_only: 10 };
    const plan = planWorkspaceSync(local, remote, 500);
    expect(plan.pull.sort()).toEqual(['both_newer_remote', 'remote_only']);
    expect(plan.push.sort()).toEqual(['both_newer_local', 'new_local']);
    expect(plan.deleteLocal).toEqual(['gone']);
  });

  it('never deletes anything on the very first sync', () => {
    const plan = planWorkspaceSync({ a: 10 }, {}, 0);
    expect(plan.push).toEqual(['a']);
    expect(plan.deleteLocal).toEqual([]);
  });
});

describe('adoptGuestProgress', () => {
  it('copies guest work the account lacks, without overwriting the account', () => {
    const account = { a: { done: true, notes: 'mine', t: 5 }, b: { done: false, notes: '', t: 9 } };
    const guest = {
      a: { done: false, notes: 'guest a', t: 0 },
      b: { done: true, notes: '', t: 0 },
      c: { done: false, notes: 'guest c', t: 0 },
      d: { done: false, notes: '', t: 3 }
    };
    const { progress, added } = adoptGuestProgress(account, guest, 1000);
    expect(added).toBe(2);
    expect(progress.a).toEqual(account.a);
    expect(progress.b).toEqual({ done: true, notes: '', t: 1000 });
    expect(progress.c).toEqual({ done: false, notes: 'guest c', t: 1000 });
    expect(progress.d).toBeUndefined();
  });

  it('detects whether a guest has any real work', () => {
    expect(hasGuestWork({ a: { done: false, notes: '', t: 5 } })).toBe(false);
    expect(hasGuestWork({ a: { done: true, notes: '', t: 0 } })).toBe(true);
  });
});
