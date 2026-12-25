import { describe, expect, it } from 'vitest';
import { rng } from '@/core/math/random/rng';
import { take } from '@/core/site/run/hands';
import { boxOf } from '@/core/site/run/lay';
import { Plant } from '@/core/site/run/plant';
import { solidsNow } from '@/core/site/run/shape';
import { Things } from '@/core/site/run/things';
import { firstHit, topOf, under } from '@/core/site/solids';
import type { Vec3 } from '@/core/math/linear/vec';
import { anySite } from '../../../support/site/any';
import { item, site } from '../../../support/site/made';

const on = (...items: Parameters<typeof site>) => { const plant = new Plant(site(...items)); return { plant, things: new Things(plant) }; };

describe('what is under a point', () => {
  it('is the highest top below it, a good on it included, or the floor', () => {
    const { plant, things } = on(item('bench-1', 2));
    expect([things.below(2, 0, 3), things.below(2, 0, 0.4), things.below(5, 0, 3)]).toEqual([0.85, expect.any(Number), 0]);
    expect(things.below(2, 0, 0.4)).toBeLessThan(0.4);
    const good = plant.make('blank', 'bench-1', { x: 0, y: 0, z: 0.85, yaw: 0 });
    expect(things.below(2, 0, 3)).toBeCloseTo(0.91, 9);
    take(plant, good, 'main');
    expect(things.below(2, 0, 3)).toBe(0.85);
  });

  it('is what a robot stands on, too', () => {
    const { plant, things } = on(item('bench-1', 2));
    plant.robots = [{ id: 'main', x: 5, y: 0, r: 0.5, solids: [{ part: 'stand', shape: 'box', at: { x: 5, y: 0, z: 0, yaw: 0 }, size: [0.3, 0.3, 0.6] }] }, { id: 'r2', x: 8, y: 0, r: 0.5 }];
    plant.advance(0.1);
    expect([things.below(5, 0, 3), things.below(8, 0, 3), things.all().map((t) => t.id)]).toEqual([0.6, 0, ['bench-1', 'main']]);
  });

  it('is never a mark on the floor', () => {
    expect(on(item('area-1'), item('lane-1')).things.all()).toEqual([]);
  });
});

describe('a ray', () => {
  it('meets the wall of a hall from both sides', () => {
    const { things } = on(item('hall-1', 0, 0, 0, { length: 12, width: 8 })), ways: [Vec3, Vec3][] = [[[0, 1, 1], [1, 0, 0]], [[9, 1, 1], [-1, 0, 0]]];
    const [inside, outside] = ways.map(([from, dir]) => things.hit(from, dir)!.t);
    expect(inside).toBeCloseTo(6, 1);
    expect(outside).toBeLessThan(3);
  });
});

it('goes by where doors, people and goods are at this moment', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const next = rng(seed), plant = new Plant(anySite(rng(seed))), things = new Things(plant), some = (far: number) => (next() - 0.5) * 2 * far;
    for (let k = 0; k < 6; k++) {
      plant.advance(3 * next());
      const all = [...plant.layout.items.keys()].flatMap((id) => solidsNow(plant, id)).concat([...plant.goods.values()].map((g) => boxOf(g, plant.poseOf(g)))).filter((s) => !s.mark).map((s) => ({ ...s, oneWay: undefined }));
      for (let i = 0; i < 40; i++) {
        const [x, y, z] = [some(8), some(8), 2 * next()], top = under(all, x, y, z), from: Vec3 = [x, y, z], dir: Vec3 = i % 4 ? [some(1), some(1), some(0.4)] : [0, 0, -1];
        expect(things.below(x, y, z)).toBe(top ? topOf(top) : 0);
        expect(things.hit(from, dir)?.t).toBe(firstHit(all, from, dir)?.t);
      }
    }
  }
});

describe('goods at hand', () => {
  it('are those that can be taken, the nearest first', () => {
    const { plant, things } = on(item('bench-1', 2)), [a, b] = [-0.3, 0.3].map((y) => plant.make('blank', 'bench-1', { x: 0, y, z: 0.85, yaw: 0 }));
    expect([things.near([2, -0.2, 0.9], 0.5), things.near([2, 0.1, 0.9], 0.5), things.near([2, 0, 1.4], 0.2)]).toEqual([a, b, null]);
    expect(things.within(0, 0, 2.05)).toEqual([a, b]);
    take(plant, a, 'main');
    expect([things.near([2, -0.2, 0.9], 0.5), things.within(0, 0, 2.05), things.within(0, 0, 1)]).toEqual([b, [b], []]);
  });

  it('are those of now after a new start, also in the same second', () => {
    const { plant, things } = on(item('pallet-1', 0, 0, 0, { layers: 1 })), was = things.within(0, 0, 2);
    plant.restart();
    const now = things.within(0, 0, 2);
    expect([now.length, now.some((g) => was.includes(g))]).toEqual([was.length, false]);
    expect(now.length).toBeGreaterThan(3);
  });
});

it('answers fast enough to be asked hundreds of times a frame', () => {
  const items = Array.from({ length: 9 }, (_, k) => anySite(rng(k + 1)).items.map((i) => ({ ...i, id: `${i.id}${k}`, at: { ...i.at, x: i.at.x + 12 * (k % 3), y: i.at.y + 12 * Math.floor(k / 3) } }))).flat().filter((i) => i.kind !== 'hall').slice(0, 200);
  const { plant, things } = on(...items), next = rng(3);
  plant.advance(20);
  things.all();
  const t = performance.now(), many = 4000;
  for (let i = 0; i < many; i++) { things.below(36 * next(), 36 * next(), 1.5); things.hit([36 * next(), 36 * next(), 0.5], [next() - 0.5, next() - 0.5, 0]); }
  // A slow computer takes 0.02 ms, a fast one a quarter of that.
  expect((performance.now() - t) / (2 * many)).toBeLessThan(0.08);
});
