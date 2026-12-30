import { describe, expect, it } from 'vitest';
import { resting } from '@/core/site/belts/parts/incline';
import { RAILS, clearOf, slope, wayOf } from '@/core/site/belts/slope';
import { type Good, type GoodId, lengthAlong } from '@/core/site/goods';
import { made } from '@/core/site/kinds';
import { GOODS } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { chain, item, portsOf, site } from '../../../support/site/made';
import { Watch } from '../../../support/site/watch';

const STEEP = (18 * Math.PI) / 180, WHAT = Object.keys(GOODS) as GoodId[];
const of = (set: Settings = {}) => made(slope, item('slope-1', 0, 0, 0, set)) as Parameters<typeof wayOf>[0];
const SIZES = [1.5, 2.5, 4, 6].flatMap((length) => [-0.9, -0.35, -0.05, 0, 0.35, 0.9].flatMap((rise) => [0.3, 0.85, 1.2].map((height) => ({ length, rise, height }))));
type Corners = [x: number, z: number][];

/** A good seen from the side of a line that runs along x. */
function corners(plant: Plant, g: Good): Corners {
  const { x, z, tilt = 0 } = plant.poseOf(g), [l, , h] = g.size, [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  return [[-l / 2, 0], [l / 2, 0], [l / 2, h], [-l / 2, h]].map(([a, b]) => [x + a * c - b * s, z + a * s + b * c]);
}
/** The widest gap between two of them, looked at along each of their sides; below 0 they stand in each other. */
const gap = (a: Corners, b: Corners): number =>
  Math.max(...[a, b].flatMap((o) => [0, 1].map((i) => {
    const [p, q] = [o[i], o[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [m, n] = [a, b].map((s) => s.map(([x, z]) => (x * (q[1] - p[1]) - z * (q[0] - p[0])) / l));
    return Math.max(Math.min(...m) - Math.max(...n), Math.min(...n) - Math.max(...m));
  })));
const least = (plant: Plant): number => {
  const all = [...plant.goods.values()].sort((a, b) => plant.poseOf(a).x - plant.poseOf(b).x).map((g) => corners(plant, g));
  return Math.min(Infinity, ...all.slice(1).map((c, i) => gap(c, all[i])));
};

describe('a slope', () => {
  it('leaves level at a height other conveyors have, and is as steep as it must be, never too steep for cartons', () => {
    for (const set of SIZES) {
      const way = wayOf(of(set)), end = set.height + way.rise, tilts = Array.from({ length: 201 }, (_, i) => way.at((way.length * i) / 200).tilt ?? 0);
      expect(end).toBeGreaterThanOrEqual(0.3 - 1e-9);
      expect(end).toBeLessThanOrEqual(1.2 + 1e-9);
      expect(Math.max(...tilts.map(Math.abs))).toBeLessThanOrEqual(STEEP + 1e-9);
      for (const s of [0, 0.3, way.length - 0.3, way.length]) expect(way.at(s).tilt).toBeCloseTo(0, 12);
      expect(way.at(0)).toMatchObject({ x: -set.length / 2, z: set.height });
      expect([way.at(way.length).x, way.at(way.length).z]).toEqual([expect.closeTo(set.length / 2, 9), expect.closeTo(end, 9)]);
      // It stops short of what was asked only where that would be too steep, too high or too low.
      if (Math.abs(way.rise - set.rise) > 1e-6) expect(Math.abs(way.tilt) > STEEP - 1e-6 || Math.abs(end - 0.3) < 1e-6 || Math.abs(end - 1.2) < 1e-6).toBe(true);
    }
  });

  it('says how far it goes when it can’t go as far as it was asked to', () => {
    const says = (set: Settings) => new Plant(site(item('slope-1', 0, 0, 0, set))).says('slope-1')?.text;
    expect(says({})).toBe('Empty');
    expect(says({ rise: 0.9, height: 0.3 })).toBe('Rises 0.47 m, a longer one rises more');
    expect(says({ rise: -0.9, height: 1.2 })).toBe('Drops 0.47 m, a longer one drops more');
    expect(says({ rise: 0.9, length: 6 })).toBe('Goes up to 1.2 m at most');
    expect(says({ rise: -0.9, length: 6 })).toBe('Goes down to 0.3 m at most');
    // The next belt is as high as was asked for, so they don't join: that is the reason why goods wait.
    const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['infeed-1'], ['slope-1', { length: 2 }]), item('belt-1', 3.45, 0, 0, { height: 1.2 })));
    plant.advance(20);
    expect(plant.says('slope-1')).toEqual({ state: 'blocked', text: 'Rises 0.31 m, a longer one rises more' });
  });

  it('carries goods that lie on it, not in it and not over it', () => {
    for (const set of SIZES) for (const half of [0.027, 0.15, 0.3]) {
      const way = wayOf(of(set));
      for (let s = half; s < way.length - half; s += 0.05) {
        const { z, tilt } = resting(way, s, half), { x } = way.at(s), under = Array.from({ length: 41 }, (_, i) => way.at(s + half * (i / 20 - 1)));
        const over = Math.min(...under.map((p) => z + (p.x - x) * Math.tan(tilt) - p.z));
        expect(Math.abs(over)).toBeLessThan(0.0006);
      }
    }
  });

  it('takes goods up and down between level conveyors without a touch, also when they wait on it', () => {
    for (const [height, rise, goods] of [[0.3, 0.9, ['carton', 'bar']], [1.2, -0.9, WHAT]] as const) for (const what of goods) {
      const end = height + wayOf(of({ height, rise, length: 3 })).rise;
      const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['infeed-1', { height, what, every: 1 }], ['belt-1', { height }], ['slope-1', { height, rise, length: 3 }], ['belt-2', { height: end, hold: true }], ['outfeed-1', { height: end }])));
      expect(plant.layout.next.size).toBe(4);
      const watch = new Watch(plant);
      for (let i = 0; i < 160; i++) {
        watch.run(0.25);
        if (i === 100) plant.drop(plant.on('belt-2').sort((a, b) => b.at.x - a.at.x)[0]), watch.changed();
        expect(least(plant)).toBeGreaterThan(0.015);
      }
      expect([...watch.wrong]).toEqual([]);
      expect(plant.on('slope-1').length).toBeGreaterThan(3);
    }
  });

  it('brings goods that lie askew and to one side between its rails, bit by bit', () => {
    for (const [y, yaw] of [[0.25, 0.4], [-0.3, -0.5], [0.2, 1.2]]) for (const width of [0.4, 0.6]) {
      const plant = new Plant(site(...chain({ x: -1, y: 0, yaw: 0 }, ['belt-1', { width }], ['slope-1', { width }], ['belt-2', { width, height: 1.2 }]))), g = plant.make('carton', 'belt-1', { x: 99, y: 0, z: 0, yaw: 0 });
      plant.move(g, null, 'hand');
      expect(plant.put(g, 'belt-1', { x: -0.5, y: y * (width / 0.6), z: 0.85, yaw })).toBe(true);
      const watch = new Watch(plant).run(2.7 / 0.3);
      expect(g.on).toBe('slope-1');
      expect(Math.abs(g.at.y) + lengthAlong(g, g.at.yaw + Math.PI / 2) / 2).toBeLessThanOrEqual(clearOf(width) / 2 + 1e-6);
      expect([...watch.run(12).wrong]).toEqual([]);
    }
  });

  it('is made of no more solids than others can look at, each as high as its belt and rails', () => {
    for (const set of SIZES) {
      const it = of(set), all = slope.solids(it), way = wayOf(it);
      expect(all.length).toBeLessThanOrEqual(14);
      for (let s = 0; s <= way.length; s += 0.05) {
        const { x, z } = way.at(s), here = all.filter((b) => b.part === 'slope' && Math.abs(b.at.x - x) <= b.size[0] / 2 + 1e-9), top = Math.max(...here.map((b) => b.at.z + b.size[2]));
        expect(top).toBeGreaterThanOrEqual(z - 1e-9);
        expect(top).toBeLessThan(z + RAILS.up + 0.25);
      }
      expect(portsOf(item('slope-1', 0, 0, 0, set)).map((p) => p.at.z)).toEqual([set.height, expect.closeTo(set.height + way.rise, 9)]);
    }
  });
});
