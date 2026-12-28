/** A ready-made stage as it opens: where its robots stand, and how far its work has got. */
import { moved, openStudio } from '../../support/studio';
import { describe, expect, it, vi } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { settleTool } from '@/app/library/edit/tools';
import { buildEntries } from '@/app/library/entries';
import { Touching } from '@/app/site/problems/touching';
import { bindArrival, settled, startSite } from '@/app/site/start';
import { READY, siteOf } from '@/core/site/ready/all';
import { spot } from '@/core/site/ready/lay';
import { Plant } from '@/core/site/run/plant';
import { Things } from '@/core/site/run/things';
import type { Item } from '@/core/site/types';
import { fetchFromPack, pack, robots } from '../../support/pack';
import { item, site } from '../../support/site/made';
import { stick } from '../../support/stick';

/** Sticks 1 m long that stand somewhere else, and lie behind the place they stand at, half a metre up. */
function put(items: Item[], places: ReturnType<typeof spot>[], keys = ['main']) {
  const at = spot(20, 30, 90), there = keys.map((key) => ({ ...stick([0, 0, 0.5], Math.PI / 2, 'fixed', [20, 30, 0]), key }));
  return settled(keys.map((key) => ({ key, at })), there, places, new Things(new Plant(site(...items))).all()).map((r) => [r.key, r.at.x, r.at.y, Math.round((r.at.yaw * 180) / Math.PI)]);
}
const posts = (x: number, y: number, ...sides: [number, number][]) => sides.map(([i, j], n) => item(`bollard-${x}${n}`, x + 0.6 * i, y + 0.6 * j));
const BEHIND: [number, number] = [-1, 0], AHEAD: [number, number] = [1, 0], LEFT: [number, number] = [0, 1], RIGHT: [number, number] = [0, -1];

describe('where robots stand on it', () => {
  it('is the first place, as it is, while nothing is in the way', () => {
    expect(put([], [spot(1, 0), spot(5, 0)])).toEqual([['main', 1, 0, 0]]);
    expect(put(posts(1, 0, AHEAD, LEFT, RIGHT), [spot(1, 0), spot(5, 0)])).toEqual([['main', 1, 0, 0]]);
  });

  it('is turned round where something is, by as little as it takes to be free', () => {
    expect(put(posts(1, 0, BEHIND), [spot(1, 0), spot(5, 0)])).toEqual([['main', 1, 0, 180]]);
    expect(put(posts(1, 0, BEHIND, AHEAD), [spot(1, 0), spot(5, 0)])).toEqual([['main', 1, 0, 90]]);
    expect(put(posts(1, 0, LEFT), [spot(1, 0, -90), spot(5, 0)])).toEqual([['main', 1, 0, 90]]);
  });

  it('is the next place where no way to stand is free, and for another robot one that is left', () => {
    const full = posts(1, 0, BEHIND, AHEAD, LEFT, RIGHT);
    expect(put(full, [spot(1, 0), spot(5, 0)])).toEqual([['main', 5, 0, 0]]);
    expect(put(full, [spot(1, 0), spot(5, 0), spot(9, 0, 90)], ['main', 'r2'])).toEqual([['main', 5, 0, 0], ['r2', 9, 0, 90]]);
  });

  it('is where least is touched when nothing is free, and as before when there is no place', () => {
    const full = [...posts(1, 0, BEHIND, AHEAD, LEFT, RIGHT), item('bollard-9', 0.2, 0)];
    expect(put(full, [spot(1, 0)])).toEqual([['main', 1, 0, 180]]);
    expect(put([], [], ['main'])).toEqual([['main', 20, 30, 90]]);
  });
});

const ready = (id: string) => READY.find((r) => r.id === id)!;

/** With the stage that is built around these robots, and standing still. */
async function building(...robots: [string, ...string[]]) {
  const all = await openStudio(...robots), { store, studio } = all;
  store.set({ surroundings: { ...store.state.surroundings, environment: 'built', motion: false }, mode: 'stage' });
  studio.viewport.setSurroundings(store.state.surroundings);
  return all;
}

it('opens a while into its work, with all robots at places of their own where the library lacks the one that works there', async () => {
  const { studio, store } = await building('iiwa14', 'planar_3r'), storage = ready('storage'), { site: desk } = studio;
  store.set({ library: store.state.library.filter((e) => !storage.robots!.some((r) => r.entry!.startsWith(e.id))) });
  startSite(studio, siteOf(storage, 'mine', 'Aisle'));
  const { site: now, scene, surroundings } = store.state, at = scene.map((r) => storage.places.findIndex((p) => p.x === r.base.x && p.y === r.base.y));
  expect([now.id, now.name, surroundings.motion, scene.length, now.robots!.map((r) => r.key)]).toEqual(['mine', 'Aisle', true, 2, ['main', 'r2']]);
  expect(at.every((i) => i >= 0) && at[0] !== at[1]).toBe(true);
  expect(new Touching(studio).problems()).toEqual([]);
  expect(desk.plant.time).toBeCloseTo(300, 6);
  expect(desk.plant.tally.went).toBeGreaterThan(3);
});

it('gets as far as it can in a moment, and in a longer one until enough has gone out to count by', async () => {
  const { studio } = await building('planar_3r'), { site: { plant } } = studio;
  /** How far it gets where a second of its work takes so long (ms), and how many have gone out. */
  const opens = (ms: number) => {
    let now = 0;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => (now += ms));
    startSite(studio, siteOf(ready('storage'), `after-${ms}`));
    clock.mockRestore();
    return [Math.round(plant.time), plant.tally.went];
  };
  // The sixth one goes out after 87 s.
  expect([2, 5, 12].map(opens)).toEqual([[149, 10], [87, 6], [83, 5]]);
});

it.skipIf(!pack)('opens with the robot that works there, which gets to work by itself', async () => {
  fetchFromPack();
  const { studio, store, play, drawn } = await building('planar_3r', 'stanford_arm'), { site: { plant } } = studio;
  store.set({ library: buildEntries({ robots } as Catalog, []) });
  startSite(studio, siteOf(ready('workshop'), 'mine'));
  const [works] = ready('workshop').robots!;
  expect(store.state.scene).toMatchObject([{ entryId: 'cad:armor-doosan-m1013', base: works.at, set: works.set }]);
  // It counts from the start, although it is still on its way.
  expect([plant.tally.of('main').parts, plant.tally.went].map((n) => n > 4)).toEqual([true, true]);
  while (studio.session?.id !== 'armor-doosan-m1013') await new Promise((done) => setImmediate(done));
  play(4);
  expect([studio.session.assembly.stand, studio.session.rigs[0]!.kind, plant.team.jobOf('main')!.at]).toEqual([0.4, 'parallel', 'press-1']);
  const laid = plant.tally.of('main').parts, was = drawn('main');
  let far = 0;
  for (let i = 0; i < 40; i++) { play(64); far = Math.max(far, moved(was, drawn('main'))); }
  expect(far).toBeGreaterThan(0.5);
  expect(plant.tally.of('main').parts).toBeGreaterThan(laid + 1);
  expect([store.state.stopped, new Touching(studio).problems()]).toEqual([null, []]);
});

it.skipIf(!pack)('goes on to where there is something for its robot to do, when it is one that was opened again', async () => {
  fetchFromPack();
  const { studio, store, play } = await building('planar_3r'), { site: desk, site: { plant } } = studio, packing = siteOf(ready('packing'), 'again'), arm = 'armor-kuka-kr16';
  bindArrival(studio);
  store.set({ library: buildEntries({ robots } as Catalog, []), surroundings: { ...store.state.surroundings, motion: true } });
  settleTool(store, arm, 'vacuum_pad');
  play(30);
  expect(plant.time).toBeLessThan(1);
  desk.open({ ...packing, robots: [{ ...packing.robots![0], entry: `cad:${arm}` }] });
  while (studio.session?.id !== arm) await new Promise((done) => setImmediate(done));
  const { time } = plant;
  play(4);
  // The first carton has to be packed, sealed and brought along.
  expect(plant.time - time).toBeGreaterThan(40);
  const then = plant.time;
  play(300);
  expect([plant.team.says('main')!.text, plant.time - then < 6]).toEqual(['Brings a carton to Pallet', true]);
  desk.plant.restart();
  play(30);
  expect(plant.time).toBeLessThan(1);
});
