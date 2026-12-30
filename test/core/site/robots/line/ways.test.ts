/** How an arm gets past a car: over it where that is simple, and else by a way that is searched for bit by bit. */
import { describe, expect, it } from 'vitest';
import { newGood } from '@/core/site/goods';
import { CAR } from '@/core/site/products/car/car';
import { PANELS } from '@/core/site/products/car/panels';
import type { Stop } from '@/core/site/robots/arm/types';
import { Berth } from '@/core/site/robots/line/berth';
import { type Wanted, Ways, searched } from '@/core/site/robots/line/ways';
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
  const at = { x: 1.8, y: 2.2, yaw: -Math.PI / 2 }, arm = bigArm(at, 0.6, undefined, CUPS), LINE = { x: 0, y: 0, yaw: 0 }, plant = new Plant(site(item('station-1', 0, 0)));
  const made = (free = arm) => { const berth = new Berth(free, LINE, [0], CAR), planner = new Planner(plant, free); return { berth, planner, ways: new Ways(plant, free, planner, berth) }; };
  const HOOD: Held = { good: newGood('car/bonnet'), hold: { at: [0, 0, 0], turn: 0, lean: 0, gap: 0, open: 0.12 }, fixed: { R: [0, 0, 1, 0, 1, 0, -1, 0, 0], p: [0.4, 0, 0] } };
  /** Turned to the side, away from the line, and over the car's nose from one side to the other. */
  const turned = (turn: number) => stop([turn, ...arm.ready.slice(1)]), [aside, other] = [-1.3, 1.3].map(turned);
  const goes = ({ ways, planner }: ReturnType<typeof made>, a: Stop, b: Stop, held: Held | null = null, wanted: Wanted = {}) => { for (let n = 1; n < 3000; n++) { plant.advance(1 / 60); planner.begins(); const leg = ways.go(a, b, held, 0, wanted); if (leg !== undefined) return { leg, n }; } throw new Error('thinks for ever'); };

  it('are clear of the car all along, and the same when it goes there again', () => {
    const all = made(), { berth } = all, { leg } = goes(all, aside, other);
    expect(leg).not.toBeNull();
    expect([leg!.at(0), leg!.at(leg!.time)]).toEqual([aside, other].map(({ out }) => out[0].map((v) => expect.closeTo(v, 6))));
    expect(berth.passes(leg!, 0)).toBe(true);
    expect(goes(all, aside, other)).toEqual({ leg, n: 1 });
  });

  it('are looked at pose by pose, with the stretch to the next one, and again when they are taken later', () => {
    let seen: { q: readonly number[]; to?: readonly number[] }[] = [];
    const is = (q: readonly number[], { out: [p] }: Stop) => q.every((v, k) => Math.abs(v - p[k]) < 1e-9);
    /** How often all poses of a way were looked at, one after the other from its first to its last. */
    const whole = () => {
      let from = -1, n = 0;
      seen.forEach(({ q, to }, i) => {
        if (from < 0 || seen[i - 1].to !== q) from = is(q, aside) ? i : -1;
        if (from >= 0 && i > from && !to && is(q, other)) n++;
      });
      return n;
    };
    // Over the car with an empty hand, and a way that has to be searched for with a hood in it.
    for (const held of [null, HOOD]) {
      const all = made({ ...arm, touches: (q, solids, gap, box, to) => { seen.push({ q, to }); return arm.touches(q, solids, gap, box, to); } });
      seen = [];
      const { leg } = goes(all, aside, other, held);
      expect([!!leg, whole()]).toEqual([true, 1]);
      seen = [];
      expect([goes(all, aside, other, held).leg === leg, seen.length]).toEqual([true, 0]);
      for (let t = 0; t < 2; t += 1 / 60) plant.advance(1 / 60);
      expect([goes(all, aside, other, held).leg === leg, whole()]).toEqual([true, 1]);
    }
  });

  it('are found one at a time: the first will do, and it looks for quicker ones later', () => {
    const all = made(), { ways, planner, berth } = all, [from, to] = [1, -1.1].map(turned), legs = [goes(all, from, to, HOOD).leg!];
    for (let n = 0; ways.isOpen && n < 3000; n++) {
      planner.begins();
      ways.goesOn();
      const { leg } = goes(all, from, to, HOOD);
      if (leg !== legs.at(-1)) legs.push(leg!);
    }
    expect([legs.length, ways.isOpen]).toEqual([3, false]);
    expect(legs.map(({ time }) => time)).toEqual(legs.map(({ time }) => time).sort((a, b) => b - a));
    expect(legs.every((leg) => berth.passes(leg, 0, HOOD))).toBe(true);
  });

  it('are searched for side by side, each as soon as if it were the only one', () => {
    const many = (...pairs: [Stop, Stop][]) => {
      const { ways, planner } = made(), found = pairs.map(() => 0);
      for (let n = 1; n < 3000 && found.includes(0); n++) pairs.forEach(([a, b], i) => { planner.begins(); if (!found[i] && ways.go(a, b, HOOD, 0) !== undefined) found[i] = n; });
      return found;
    };
    const there: [Stop, Stop] = [aside, other], back: [Stop, Stop] = [other, aside], alone = [...many(there), ...many(back)];
    expect(Math.min(...alone)).toBeGreaterThan(2);
    expect(many(there, back)).toEqual(alone);
  });

  it('stay out of the way of cars that come and go all along where that is asked, and are kept apart from the others', () => {
    const all = made(), { berth } = all, [from, to] = [-1.6, 1.6].map(turned), { leg: past } = goes(all, from, to, HOOD), { leg: out } = goes(all, from, to, HOOD, { out: true });
    expect([berth.staysOut(past!, HOOD), berth.staysOut(out!, HOOD)]).toEqual([false, true]);
    expect(out!.time).toBeGreaterThan(past!.time);
    expect([goes(all, from, to, HOOD), goes(all, from, to, HOOD, { out: true })]).toEqual([{ leg: past, n: 1 }, { leg: out, n: 1 }]);
    // Folded up on one side and bent over on the other, where no way has to be searched for.
    const [up, down] = [[-1.05, -0.99, -1.32, 0, -1.25, 0.11], [1.57, 0.52, -0.47, 0, -0.59, 0.11]].map(stop);
    expect([false, true].map((isOut) => berth.staysOut(goes(all, up, down, null, { out: isOut }).leg!, null))).toEqual([false, true]);
  });

  it('are none that somebody has something against, nor any that touch the car', () => {
    const all = made();
    expect(goes(all, aside, other, null, { fits: () => false, searches: false }).leg).toBeNull();
    const low = stop([0, 0.9, 0.2, 0, 0.3, 0]);
    expect(all.berth.isBeside(low.out[0], 0, true)).toBe(false);
    expect(goes(all, aside, low).leg).toBeNull();
  });

  it('leave room for what it holds', () => {
    const all = made(), { leg } = goes(all, aside, other, HOOD);
    expect(PANELS.bonnet.size[1]).toBeGreaterThan(1.4);
    expect(all.berth.passes(leg!, 0, HOOD)).toBe(true);
    expect(leg!.time).toBeGreaterThan(goes(all, aside, other).leg!.time - 1e-9);
  });
});
