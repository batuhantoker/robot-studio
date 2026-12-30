/** Panels on their hangers: they come one after the other to where a robot takes them, and none comes or goes where it can be seen. */
import { describe, expect, it } from 'vitest';
import { matMul, matVec, rodrigues } from '@/core/math/linear/mat3';
import { type Vec3, sub } from '@/core/math/linear/vec';
import { newGood } from '@/core/site/goods';
import type { Made } from '@/core/site/kind';
import { made } from '@/core/site/kinds';
import { type HangerSet, type Hangers, hangers, lineOf } from '@/core/site/line/hangers/conveyor';
import { LOOP, hungAs, hungAt, pitchOf } from '@/core/site/line/hangers/track';
import { isPart, partOf, products, whatOf } from '@/core/site/products/all';
import { CAR } from '@/core/site/products/car/car';
import { Plant } from '@/core/site/run/plant';
import type { Pose } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

/** All that they bring, for everything that is built. */
const SETS = products().flatMap((p) => Object.keys(p.sets).map((brings) => ({ product: p.id, brings }))), PARTS = products().flatMap((p) => p.pieces.map((part) => whatOf(p, part)));
const plantOf = (set = {}) => new Plant(site(item('hangers-1', 0, 0, 0, set)));
const memory = (plant: Plant) => plant.memory('hangers-1') as Hangers;
const front = (plant: Plant) => plant.on('hangers-1').find((g) => plant.free(g));
const next = (plant: Plant, seconds = 12) => { plant.tell('hangers-1', 'next'); plant.advance(seconds); };

/** A place in a panel's own frame, once it hangs like that. */
function hung({ x, y, z, yaw, roll = 0 }: Pose, p: Vec3): { p: Vec3; turned: Vec3 } {
  const turned = matVec(matMul(rodrigues([0, 0, 1], yaw), rodrigues([1, 0, 0], roll)), p);
  return { p: [x + turned[0], y + turned[1], z + turned[2]], turned };
}

describe('the panel conveyor', () => {
  it.each(PARTS)('holds out a %s with its outside to the robot, right before it', (what) => {
    const { at, hold } = partOf(what), pose = hungAt(what, 0), { p: [, y, z] } = hung(pose, sub(hold.p, at)), { turned } = hung(pose, hold.n);
    expect([y, z]).toEqual([expect.closeTo(0, 9), expect.closeTo(LOOP.hold, 9)]);
    // Glass leans as it does on the car.
    expect(turned[0]).toBeGreaterThan(what.startsWith('car/wind') ? 0.7 : 0.9);
  });

  it('goes on by one hanger each time it is told to, and keeps the next one still until it is taken', () => {
    const plant = plantOf({ brings: 'left' }), seen: string[] = [];
    for (let i = 0; i < 7; i++) {
      plant.advance(5);
      const good = front(plant)!;
      seen.push(good.what);
      expect([plant.says('hangers-1')!.text, plant.on('hangers-1').filter((g) => plant.free(g)).length]).toEqual([`${partOf(good.what).label} is ready`, 1]);
      expect(plant.take(good, null, 'main')).toBe(true);
      plant.drop(good);
      next(plant);
    }
    expect(seen).toEqual(['door-front-left', 'door-rear-left', 'bonnet', 'door-front-left', 'door-rear-left', 'bonnet', 'door-front-left'].map((part) => whatOf(CAR, part)));
  });

  it('gives nothing away while it moves, and does nothing it is told then', () => {
    const plant = plantOf();
    plant.tell('hangers-1', 'next');
    plant.advance(1);
    expect([front(plant), memory(plant).n, plant.orders('hangers-1')]).toEqual([undefined, 1, []]);
    plant.tell('hangers-1', 'next');
    plant.advance(12);
    expect([memory(plant).n, plant.orders('hangers-1').map((o) => o.id)]).toEqual([1, ['next']]);
  });

  it.each(SETS)('hangs $brings of a $product on and takes them off only inside its box', (some) => {
    const set = { ...some, length: 4 }, plant = plantOf(set), { panels, box } = lineOf(made(hangers, { set }).set as HangerSet), were = new Map<string, Pose>();
    const isIn = (what: string, { x }: Pose) => { const { front, back } = { front: pitchOf([what]) / 2 - 0.225, back: pitchOf([what]) / 2 - 0.225 }; return x - back > -4 - box - 0.01 && x + front < -4 + 0.01; };
    for (let i = 0; i < 9 * 60 * 4; i++) {
      if (i % 540 === 0) plant.tell('hangers-1', 'next');
      plant.advance(1 / 60);
      const now = new Map(plant.on('hangers-1').map((g) => [g.id, g]));
      for (const [id, g] of now) if (!were.has(id) && i) expect([g.what, isIn(g.what, g.at)]).toEqual([g.what, true]);
      for (const [id, at] of were) if (!now.has(id)) expect([id, isIn(id.replace(/-\d+$/, ''), at)]).toEqual([id, true]);
      were.clear();
      for (const [id, g] of now) were.set(id, { ...g.at });
    }
    expect(panels.every(isPart)).toBe(true);
  });

  it.each(SETS)('takes as much room as $brings of a $product', (set) => {
    const it = made(hangers, { set }) as Made<HangerSet>, { at, size } = hangers.solids(it).find((s) => s.part === 'hangers')!, { panels } = lineOf(it.set);
    for (const { low, high, in: inner, out } of panels.map(hungAs)) {
      expect([low, high]).toEqual([expect.closeTo(Math.max(low, at.z), 9), expect.closeTo(Math.min(high, at.z + size[2]), 9)]);
      expect(LOOP.r + Math.max(inner, out)).toBeLessThanOrEqual(size[1] / 2);
    }
  });

  it.each(SETS)('leaves air between $brings of a $product all the way round', (set) => {
    const { panels, pitch } = lineOf(made(hangers, { set }).set as HangerSet);
    /** Some places all over the box of a panel, as seen from above. */
    const all = (what: string, s: number) => {
      const { size: [l, w, h] } = partOf(what), pose = hungAt(what, s), steps = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
      return steps.flatMap((u) => steps.flatMap((v) => [0, h].map((z) => hung(pose, [(u - 0.5) * l, (v - 0.5) * w, z]).p)));
    };
    let least = Infinity;
    for (let s = -3; s < 3; s += 0.2) for (const [i, what] of panels.entries()) {
      const other = panels[(i + 1) % panels.length], a = all(what, s), b = all(other, s - pitch);
      for (const p of a) for (const q of b) least = Math.min(least, Math.hypot(p[0] - q[0], p[1] - q[1]));
    }
    expect(least).toBeGreaterThan(0.25);
  });

  it('takes a panel back only onto the hanger it came from', () => {
    const plant = plantOf({ brings: 'left' }), door = front(plant)!, { at } = door, pose = { ...at };
    plant.take(door, null, 'main');
    expect(plant.put(newGood('car/bonnet', 'other'), 'hangers-1', hungAt('car/bonnet', 0))).toBe(false);
    expect([plant.put(door, 'hangers-1', pose), front(plant)]).toEqual([true, door]);
    plant.advance(0.1);
    expect(door.at).toEqual(pose);
    plant.take(door, null, 'main');
    next(plant);
    expect(plant.put(door, 'hangers-1', pose)).toBe(false);
  });

  it('brings parts of cars, which aren’t counted as parts that come in', () => {
    const plant = plantOf();
    for (let i = 0; i < 3; i++) next(plant);
    const good = front(plant)!;
    plant.take(good, null, 'main');
    plant.advance(1);
    plant.drop(good);
    expect([plant.tally.came, plant.tally.went, plant.tally.onTheWay]).toEqual([0, 0, []]);
    expect(plant.tally.of('hangers-1').parts).toBeGreaterThan(0);
  });
});
