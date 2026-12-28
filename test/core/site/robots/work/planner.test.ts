/** What a planner makes of its moments to think. */
import { describe, expect, it } from 'vitest';
import type { Stop } from '@/core/site/robots/arm/types';
import { Planner } from '@/core/site/robots/work/planner';
import { Plant } from '@/core/site/run/plant';
import type { Covers } from '@/core/site/surface/finishes';
import { armAt } from '../../../../support/site/arms';
import { site } from '../../../../support/site/made';

it('goes back the way it came where no other way is any good', () => {
  const arm = armAt({ x: 0, y: 0, yaw: 0 }), planner = new Planner(new Plant(site()), arm), turned = (first: number) => [first, ...arm.ready.slice(1)], round = turned(2);
  const stop = (first: number, back?: Stop['back']): Stop => ({ out: [turned(first)], lean: 0, further: [], back }), [from, to] = [-0.5, 0.5].map((v) => stop(v, () => ({ over: [round], ready: [] })));
  const asks = (a: Stop, b: Stop) => { for (;;) { planner.begins(); const leg = planner.trip(a, b, { gap: 0.1 }, { long: true, fits: (l) => Array.from({ length: 200 }, (_, i) => l.at((i / 199) * l.time)[0]).some((v) => v > 1.8) }); if (leg !== undefined) return leg; } };
  const leg = asks(from, to)!;
  expect([leg.at(0), leg.at(leg.time)]).toEqual([from.out[0], to.out[0]]);
  expect(asks(stop(-0.5), stop(0.5))).toBeNull();
});

it('looks all the way with a tool that works on parts, and at every other pose with one that holds things', () => {
  const arm = armAt({ x: 0, y: 0, yaw: 0 }), at = (first: number): Stop => ({ out: [[first, ...arm.ready.slice(1)]], lean: 0 });
  const looks = (covers?: Covers): [from: number, to?: number][] => {
    const all: [number, number?][] = [], planner = new Planner(new Plant(site()), { ...arm, covers, touches: (q, _solids, _gap, _held, to) => { all.push([q[0], to?.[0]]); return false; } });
    planner.begins();
    expect(planner.trip(at(-0.5), at(0.5), { gap: 0.1 }, { swings: true })).toBeTruthy();
    return all;
  };
  const [works, holds] = [looks({ does: 'sand', wide: 0.067 }), looks()];
  expect(works.slice(1).map(([from]) => from)).toEqual(works.slice(0, -1).map(([, to]) => to));
  expect([works[0][0], works.at(-1)![0]]).toEqual([-0.5, 0.5]);
  expect(holds.every(([, to]) => to === undefined)).toBe(true);
  expect(Math.abs(works.length - 2 * holds.length)).toBeLessThan(3);
});

describe('a thought that takes many moments', () => {
  it('comes to its end, though what was found shut at its start is long ago by then', () => {
    const plant = new Plant(site()), arm = armAt({ x: 0, y: 0, yaw: 0 }), planner = new Planner(plant, { ...arm, touches: () => true }), at = (first: number): Stop => ({ out: [[first, ...arm.ready.slice(1)]], lean: 0 });
    const from = at(-0.5), to = at(0.5);
    let moments = 0, says: unknown;
    while (says === undefined && moments < 100) {
      planner.begins();
      says = planner.trip(from, to, { gap: 0.1 });
      // So much later that all would be tried again, had it begun anew.
      plant.advance(5);
      moments++;
    }
    expect(says).toBeNull();
    expect(moments).toBeGreaterThan(5);
    expect(moments).toBeLessThan(20);
  });

  it('and the next one tries again', () => {
    const plant = new Plant(site()), arm = armAt({ x: 0, y: 0, yaw: 0 }), from: Stop = { out: [[-0.5, ...arm.ready.slice(1)]], lean: 0 }, to: Stop = { out: [[0.5, ...arm.ready.slice(1)]], lean: 0 };
    let shut = true;
    const planner = new Planner(plant, { ...arm, touches: () => shut }), asks = () => { for (let i = 0; ; i++) { planner.begins(); const leg = planner.trip(from, to, { gap: 0.1 }); if (leg !== undefined || i > 100) return leg; } };
    expect(asks()).toBeNull();
    shut = false;
    expect(asks()).toBeNull();
    plant.advance(5);
    expect(asks()).toBeTruthy();
  });
});
