/** Opening the stage an address brings: out of the address, among the user's own, and on the stage with its robots. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initialState } from '@/app/bootstrap/initial-state';
import { openStage, showArrival, takeStage } from '@/app/site/link/arrival';
import { packed } from '@/app/site/link/text';
import { loadSites, saveSite } from '@/app/site/storage';
import { saveScene } from '@/app/stage/storage';
import type { Site } from '@/core/site/types';
import type { Desk } from '@/ui/site/desk';
import { memory } from '../../../support/scene-store';
import { item, site } from '../../../support/site/made';

const at = { x: 1, y: 2, yaw: 0 }, arm = 'preset:scara', other = 'preset:puma560';
const hall = (...entries: string[]): Site => ({ ...site(item('belt-1'), item('bench-1', 2)), id: 'theirs', name: 'Their hall', robots: entries.map((entry, i) => ({ key: i ? `r${i + 1}` : 'main', entry, at: { ...at, x: i } })) });
const page = { hash: '', search: '', pathname: '/studio/', reload: vi.fn() }, replaceState = vi.fn();
const heard: Record<string, () => void> = {};

beforeEach(() => {
  memory.clear();
  Object.assign(page, { hash: '', search: '' });
  vi.stubGlobal('location', page);
  vi.stubGlobal('history', { state: { entry: 'x' }, replaceState });
  vi.stubGlobal('addEventListener', (name: string, fn: () => void) => (heard[name] = fn));
  vi.clearAllMocks();
});

describe('the address', () => {
  it('has no stage any more once it is read', () => {
    Object.assign(page, { hash: '#stage=1ab-_9', search: '?robot=scara' });
    expect(takeStage()).toBe('1ab-_9');
    expect(replaceState).toHaveBeenCalledWith({ entry: 'x' }, '', '/studio/?robot=scara');
  });

  it('may end in what a message put behind it', () => {
    for (const [hash, text] of [['#stage=1ab).', '1ab'], ['#stage=1ab&utm=x', '1ab'], ['#stage=', '']]) {
      page.hash = hash;
      expect(takeStage()).toBe(text);
    }
  });

  it('stays as it is with anything else in it', () => {
    for (page.hash of ['', '#', '#top', '#stages=1ab']) expect(takeStage()).toBeNull();
    expect(replaceState).not.toHaveBeenCalled();
  });

  it('loads the page again when a link is pasted over it', () => {
    takeStage();
    page.hash = '#top';
    heard.hashchange();
    expect(page.reload).not.toHaveBeenCalled();
    page.hash = '#stage=1ab';
    heard.hashchange();
    expect(page.reload).toHaveBeenCalledOnce();
  });
});

describe('a stage from a link', () => {
  const open = async (s: Site) => openStage(await packed(s), null);

  it('is the open one of the user’s, whose own stay as they are', async () => {
    const own = { ...hall(), name: 'My hall' };
    saveSite(own);
    const came = (await open(hall(arm)))!;
    expect(came).toMatchObject({ missing: 0, kept: true, site: { ...hall(arm), id: came.site.id } });
    expect(came.site.id).not.toBe('theirs');
    expect(loadSites()).toEqual([came.site, expect.objectContaining({ id: 'theirs', name: 'My hall' })]);
  });

  it('isn’t kept twice when it is opened again, unless the user has changed it', async () => {
    const { site: first } = (await open(hall(arm)))!;
    saveSite({ ...hall(), id: 'own', name: 'My hall' });
    expect((await open(hall(arm)))!.site).toEqual(first);
    expect(loadSites().map((s) => s.name)).toEqual(['Their hall', 'My hall']);
    saveSite({ ...first, items: first.items.slice(1) });
    const { site: second } = (await open(hall(arm)))!;
    expect(loadSites().map((s) => [s.id, s.items.length])).toEqual([[second.id, 2], [first.id, 1], ['own', 2]]);
  });

  it('is there without room for it, until the page is closed', async () => {
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('full'); });
    const came = (await open(hall(arm)))!;
    setItem.mockRestore();
    expect(came).toMatchObject({ kept: false, site: { name: 'Their hall' } });
    expect(initialState(null, came)).toMatchObject({ site: came.site, activeId: arm });
  });

  it('is none when it is damaged or has nothing on it', async () => {
    const text = await packed(hall(arm));
    for (const t of ['', text.slice(0, -9), text.replace('1', '2'), await packed({ ...hall(arm), items: [] })]) expect(await openStage(t, null)).toBeNull();
    expect(memory.size).toBe(0);
  });

  it('says what has become of it', async () => {
    const said = (came: Parameters<typeof showArrival>[0]) => {
      const desk = { note: vi.fn(), show: vi.fn(), share: vi.fn() };
      showArrival(came, desk as unknown as Desk);
      const [[text, act]] = desk.note.mock.calls;
      act?.run();
      return [text, desk.show.mock.calls.length, act?.label, desk.share.mock.calls.length];
    };
    const came = (await open(hall(arm, 'cad:gone')))!;
    expect(came.missing).toBe(1);
    expect(said(came)).toEqual(['Opened from a link. It is now one of your stages. One of its robots isn’t in the library.', 1, undefined, 0]);
    expect(said({ ...came, missing: 0, kept: false })).toEqual(['This browser has no room left to save stages, so this one is gone when you close the page.', 1, 'Copy a link', 1]);
    expect(said(null)).toEqual(['This link is incomplete, so there is no stage to open.', 0, undefined, 0]);
  });
});

describe('the page it opens on', () => {
  const stands = ({ scene, activeKey, activeId }: ReturnType<typeof initialState>) => [scene.map((r) => [r.key, r.entryId, r.base.x]), activeKey, activeId];
  /** Two robots saved by a page that is gone, which this one hasn't read yet. */
  function twoBefore() {
    const state = initialState(null), [one] = state.scene, key = 'robot-studio.scene.v1';
    saveScene({ ...state, scene: [one, { ...one, key: 'r9' }] });
    const saved = memory.get(key)!;
    saveScene({ ...state, scene: [one] });
    memory.set(key, saved);
  }

  it('has its robots, whatever stood there before, and has them after a reload', async () => {
    twoBefore();
    const came = (await openStage(await packed(hall(arm, other)), null))!, state = initialState(null, came);
    expect(stands(state)).toEqual([[['main', arm, 0], ['r2', other, 1]], 'main', arm]);
    expect(state.site).toEqual(came.site);
    twoBefore();
    saveScene(initialState(null, (await openStage(await packed(hall(arm)), null))!));
    memory.set('robot-studio:surroundings', JSON.stringify({ environment: 'built' }));
    expect(stands(initialState(null))).toEqual([[['main', arm, 0]], 'main', arm]);
  });

  it('has the robot the address names in the place of its first', async () => {
    twoBefore();
    page.search = '?robot=scara';
    const state = initialState(null, (await openStage(await packed(hall(other, other)), null))!);
    expect(stands(state)).toEqual([[['main', arm, 0]], 'main', arm]);
    expect(state.scene[0].base).toEqual({ ...at, x: 0 });
    saveScene(state);
    page.search = '';
    expect(initialState(null).scene).toHaveLength(1);
  });

  it('has the usual robot where one stood that isn’t there', async () => {
    const state = initialState(null, (await openStage(await packed(hall('cad:gone')), null))!);
    expect(stands(state)).toEqual([[['main', other, 0]], 'main', other]);
    expect(state.scene[0].base).toEqual({ ...at, x: 0 });
  });
});
