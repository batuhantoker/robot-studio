/** Two robots at work on the same part. */
import { describe, expect, it } from 'vitest';
import { between } from '@/core/math/linear/segment';
import { staffed } from '../../../../support/site/arms';
import { PAINT, PART, SAND, at, bench, by, part, robot, sanded, until } from '../../../../support/site/holder';
import { item } from '../../../../support/site/made';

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
    expect(sanded(plant)).toBeGreaterThan(0.9);
    for (const key of ['main', 'r2']) expect([plant.tally.of(key).parts, plant.tally.of(key).works > 0.3]).toEqual([1, true]);
  });

  it('get it done wherever they stand, and never stand still', () => {
    const PLACES = [[0.6, 0.5, 0.6, -0.5], [0.6, 0.35, 0.7, -0.5], [0.75, 0.5, 0.55, -0.2]], shares: number[] = [];
    for (const does of [SAND, PAINT]) for (const [ax, ay, bx, y] of PLACES) {
      const plant = staffed([item('holder-1', 0, 0, 0, { ...PART, length: 0.9 })], { ...by(SAND), at: at(ay, ax) }, { ...by(does), at: at(y, bx) });
      until(plant, () => part(plant).is === 'goes' || ['main', 'r2'].some((key) => plant.team.says(key)!.state === 'blocked'), 400);
      const all = [ax, ay, bx, y, does.does, ...['main', 'r2'].map((key) => plant.team.says(key)!.text)];
      expect([...all, part(plant).is]).toEqual([...all, 'goes']);
      shares.push(sanded(plant));
    }
    // One sands alone where the other paints.
    expect([Math.min(...shares.slice(0, 3)) > 0.85, Math.min(...shares) > 0.55]).toEqual([true, true]);
  });

  it('go on without each other when one doesn’t get out of the way', () => {
    const plant = staffed([item('holder-1', 0, 0, 0, { ...PART, length: 0.9 })], by(SAND, 0.4), by(SAND, -0.4)), two = robot(plant, 'r2');
    until(plant, () => (part(plant).done.sand ?? 0) > 200);
    // It stops for good wherever it is on the part.
    until(plant, () => two.runs);
    Object.assign(two, { step: () => {}, leg: null });
    const time = until(plant, () => (robot(plant) as unknown as { turn: number }).turn === 0 && plant.team.says('main')!.text === 'Waits for the next part', 600);
    expect(time).toBeLessThan(500);
    expect(sanded(plant)).toBeGreaterThan(0.3);
  });

  it('keep out of each other’s way: one that is through stays aside until the other is', () => {
    const plant = staffed([item('holder-1', 0, 0, 0, PART)], by(PAINT, 0.35), by(SAND, -0.35)), sander = robot(plant, 'r2');
    until(plant, () => part(plant).job === 'paint' && robot(plant).says.state === 'works', 200);
    const poses: string[] = [];
    until(plant, () => { if (!robot(plant).lets && plant.time % 1 < 1 / 60) poses.push(sander.q.map((v) => v.toFixed(2)).join()); return part(plant).is === 'goes'; }, 200);
    // It goes out of the way once, and doesn't come back meanwhile.
    expect(new Set(poses.slice(5)).size).toBeLessThan(4);
  });
});
