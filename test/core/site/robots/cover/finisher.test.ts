/** A robot at work on a part, all over it. */
import { describe, expect, it } from 'vitest';
import { between } from '@/core/math/linear/segment';
import { applyTransform } from '@/core/math/linear/transform';
import { type Vec3, norm, sub } from '@/core/math/linear/vec';
import { moved, without } from '@/core/site/edit/change';
import { pointsAt } from '@/core/site/robots/arm/aim';
import type { Finisher } from '@/core/site/robots/cover/finisher';
import type { Plant } from '@/core/site/run/plant';
import type { Covers } from '@/core/site/surface/finishes';
import { countOf } from '@/core/site/surface/patch';
import type { Work } from '@/core/site/surface/work';
import type { Settings } from '@/core/site/types';
import { type Worker, runs, staffed } from '../../../../support/site/arms';
import { item } from '../../../../support/site/made';

const SAND: Covers = { does: 'sand', wide: 0.067 }, PAINT: Covers = { does: 'paint', wide: 0.064 }, PART = { part: 'panel', length: 0.5, width: 0.3, lean: 45, low: 0.6, every: 5 };
const at = (y = 0, x = 0.7) => ({ x, y, yaw: Math.PI }), by = (covers: Covers, y = 0, set: Settings = { on: 'holder-1' }): Worker => ({ at: at(y), set, arm: { covers } });
const bench = (...crew: Worker[]): Plant => staffed([item('holder-1', 0, 0, 0, PART)], ...crew);
const robot = (plant: Plant, key = 'main') => plant.team.worker(key) as Finisher, part = (plant: Plant) => plant.memory('holder-1') as Work;
const patchOn = ({ layout: { items } }: Plant) => { const { kind, it } = items.get('holder-1')!; return kind.surface!(it); };
/** How far a place on the stage is from the part, whose holder stands at the origin (m). */
function offPart(plant: Plant, p: Vec3): number {
  const { dots } = patchOn(plant);
  let least = Infinity;
  for (let k = 0; k < dots.length; k += 3) least = Math.min(least, norm(sub(p, [dots[k], dots[k + 1], dots[k + 2]])));
  return least;
}
/** Seconds until something is so. */
function until(plant: Plant, is: () => boolean, most = 120): number {
  const { time } = plant;
  while (!is() && plant.time - time < most) plant.advance(1 / 60);
  return plant.time - time;
}

describe('a robot that sands', () => {
  it('goes all over a part, which is changed for the next then, and over that as well', () => {
    const plant = bench(by(SAND)), goes = until(plant, () => part(plant).is === 'goes');
    expect(goes).toBeLessThan(60);
    expect(part(plant).done.sand! / countOf(patchOn(plant))).toBeGreaterThan(0.98);
    expect([plant.tally.went, plant.tally.of('main').parts, plant.team.says('main')!.text]).toEqual([1, 1, 'Waits for the next part']);
    until(plant, () => part(plant).n === 2 && !!part(plant).done.sand);
    expect(plant.team.says('main')).toMatchObject({ state: 'works', text: 'Sands the part' });
  });

  it('has its tool on the part for as long as that runs, and touches nothing with the rest', () => {
    const plant = bench(by(SAND)), w = robot(plant), { solids } = plant.layout.items.get('holder-1')!;
    let ran = 0, off = 0, i = 0;
    runs(plant, 45, () => {
      if (i++ % 6) return;
      const tip = applyTransform(w.arm.base, pointsAt(w.arm, w.q).p);
      if (w.runs) [ran, off] = [ran + 1, Math.max(off, offPart(plant, tip))];
      expect(w.arm.touches(w.q, solids, 0)).toBe(false);
    });
    expect(ran).toBeGreaterThan(200);
    // From the middle between four dots it is no further than that.
    expect(off).toBeLessThan(0.016);
  });

  it('goes no faster over it than that takes', () => {
    const plant = bench(by(SAND)), w = robot(plant);
    let was: Vec3 | null = null, fastest = 0;
    runs(plant, 30, () => {
      const { p } = pointsAt(w.arm, w.q);
      if (was && w.runs) fastest = Math.max(fastest, 60 * norm(sub(p, was)));
      was = w.runs ? p : null;
    });
    expect(fastest).toBeLessThan(1.05 * w.finish.pace);
    expect(fastest).toBeGreaterThan(0.9 * w.finish.pace);
  });

  it('goes on with the same part at another speed', () => {
    const plant = bench(by(SAND)), w = robot(plant);
    until(plant, () => (part(plant).done.sand ?? 0) > 100);
    const { done: { sand: before }, n } = part(plant);
    plant.refit({ ...plant.layout.site, robots: [{ ...plant.layout.site.robots![0], set: { on: 'holder-1', speed: 200 } }] });
    expect([w.finish.pace, part(plant).n, part(plant).done.sand! >= before!]).toEqual([0.2, n, true]);
    const left = until(plant, () => part(plant).is === 'goes');
    const slow = bench(by(SAND));
    until(slow, () => (part(slow).done.sand ?? 0) > 100);
    expect(left / until(slow, () => part(slow).is === 'goes')).toBeLessThan(0.75);
    expect(plant.team.says('main')!.text).toBe('Waits for the next part');
  });

  it('begins anew with another part, and goes on after it was carried elsewhere', () => {
    const plant = bench(by(SAND)), { site } = plant.layout;
    until(plant, () => (part(plant).done.sand ?? 0) > 100);
    plant.refit({ ...site, items: [{ ...site.items[0], set: { ...PART, lean: 40 } }] });
    expect(part(plant).done).toEqual({});
    until(plant, () => (part(plant).done.sand ?? 0) > 200);
    const before = part(plant).done.sand!;
    plant.refit(moved(plant.layout.site, { 'holder-1': { x: 0.02, y: 0.03, yaw: 0.05 } }));
    expect(until(plant, () => part(plant).is === 'goes')).toBeLessThan(60);
    expect(before).toBeGreaterThan(200);
    expect(plant.tally.went).toBe(1);
  });

  it('says what is wrong when there is nothing to work on, it can’t get there, or its tool is for something else', () => {
    const plant = bench(by(SAND)), far = bench({ ...by(SAND), at: at(0, 3) }), other = staffed([item('holder-1', 0, 0, 0, PART), item('table-1', 0, 3)], by(SAND, 0, { from: 'table-1' })), holds = bench({ ...by(SAND), arm: {} });
    runs(plant, 3);
    plant.refit({ ...without(plant.layout.site, ['holder-1']), robots: plant.layout.site.robots });
    for (const p of [plant, far, other, holds]) runs(p, 3);
    expect([plant, far, other, holds].map((p) => p.team.says('main'))).toEqual(['Has nothing to work on', 'Can’t reach Part holder', 'Its tool can’t hold things', 'Its tool can’t sand, paint or scan'].map((text) => ({ state: 'blocked', text })));
    expect(far.says('holder-1')!.state).toBe('waits');
  });
});

it('is through with a part of which all is done but what it finds no way to, and says so where that is all of it', () => {
  for (const isBegun of [true, false]) {
    const plant = bench(by(SAND)), m = part(plant), w = robot(plant), wasOpen = w.arm.touches;
    until(plant, () => !!m.job);
    if (isBegun) {
      // All but the lowest row, by somebody else.
      m.coats.sand!.fill(1, patchOn(plant).along * 3);
      m.done.sand = m.coats.sand!.filter(Boolean).length;
    }
    // A cage stands round the part that it doesn't get through.
    w.arm.touches = (q, solids, gap) => { const far = offPart(plant, applyTransform(w.arm.base, pointsAt(w.arm, q).p)); return (far > 0.1 && far < 0.25) || wasOpen(q, solids, gap); };
    until(plant, () => !!plant.tally.went, 5);
    expect([plant.tally.went, plant.team.says('main')!.text]).toEqual(isBegun ? [1, 'Waits for the next part'] : [0, 'Finds no way to Part holder']);
  }
});

describe('two robots at one part', () => {
  it('wait for each other’s work: it is sanded before it is painted', () => {
    const plant = bench(by(PAINT, 0.3), by(SAND, -0.3));
    until(plant, () => part(plant).job === 'sand' && !!part(plant).done.sand);
    expect(plant.team.says('main')!.text).toMatch(/Waits until it is sanded|Lets another robot pass/);
    until(plant, () => part(plant).job === 'paint');
    expect(robot(plant, 'r2').mate.through).toBe(1);
    until(plant, () => part(plant).is === 'goes');
    expect(part(plant)).toMatchObject({ past: [{ does: 'sand' }, { does: 'paint' }], n: 1 });
  });

  it('share it when they do the same, are through together, and never touch', () => {
    const plant = staffed([item('holder-1', 0, 0, 0, { ...PART, length: 1.2 })], by(SAND, 0.4), by(SAND, -0.4)), [a, b] = ['main', 'r2'].map((key) => robot(plant, key));
    let near = Infinity;
    const time = until(plant, () => {
      const [m, n] = [a, b].map((w) => w.arm.bars(w.q));
      for (const [i, p] of m.entries()) for (const [j, q] of n.entries()) if (i + j) near = Math.min(near, between(p.from, p.to, q.from, q.to) - p.wide - q.wide);
      return part(plant).is === 'goes';
    }, 200);
    expect(near).toBeGreaterThan(0.04);
    expect(time).toBeLessThan(150);
    expect(part(plant).done.sand! / countOf(patchOn(plant))).toBeGreaterThan(0.9);
    for (const key of ['main', 'r2']) expect([plant.tally.of(key).parts, plant.tally.of(key).works > 0.3]).toEqual([1, true]);
  });
});
