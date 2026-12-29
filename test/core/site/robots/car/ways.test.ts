/** How an arm gets past a car: over it where that is simple, and else by a way that is searched for bit by bit. */
import { describe, expect, it } from 'vitest';
import { PANELS } from '@/core/site/car/panels';
import { newGood } from '@/core/site/goods';
import type { Stop } from '@/core/site/robots/arm/types';
import { Berth } from '@/core/site/robots/car/berth';
import { type Wanted, Ways, searched } from '@/core/site/robots/car/ways';
import type { Held } from '@/core/site/robots/moves/held';
import { Planner } from '@/core/site/robots/work/planner';
import { Plant } from '@/core/site/run/plant';
import { CUPS, bigArm } from '../../../../support/site/car/big';
import { item, site } from '../../../../support/site/made';

const done = <T>(work: Generator<unknown, T>): T => { for (;;) { const { done: is, value } = work.next(); if (is) return value; } };
const stop = (q: number[]): Stop => ({ out: [q], lean: 0 });

/** Two joints with a wall between them that is open only where the second is raised. */
const chain = { joints: [[-3, 3], [-2, 2]].map((limits) => ({ type: 'hinge', limits })) } as never;

describe('a way that is searched for', () => {
  it('goes round what is there, from where it is to where it goes, and no further than it has to', () => {
    // It looks every so often, so what is there counts as a little larger for it.
    const wall = (more: number) => ([a, b]: number[]) => Math.abs(a) > 0.1 + more || b > 1 + more, free = wall(0), way = done(searched({ chain }, [-1, 0], [1, 0], wall(0.1)))!;
    expect([way[0], way.at(-1)]).toEqual([[-1, 0], [1, 0]]);
    expect(way.length).toBeGreaterThan(2);
    way.slice(1).forEach((q, i) => { for (let u = 0; u <= 1; u += 0.05) expect(free(q.map((v, k) => way[i][k] + u * (v - way[i][k])))).toBe(true); });
    // The first joint would turn all of the arm round its foot.
    expect(Math.max(...way.map(([a]) => Math.abs(a)))).toBeLessThanOrEqual(1.6 + 1e-9);
  });

  it('is none where there is none', () => {
    expect(done(searched({ chain }, [-1, 0], [1, 0], ([a]) => Math.abs(a) > 0.2))).toBeNull();
  });
});

describe('the ways of an arm beside a line', () => {
  const at = { x: 1.8, y: 2.2, yaw: -Math.PI / 2 }, arm = bigArm(at, 0.6, undefined, CUPS), LINE = { x: 0, y: 0, yaw: 0 }, plant = new Plant(site(item('carline-1', 0, 0)));
  const made = (free = arm) => { const berth = new Berth(free, LINE, [0]), planner = new Planner(plant, free); return { berth, planner, ways: new Ways(plant, free, planner, berth) }; };
  /** Turned to the side, away from the line, and over the car's nose from one side to the other. */
  const [aside, other] = [-1.3, 1.3].map((turn) => stop([turn, ...arm.ready.slice(1)]));
  const goes = ({ ways, planner }: ReturnType<typeof made>, a: Stop, b: Stop, held: Held | null = null, wanted: Wanted = {}) => { for (let n = 1; n < 3000; n++) { plant.advance(1 / 60); planner.begins(); const leg = ways.go(a, b, held, 0, wanted); if (leg !== undefined) return { leg, n }; } throw new Error('thinks for ever'); };

  it('are clear of the car all along, and the same when it goes there again', () => {
    const all = made(), { berth } = all, { leg } = goes(all, aside, other);
    expect(leg).not.toBeNull();
    expect([leg!.at(0), leg!.at(leg!.time)]).toEqual([aside, other].map(({ out }) => out[0].map((v) => expect.closeTo(v, 6))));
    expect(berth.passes(leg!, 0)).toBe(true);
    expect(goes(all, aside, other)).toEqual({ leg, n: 1 });
  });

  it('are none that somebody has something against, nor any that touch the car', () => {
    const all = made();
    expect(goes(all, aside, other, null, { fits: () => false, searches: false }).leg).toBeNull();
    const low = stop([0, 0.9, 0.2, 0, 0.3, 0]);
    expect(all.berth.isBeside(low.out[0], 0, true)).toBe(false);
    expect(goes(all, aside, low).leg).toBeNull();
  });

  it('leave room for what it holds', () => {
    const all = made(), { berth } = all, good = newGood('bonnet'), held: Held = { good, hold: { at: [0, 0, 0], turn: 0, lean: 0, gap: 0, open: 0.12 }, fixed: { R: [0, 0, 1, 0, 1, 0, -1, 0, 0], p: [0.4, 0, 0] } };
    const { leg } = goes(all, aside, other, held);
    expect(PANELS.bonnet.size[1]).toBeGreaterThan(1.4);
    if (leg) expect(berth.passes(leg, 0, held)).toBe(true);
    expect(leg?.time ?? 99).toBeGreaterThan(goes(all, aside, other).leg!.time - 1e-9);
  });
});
