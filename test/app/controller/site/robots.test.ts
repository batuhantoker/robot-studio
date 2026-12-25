/** Robots as a part of the stage: moved, taken off and brought back with it. */
import { describe, expect, it } from 'vitest';
import { placements, standAs } from '@/app/controller/site/robots';
import { setBase } from '@/app/controller/stage/scene';
import type { StudioState } from '@/app/state/types';
import { moved, without } from '@/core/site/edit/change';
import type { Placement, Site } from '@/core/site/types';
import { openStudio } from '../../../support/studio';

const at = (x: number, y = 0) => ({ x, y, yaw: 0 });

describe('the robots of a stage that is opened', () => {
  const library = ['a', 'b', 'c'].map((id) => ({ id, title: id }));
  const stage = (...all: string[]) => ({ library, activeKey: 'main', activeId: all[0], mode: 'stage', scene: all.map((entryId, i) => ({ key: i ? `r${i + 1}` : 'main', entryId, base: at(i), parked: null })) }) as unknown as StudioState;
  const stands = (s: StudioState, wanted: Placement[]) => {
    const { scene = s.scene, activeKey = s.activeKey } = standAs(s, wanted);
    return [scene.map((r) => `${r.key} ${r.entryId} ${r.base.x}`), activeKey];
  };

  it('stay when they are on both, whatever their key, and only move', () => {
    expect(stands(stage('a', 'b'), [{ key: 'main', entry: 'b', at: at(7) }, { key: 'r2', entry: 'a', at: at(8) }])).toEqual([['r2 b 7', 'main a 8'], 'main']);
  });

  it('come and go, and one that stands there is in control', () => {
    expect(stands(stage('a', 'b'), [{ key: 'main', entry: 'c', at: at(7) }, { key: 'r2', entry: 'b', at: at(8) }])).toEqual([['r2 b 8', 'main c 7'], 'main']);
    expect(stands(stage('a', 'b'), [{ key: 'r2', entry: 'b', at: at(8) }])).toEqual([['r2 b 8'], 'r2']);
    expect(stands(stage('a'), [{ key: 'main', entry: 'gone', at: at(1) }])).toEqual([['main a 0'], 'main']);
  });

  it('take the places kept for them, and wait in front when there are too few', () => {
    expect(stands(stage('a', 'b'), [{ key: 'main', at: at(5, 2) }])).toEqual([['main a 5', 'r2 b 0'], 'main']);
    expect(stands(stage('a'), [{ key: 'main', at: at(5) }, { key: 'r2', at: at(6) }])).toEqual([['main a 5'], 'main']);
  });
});

describe('robots on the stage that is built', () => {
  it('are moved with it, live and for good, and back', async () => {
    const { studio, store, drawn } = await openStudio('planar_3r', 'stanford_arm'), { site } = studio;
    const start = drawn('main', 'r2'), base = (key: string) => store.state.scene.find((r) => r.key === key)!.base;
    const to = moved(store.state.site, { main: at(0.5), r2: at(0, 3) });
    site.preview(to);
    expect(base('main').x).toBe(0);
    const dragged = drawn('main', 'r2');
    expect(Math.abs(dragged[0] - start[0] - 0.5)).toBeLessThan(1e-9);
    site.drop();
    drawn('main', 'r2').forEach((v, i) => expect(v).toBeCloseTo(start[i], 9));
    site.preview(to);
    site.change(to);
    expect([base('main').x, base('r2').y]).toEqual([0.5, 3]);
    drawn('main', 'r2').forEach((v, i) => expect(v).toBeCloseTo(dragged[i], 9));
    site.undo();
    drawn('main', 'r2').forEach((v, i) => expect(v).toBeCloseTo(start[i], 9));
  });

  it('are taken off and brought back, the one in control too', async () => {
    const { studio: { site, crew, viewport }, store, settle } = await openStudio('planar_3r', 'stanford_arm');
    store.set({ mode: 'stage', picked: ['main'] });
    site.remove('main');
    await settle();
    expect([store.state.activeKey, store.state.scene.length, store.state.picked, store.state.mode]).toEqual(['r2', 1, [], 'stage']);
    site.undo();
    await settle();
    expect(store.state.site.robots!.map((r) => r.entry)).toEqual(['preset:stanford_arm', 'preset:planar_3r']);
    expect([viewport.activeKey, !!crew.session('main')]).toEqual(['r2', true]);
  });

  it('make a step of their own when they are moved elsewhere, one for all of them in a row', async () => {
    const { studio: { site }, store } = await openStudio('planar_3r');
    setBase(store, 'main', at(1));
    expect(site.canUndo()).toBe(false);
    site.add('bench', at(3));
    for (const x of [2, 2.5]) setBase(store, 'main', { ...at(x), x });
    expect(store.state.site.robots).toEqual(placements(store.state.scene));
    site.undo();
    expect([store.state.scene[0].base.x, store.state.site.items.length]).toEqual([1, 1]);
    site.undo();
    expect([store.state.scene[0].base.x, store.state.site.items.length, site.canUndo()]).toEqual([1, 0, false]);
  });

  it('come with a stage that is opened, and stay when it has none', async () => {
    const { studio: { site }, store, settle } = await openStudio('planar_3r');
    const other: Site = { id: 'b', name: 'B', items: [], robots: [{ key: 'main', entry: 'preset:stanford_arm', at: at(2) }] };
    site.open(other);
    await settle();
    expect([store.state.activeId, store.state.scene[0].base.x, site.canUndo()]).toEqual(['preset:stanford_arm', 2, false]);
    site.open({ id: 'c', name: 'C', items: [] });
    expect(store.state.site).toMatchObject({ id: 'c', robots: [{ entry: 'preset:stanford_arm', at: { x: 2 } }] });
    site.change(without(store.state.site, ['main']));
    expect(store.state.scene.length).toBe(1);
  });

  it('keep their places while the library doesn’t have them, whatever is done to the rest', async () => {
    const { studio: { site }, store, settle } = await openStudio('planar_3r');
    const gone = { key: 'main', entry: 'mine:sold', at: at(4) }, kept = () => store.state.site.robots!.find((r) => r.entry === gone.entry);
    expect(site.open({ id: 'b', name: 'B', items: [], robots: [gone, { key: 'r2', entry: 'preset:stanford_arm', at: at(2) }] })).toBe(1);
    await settle();
    expect([store.state.scene.map((r) => r.entryId), kept()]).toEqual([['preset:stanford_arm'], gone]);
    site.add('bench', at(3));
    setBase(store, store.state.activeKey, at(1));
    expect(kept()?.at).toEqual(gone.at);
    site.undo();
    site.undo();
    expect([kept()?.at, store.state.scene.length]).toEqual([gone.at, 1]);
    // Of all it came with none is here: the one that stood there stays, and the two have keys of their own.
    expect(site.open({ id: 'c', name: 'C', items: [], robots: [{ ...gone, key: store.state.activeKey }] })).toBe(1);
    expect([new Set(store.state.site.robots!.map((r) => r.key)).size, store.state.scene.length]).toEqual([2, 1]);
    expect(site.open({ id: 'd', name: 'D', items: [] })).toBe(0);
    expect(kept()).toBeUndefined();
  });
});
