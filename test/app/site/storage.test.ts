import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addSite, dropSite, freshSite, isWaiting, loadSites, saveSite } from '@/app/site/storage';
import type { Site } from '@/core/site/types';
import { memory } from '../../support/scene-store';

const KEY = 'robot-studio:sites';
const site = (id: string, things = 1): Site =>
  ({ id, name: `Hall ${id}`, items: Array.from({ length: things }, (_, i) => ({ id: `bench-${i + 1}`, kind: 'bench', at: { x: 0, y: i, yaw: 0 }, set: {} })) });
const ids = () => loadSites().map((s) => s.id);

/** The browser takes nothing that is longer than this. */
function roomFor(most: number) {
  const set = memory.set.bind(memory);
  vi.spyOn(memory, 'set').mockImplementation((k, v) => {
    if (v.length > most) throw new DOMException('full', 'QuotaExceededError');
    return set(k, v);
  });
}

beforeEach(() => memory.clear());
afterEach(() => vi.restoreAllMocks());

describe('stages kept in the browser', () => {
  it('start with an empty one', () => {
    expect(loadSites()).toMatchObject([{ name: 'My stage', items: [] }]);
    expect(freshSite().id).not.toBe(freshSite().id);
  });

  it('come back with the one last open first', () => {
    for (const id of ['a', 'b', 'c']) saveSite(site(id));
    saveSite({ ...site('b'), name: 'Main hall' });
    expect(loadSites().map((s) => s.name)).toEqual(['Main hall', 'Hall c', 'Hall a']);
    dropSite('b');
    expect(ids()).toEqual(['c', 'a']);
  });

  it('leave out an empty one as soon as another is open', () => {
    saveSite(site('a'));
    saveSite(site('b', 0));
    expect(ids()).toEqual(['b', 'a']);
    saveSite(site('a'));
    expect(ids()).toEqual(['a']);
  });

  it('take a copy under the one it is of, and leave the open one open', () => {
    for (const id of ['a', 'b', 'c']) saveSite(site(id));
    expect(addSite(site('d'), 'b')).toBe(true);
    expect(ids()).toEqual(['c', 'b', 'd', 'a']);
  });

  it('put a deleted one back where it was, and only once', () => {
    for (const id of ['a', 'b', 'c']) saveSite(site(id));
    const back = dropSite('b');
    expect(ids()).toEqual(['c', 'a']);
    back();
    back();
    expect(ids()).toEqual(['c', 'b', 'a']);
  });

  it('take the last change when two tabs have the same one open', () => {
    saveSite(site('a'));
    // The other tab, by the same record.
    memory.set(KEY, JSON.stringify({ v: 1, open: 'x', sites: [site('x'), { ...site('a'), name: 'Theirs' }] }));
    saveSite({ ...site('a'), name: 'Ours' });
    expect(loadSites().map((s) => s.name)).toEqual(['Ours', 'Hall x']);
  });
});

describe('what can’t be read', () => {
  it('is left out, and stays as it is', () => {
    const strange = [7, { id: 'new', items: 1, walls: [] }];
    memory.set(KEY, JSON.stringify({ sites: [site('a'), ...strange, site('a')] }));
    expect(ids()).toEqual(['a']);
    saveSite(site('b'));
    dropSite('a');
    expect(JSON.parse(memory.get(KEY)!).sites).toEqual(expect.arrayContaining(strange));
  });

  it('is moved aside when it is all of them', () => {
    memory.set(KEY, '{"sites": [{"id"');
    expect(loadSites()).toHaveLength(1);
    saveSite(site('a'));
    expect(ids()).toEqual(['a']);
    memory.set(KEY, 'null');
    saveSite(site('b'));
    expect(memory.get(`${KEY}-damaged`)).toBe('{"sites": [{"id"\nnull');
  });

  it('is not written over when it can’t be moved aside', () => {
    memory.set(KEY, `{${'x'.repeat(3000)}`);
    roomFor(2000);
    expect(saveSite(site('a'))).toBe(false);
    expect(memory.get(KEY)).toHaveLength(3001);
    vi.restoreAllMocks();
    expect(saveSite(site('a'))).toBe(true);
  });
});

describe('a browser without room', () => {
  it('says so, and nothing that was there is lost', () => {
    saveSite(site('a', 3));
    roomFor(1000);
    expect(saveSite(site('b', 30))).toBe(false);
    expect(isWaiting('b')).toBe(true);
    // The big one waits while another is open, and that one is kept.
    expect(saveSite({ ...site('a', 3), name: 'Small' })).toBe(true);
    expect(loadSites().map((s) => [s.name, s.items.length])).toEqual([['Small', 3], ['Hall b', 30]]);
    expect(addSite(site('c', 30), 'a')).toBe(false);
    expect(ids()).toEqual(['a', 'b']);
  });

  it('gets what waited as soon as there is room', () => {
    roomFor(1000);
    saveSite(site('b', 30));
    vi.restoreAllMocks();
    saveSite(site('a'));
    expect(isWaiting('b')).toBe(false);
    expect(JSON.parse(memory.get(KEY)!).sites).toHaveLength(2);
  });

  it('gives a deleted one back that never had room', () => {
    roomFor(1000);
    saveSite(site('b', 30));
    const back = dropSite('b');
    expect(ids()).not.toContain('b');
    back();
    expect(ids()).toContain('b');
    dropSite('b');
  });
});
