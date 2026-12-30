/** What a robot works out for each panel: how it holds it, takes it off its hanger, brings it over and puts it on, or why it can't. */
import { describe, expect, it } from 'vitest';
import { type Transform, applyTransform, compose, invert } from '@/core/math/linear/transform';
import { type Vec3, norm, sub } from '@/core/math/linear/vec';
import { out } from '@/core/site/frames';
import { newGood } from '@/core/site/goods';
import { hungAt } from '@/core/site/line/hangers/track';
import { partOf, whatOf } from '@/core/site/products/all';
import { CAR } from '@/core/site/products/car/car';
import type { Arm } from '@/core/site/robots/arm/types';
import { endOf } from '@/core/site/robots/arm/upright';
import { Berth } from '@/core/site/robots/line/berth';
import { Fits } from '@/core/site/robots/line/fit/fits';
import { elsewhereOf, graspsOf } from '@/core/site/robots/line/fit/grasps';
import { holdOf } from '@/core/site/robots/line/fit/stands';
import type { Setting } from '@/core/site/robots/line/fit/whole';
import { Ways } from '@/core/site/robots/line/ways';
import { carriedTo, frameOf } from '@/core/site/robots/moves/held';
import { Planner } from '@/core/site/robots/work/planner';
import { Plant } from '@/core/site/run/plant';
import { CUPS, JAWS, bigArm } from '../../../../../support/site/car/big';
import { item, site } from '../../../../../support/site/made';

const FOOT = { x: 1.8, y: 2.2, yaw: -Math.PI / 2 }, FRONT = { x: FOOT.x - 2.2, y: FOOT.y + 1.8, yaw: -Math.PI / 2 }, own = (part: string) => whatOf(CAR, part), LEFT = ['door-front-left', 'door-rear-left', 'bonnet'];
/** The plan of an arm for these panels, with the front of their conveyor there. */
function fits(some: readonly string[] = LEFT, { arm = bigArm(FOOT, 0.6, undefined, CUPS), front = FRONT, ...more }: { arm?: Arm; front?: typeof FRONT } & Partial<Setting> = {}) {
  const plant = new Plant(site(item('station-1', 0, 0), item('hangers-1', front.x, front.y, front.yaw, { brings: 'left' }))), berth = new Berth(arm, { x: 0, y: 0, yaw: 0 }, [0], CAR), planner = new Planner(plant, arm), ways = new Ways(plant, arm, planner, berth);
  const hung = new Map(some.map(own).map((what): [string, Transform] => [what, frameOf(out(front, hungAt(what, 0)))])), plan = new Fits({ arm, planner, berth, ways, hung, share: some.map((what) => ({ i: CAR.pieces.indexOf(what), stop: 0 })), ...more });
  let n = 0;
  for (; !plan.isReady && n < 5000; n++) {
    plant.advance(1 / 60);
    planner.begins();
    plan.goesOn();
  }
  return { arm, plan, berth, hung, n };
}
const nearly = ({ R, p }: Transform, to: Transform, by = 1e-3) => { expect(norm(sub(p, to.p))).toBeLessThan(by); R.forEach((v, k) => expect(Math.abs(v - to.R[k])).toBeLessThan(by)); };

describe('a plan for panels', () => {
  const { arm, plan, berth, hung, n } = fits();

  it('has a way for each of them, worked out bit by bit', () => {
    expect([plan.own.length, plan.gets, plan.fails]).toEqual([3, 3, []]);
    expect(plan.all.map(({ what }) => what)).toEqual(LEFT.map(own));
    expect(n).toBeGreaterThan(20);
  });

  it('takes each one as it hangs, and has it right in its place on the car', () => {
    for (const { what, fixed, touch, has, off, there } of plan.all) {
      const hangs = hung.get(what)!, [{ R, p }] = berth.units, at = (q: readonly number[]) => carriedTo(arm, q, fixed);
      expect(touch.out[0]).toEqual(has.out[0]);
      nearly(at(touch.out[0]), hangs);
      nearly(at(there.out[0]), compose({ R, p }, { R: berth.units[0].R, p: partOf(what).at }));
      // Up off its hooks first, and then away from the conveyor: a door leans, so that is down a little.
      const lifted = at(off.out[0]).p, away = applyTransform({ R: hangs.R, p: [0, 0, 0] }, partOf(what).hold.n);
      expect(at(has.out[1]).p[2] - hangs.p[2]).toBeCloseTo(0.03, 3);
      expect(lifted[2] - hangs.p[2]).toBeGreaterThan(0.03);
      expect(sub(lifted, hangs.p).reduce((sum, v, k) => sum + v * away[k], 0)).toBeGreaterThan(0.4);
    }
  });

  it('is out of the way of cars until one stands there, and joins up', () => {
    for (const { near, off, fixed, what, on, leaves, lifts, lowers, in: puts, out: goes, touch, before, there } of plan.all) {
      const held = { good: newGood(what), hold: holdOf(arm), fixed };
      expect([berth.isOut(near.out[0]), berth.isOut(off.out[0], held)]).toEqual([true, true]);
      const ends = [on, leaves, lifts, lowers, puts, goes].map((leg) => [leg.at(0), leg.at(leg.time)]), stops = [[near, touch], [touch, near], [touch, off], [off, touch], [before, there], [there, before]].map((pair) => pair.map((s) => s.out[0]));
      ends.forEach((pair, i) => pair.forEach((q, k) => q.forEach((v, j) => expect(v).toBeCloseTo(stops[i][k][j], 6))));
      expect(Math.min(on.time, lifts.time, puts.time)).toBeGreaterThan(0.5);
    }
  });

  it('keeps hold of what is in its hand already just as it has it', () => {
    const [, was] = plan.all, held = { good: newGood(was.what), hold: holdOf(arm), fixed: was.fixed }, again = fits(LEFT, { held }).plan.all.find(({ what }) => what === was.what)!;
    nearly(again.fixed, was.fixed, 5e-3);
  });
});

describe('a hood', () => {
  /** Where on it the arm holds it, from the middle of the car to the left, and by which of its poses. */
  const heldAt = (y: number) => {
    const { arm, plan: { all: [fit] }, hung } = fits(['bonnet'], { arm: bigArm({ ...FOOT, y }, 0.6, undefined, CUPS), front: { ...FRONT, y: y + 1.8 } });
    return applyTransform(invert(hung.get(own('bonnet'))!), applyTransform(arm.base, endOf(arm, fit.touch.out[0]).p));
  }, best = graspsOf(CUPS, own('bonnet'));

  it('is held where that is best, and nearer to the arm only where it doesn’t get there by that', () => {
    const [near, further, far] = [2.2, 2.4, 2.6].map(heldAt), off = (p: Vec3) => Math.min(...best.map((way) => norm(sub(way.p, p))));
    expect(off(near)).toBeLessThan(1e-3);
    expect([off(further) > 0.05, off(far) > off(further), far[1] - near[1] > 0.05]).toEqual([true, true, true]);
    expect(elsewhereOf(CUPS, own('bonnet')).some((way) => norm(sub(way.p, far)) < 1e-3)).toBe(true);
  });

  it('stays out of reach further away, and that is still told by its best hold', () => {
    const { plan } = fits(['bonnet'], { arm: bigArm({ ...FOOT, y: 3 }, 0.6, undefined, CUPS), front: { ...FRONT, y: 4.8 } });
    expect(plan.fails).toEqual([{ what: own('bonnet'), why: 'unit' }]);
  });
});

describe('a panel that it can’t put on', () => {
  it.each<[string, string, Parameters<typeof fits>[1]]>([
    ['holds', 'wheel-front-left', {}], ['holds', 'door-front-left', { arm: bigArm(FOOT, 0.6, undefined, { ...CUPS, cups: CUPS.cups!.map(([x, z, r]) => [3 * x, 3 * z, r]) }) }],
    ['heavy', 'door-front-left', { arm: { ...bigArm(FOOT, 0.6, undefined, CUPS), lifts: 16 } }],
    ['holds', 'door-front-left', { arm: bigArm(FOOT, 0.6, undefined, JAWS) }], ['hanger', 'door-front-left', { front: { ...FRONT, y: FRONT.y + 3 } }], ['unit', 'door-rear-right', {}],
  ])('is told by why: %s (%s)', (why, what, set) => {
    const { plan } = fits([what], set);
    expect([plan.isReady, plan.own.length, plan.gets, plan.fails]).toEqual([true, 1, 0, [{ what: own(what), why }]]);
  });

  it('is told by what it lacks where another place doesn’t help', () => {
    const jaws = { arm: bigArm(FOOT, 0.6, undefined, JAWS) }, weak = { arm: { ...bigArm(FOOT, 0.6, undefined, CUPS), lifts: 16 } }, lacks = (what: string[], set = {}) => fits(what, set).plan.lacks;
    const apart = { arm: bigArm(FOOT, 0.6, undefined, { ...CUPS, cups: CUPS.cups!.map(([x, z, r]) => [3 * x, 3 * z, r]) }) };
    expect([lacks(['wheel-front-left']), lacks(['door-front-left'], jaws), lacks(['windscreen']), lacks(['door-front-left'], apart), lacks(['door-front-left'], weak)]).toEqual(['bolts', 'cups', 'nozzle', 'hold', 'strength']);
    // A place where it gets to all of them, or to more of them, helps with some.
    expect([lacks(['door-rear-right']), lacks(['door-front-left', 'door-rear-right'], { arm: { ...weak.arm, lifts: 15 } }), lacks(['door-front-left'])]).toEqual([undefined, undefined, undefined]);
  });
});
