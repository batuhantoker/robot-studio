/** What an arm beside a line for cars may do: keep off the car that stands there, and out of the way of those that come. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { rng } from '@/core/math/random/rng';
import { RIDES } from '@/core/site/line/places/size';
import { CAR } from '@/core/site/products/car/car';
import type { Arm, Bar, Leg } from '@/core/site/robots/arm/types';
import { Berth } from '@/core/site/robots/line/berth';
import { type Unit, unitsAt } from '@/core/site/robots/line/units';

const LINE = { x: 10, y: 5, yaw: Math.PI / 2 };

/** An arm that is a single bar from beside the line to a place that is told by its joints, in the frame of the line. */
function berth(bar: Partial<Bar> = {}, welds = false, others: readonly Unit[] = []): Berth {
  const on = ([x, y, z]: Vec3): Vec3 => [LINE.x - y, LINE.y + x, z], arm = { bars: ([x, y, z]: number[]) => [{ from: on([x, 2.4, z]), to: on([x, y, z]), wide: 0.1, ...bar }], welds };
  // The tip of the tool is where the bar ends.
  Object.assign(arm, { chain: { base: { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] }, tip: { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] }, joints: [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((axis, i) => ({ name: `${i}`, type: 'slide', fixed: { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] }, axis, limits: [-9, 9], q0: 0 })) }, tool: { approach: [0, 0, -1], side: [1, 0, 0], beyond: 0 } });
  return new Berth(arm as unknown as Arm, LINE, [0, 2], CAR, others);
}
const way = (from: Vec3, to: Vec3, time = 2): Leg => ({ time, at: (t) => from.map((v, k) => v + (t / time) * (to[k] - v)) });

describe('a berth', () => {
  it('is free for cars to pass where an arm keeps to the side or high up', () => {
    expect(berth().isOut([0, 1.3, 1])).toBe(true);
    expect(berth().isOut([0, 1.0, 1])).toBe(false);
    expect(berth().isOut([0, 0, 2.6])).toBe(true);
  });

  it('knows how near an arm comes to the car, wherever that stops', () => {
    expect(berth().isBeside([0, 1.1, 1.1], 0)).toBe(true);
    expect(berth().isBeside([0, 0.7, 1.1], 0)).toBe(false);
    // Past its nose, and past the tail of one that stands further on.
    expect([berth().isBeside([2.6, 0, 1], 0), berth().isBeside([2.6, 0, 1], 1)]).toEqual([true, false]);
  });

  it('looks closer where a bar is only a rough outline', () => {
    const near: Partial<Bar> = { wide: 0.6 };
    expect(berth(near).isBeside([0, 1.2, 1], 0)).toBe(false);
    expect(berth({ ...near, fine: () => [{ from: [LINE.x - 2, LINE.y, 1], to: [LINE.x - 1.3, LINE.y, 1], wide: 0.1 }] }).isBeside([0, 1.2, 1], 0)).toBe(true);
  });

  it('lets a tool into the car only where it is at work, and an arm never', () => {
    const into = way([0, 1.6, 1.1], [0, 0.7, 1.1]), past = way([-1, 1.6, 1.1], [1, 1.6, 1.1]), through = way([-0.9, 0.7, 1.1], [0.9, 0.7, 1.1]);
    expect([into, past, through].map((leg) => berth({}, true).passes(leg, 0))).toEqual([false, true, false]);
    expect([into, past, through].map((leg) => berth({ tool: true }, true).passes(leg, 0))).toEqual([true, true, false]);
    // One that never reaches round a sheet has no business in there at all.
    expect(berth({ tool: true }).passes(into, 0)).toBe(false);
  });

  it('keeps off cars at the places next to it as well', () => {
    const next = unitsAt({ ...LINE, y: LINE.y + 6 }, [0], CAR);
    expect([berth().isBeside([6, 0.7, 1.1], 0), berth({}, false, next).isBeside([6, 0.7, 1.1], 0), berth({}, false, next).isBeside([6, 1.2, 1.1], 0)]).toEqual([true, false, true]);
  });

  it('says the same of one that is far off as of one that is looked at closely', () => {
    const next = rng(5), any = (lo: number, hi: number) => lo + (hi - lo) * next(), said = [0, 0];
    for (let i = 0; i < 4000; i++) {
      const [x, y, z, wide] = [any(-3.5, 3.5), any(0, 2.2), any(0.4, 2.6), any(0.03, 0.5)], is = berth({ wide }).isBeside([x, y, z], 0), n = Math.ceil((2.4 - y) / 0.08);
      const clear = Array.from({ length: n + 1 }, (_, k): Vec3 => [x, 2.4 + (k / n) * (y - 2.4), z - RIDES]).every((p) => CAR.off(p) > wide + 0.03);
      expect([x, y, z, wide, is]).toEqual([x, y, z, wide, clear]);
      said[Number(is)]++;
    }
    expect(Math.min(...said)).toBeGreaterThan(500);
  });

  it('knows from when on an arm that leaves is out of the way', () => {
    const [out, back] = [way([0, 0.6, 1], [0, 1.6, 1]), way([0, 1.6, 1], [0, 0.6, 1])];
    // Cars need 1.05 m to the side, and its own half of that is 0.1.
    expect(berth().outFrom(out, null)).toBeCloseTo(1.1, 1);
    expect(berth().outFrom(back, null)).toBe(Infinity);
    expect(berth().outFrom(way([-1, 1.6, 1], [1, 1.6, 1]), null)).toBe(0);
    expect([out, back, way([-1, 1.6, 1], [1, 1.6, 1])].map((leg) => berth().staysOut(leg, null))).toEqual([false, false, true]);
    expect([berth().outFrom([0, 1.6, 1], null), berth().outFrom([0, 0.6, 1], null)]).toEqual([0, Infinity]);
  });
});
