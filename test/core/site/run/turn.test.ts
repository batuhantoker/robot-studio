import { describe, expect, it, vi } from 'vitest';
import { type Good, newGood } from '@/core/site/goods';
import type { Kind } from '@/core/site/kind';
import type { Now } from '@/core/site/run/behaviour';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { item, site } from '../../../support/site/made';

vi.mock('@/core/site/people/all', async () => ({ PEOPLE: [(await import('../../../support/site/stages/walker')).walker] }));
vi.mock('@/core/site/storage/all', async () => {
  const { bench } = await import('@/core/site/storage/bench'), laid = (now: Now<Settings, string[]>, good: Good) => void now.m.push(good.id);
  const tray: Kind = { ...bench, id: 'tray', stock: () => [at(0), at(0, 0.4)].map((p) => ({ what: 'box', at: p })), runs: { start: () => [], step: () => {}, says: () => ({ state: 'waits', text: 'Waits' }), laid } };
  return { STORAGE: [bench, tray] };
});

const at = vi.hoisted(() => (x: number, y = 0, z = 0.85) => ({ x, y, z, yaw: 0 }));
/** Short belts in a circle, each leading into the next. */
const ring = (n: number) => {
  const a = (2 * Math.PI) / n, r = 0.25 / Math.tan(a / 2);
  return site(...Array.from({ length: n }, (_, i) => item(`belt-${i + 1}`, r * Math.sin(i * a), -r * Math.cos(i * a), i * a, { length: 0.5 })));
};

describe('what a conveyor knows of the next and the one before', () => {
  it('is how far a good may hang over, also round an empty ring', () => {
    const plant = new Plant(ring(70));
    expect(plant.layout.next.size).toBe(70);
    plant.advance(1 / 60);
    // Once round, and no further.
    expect(plant.turn('belt-1')!.ahead('out', newGood('blank'))).toBeCloseTo(70 * 0.5, 9);
  });

  it('is nothing at an open end', () => {
    const now = new Plant(site(item('belt-1'))).turn('belt-1')!;
    expect([now.ahead('out', newGood('carton')), now.coming('in')]).toEqual([0, -Infinity]);
  });

  it('is where the front of the next good is', () => {
    const plant = new Plant(site(item('belt-1'), item('belt-2', 2))), now = plant.turn('belt-2')!;
    expect(now.coming('in')).toBe(-Infinity);
    const [first] = [0.4, -0.6].map((x) => plant.make('carton', 'belt-1', at(x)));
    expect(now.coming('in')).toBeCloseTo(0.4 + 0.25 - 1, 9);
    first.at = at(0.9);
    expect(now.coming('in')).toBeCloseTo(0.15, 9);
  });
});

describe('what lies on an item from the start', () => {
  it('is told to it as if it had been set down, each time it starts', () => {
    const plant = new Plant(site(item('tray-1')));
    expect([plant.memory('tray-1'), plant.on('tray-1').map((g) => g.id)]).toEqual([['box-1', 'box-2'], ['box-1', 'box-2']]);
    plant.restart();
    expect(plant.memory('tray-1')).toEqual(['box-1', 'box-2']);
  });
});

describe('someone who carries goods from one item to another', () => {
  const stage = () => {
    const plant = new Plant(site(item('bench-1', 3), item('walker-1', 1, 1, 0.5), item('walker-2', 1, 3)));
    return { plant, me: plant.turn('walker-1')!, good: plant.make('blank', 'bench-1', at(0, 0.3)) };
  };

  it('has a good stay where it is when it is taken, and lie where it was shown when it is set down', () => {
    const { plant, me, good } = stage(), was = me.where(good);
    expect(me.offers('bench-1')).toEqual([good]);
    expect(me.take(good)).toBe(true);
    const held = me.where(good);
    for (const k of ['x', 'y', 'z', 'yaw'] as const) expect(held[k]).toBeCloseTo(was[k], 9);
    const place = me.places(good, 'bench-1')[3];
    expect(me.put(good, 'bench-1', { ...place, z: place.z + 0.1 })).toBe(false);
    expect(good.on).toBe('walker-1');
    expect(me.put(good, 'bench-1', place)).toBe(true);
    expect([good.on, plant.poseOf(good)]).toEqual(['bench-1', place]);
  });

  it('sets down only what it carries, and takes nothing out of another’s hands', () => {
    const { plant, me, good } = stage(), other = plant.turn('walker-2')!, [place] = me.places(good, 'bench-1');
    expect(other.take(good)).toBe(true);
    expect([me.take(good), me.put(good, 'bench-1', place), me.offers('walker-2')]).toEqual([false, false, []]);
    expect(good.on).toBe('walker-2');
  });

  it('finds nothing on an item that is gone, and every good there is wherever it lies', () => {
    const { plant, me, good } = stage(), lost = plant.make('box', 'bench-1', at(0, -0.4));
    plant.move(lost, null, 'robot');
    expect(me.allGoods()).toEqual([good, lost]);
    plant.refit(site(item('walker-1', 1, 1, 0.5)));
    expect([me.offers('bench-1'), me.places(good, 'bench-1'), me.says('bench-1'), me.put(good, 'bench-1', at(3))]).toEqual([[], [], null, false]);
    expect(me.allGoods()).toEqual([lost]);
  });

  it('finds one good by its id, and those on an item, in a robot’s hand or on the bare floor', () => {
    const { plant, me, good } = stage(), [held, lies] = [0, 1].map(() => plant.make('box', 'bench-1', at(0, -0.4)));
    plant.move(held, null, 'main');
    plant.move(lies, null);
    expect([me.good(good.id), me.good('box-9')]).toEqual([good, undefined]);
    expect(['bench-1', 'main', ''].map((who) => me.on(who))).toEqual([[good], [held], [lies]]);
    for (const gone of [held, lies]) plant.drop(gone);
    expect([me.good(held.id), me.on('main'), me.on('')]).toEqual([undefined, [], []]);
  });

  it('sees the others where they are now, and robots, but not itself', () => {
    const { plant, me } = stage(), robot = { id: 'main', x: 0, y: 0, r: 0.4 };
    plant.robots = [robot];
    plant.advance(0.5);
    expect(me.bodies()).toEqual([{ id: 'walker-2', x: expect.closeTo(1.5, 9), y: expect.closeTo(3, 9), r: 0.25 }, robot]);
  });
});
