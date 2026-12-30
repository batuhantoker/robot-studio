/** A pane of glass on its way round past a nozzle: every place of its edge comes by there, its inner face to it, and the glue is on once it has gone round. */
import { describe, expect, it, vi } from 'vitest';
import { type Transform, applyTransform } from '@/core/math/linear/transform';
import { type Vec3, add, dot, norm, scale, sub } from '@/core/math/linear/vec';
import { out } from '@/core/site/frames';
import { newGood } from '@/core/site/goods';
import { isGlued, lays } from '@/core/site/line/crafts/glue';
import { hungAt } from '@/core/site/line/hangers/track';
import { whatOf } from '@/core/site/products/all';
import { BEAD } from '@/core/site/products/bead';
import { CAR } from '@/core/site/products/car/car';
import { type Pane, glueLines } from '@/core/site/products/car/joints/glue';
import { PANELS } from '@/core/site/products/car/panels';
import type { Leg, Stop } from '@/core/site/robots/arm/types';
import { Berth } from '@/core/site/robots/line/berth';
import { Fits } from '@/core/site/robots/line/fit/fits';
import { ledBy, nozzleBy } from '@/core/site/robots/line/fit/glued';
import { Ways } from '@/core/site/robots/line/ways';
import { carriedTo, frameOf } from '@/core/site/robots/moves/held';
import { Planner } from '@/core/site/robots/work/planner';
import { Plant } from '@/core/site/run/plant';
import type { Item } from '@/core/site/types';
import { CUPS, bigArm } from '../../../../../support/site/car/big';
import { item, site } from '../../../../../support/site/made';

const PANES: Pane[] = ['windscreen', 'window-rear'];
/** Where a place of its edge is, in the pane's own frame. */
const own = (what: Pane, i: number): Vec3 => sub(glueLines()[what][i].p, PANELS[what].at);

describe('a nozzle', () => {
  const by = (...items: Item[]) => nozzleBy(new Plant(site(...items)).layout, [0, 0, 1], 3);

  it('is the nearest that is in reach, and nothing else is one', () => {
    expect(by(item('gluer-1', 2.5, 0), item('gluer-2', 0, -2), item('bench-1', 1, 0))?.id).toBe('gluer-2');
    expect(by(item('gluer-1', 3.1, 0), item('bench-1', 1, 0))).toBeNull();
  });

  it('has its tip where the thing stands, as high as that is set, and points the way it is turned', () => {
    const { tip, way } = by(item('gluer-1', 1, 2, Math.PI / 2, { height: 1.4 }))!;
    expect([...tip, ...way].map((v) => +v.toFixed(9) || 0)).toEqual([1, 2, 1.4, 0, 1, 0]);
  });
});

describe.each(PANES)('the way round for the %s', (what) => {
  const nozzle = { tip: [1, 2, 1.6] as Vec3, way: [0.6, 0.8, 0] as Vec3 }, dabs = glueLines()[what], top = add(nozzle.tip, scale(nozzle.way, BEAD.high));

  it.each([0, 1, 2, 3])('has the place that comes by as high over the nozzle as the bead is, turned %s quarters', (turn) => {
    const { at, off } = ledBy(whatOf(CAR, what), nozzle, (turn * Math.PI) / 2);
    expect(off).toHaveLength(dabs.length);
    for (let i = 0; i <= dabs.length; i++) {
      const k = i % dabs.length, there: Transform = { R: at.R, p: i ? add(at.p, off[i - 1]) : at.p };
      expect(norm(sub(applyTransform(there, own(what, k)), top))).toBeLessThan(1e-9);
      // Its inner face looks at the nozzle, never far off square.
      const n = sub(applyTransform({ R: at.R, p: [0, 0, 0] }, dabs[k].n), [0, 0, 0]);
      expect(dot(n, nozzle.way)).toBeLessThan(-Math.cos((20 * Math.PI) / 180));
    }
    expect(norm(off.at(-1)!)).toBeLessThan(1e-9);
  });
});

it('gets more and more of its glue, none of it goes off again, and once it is all on that is done', () => {
  const pane = newGood('car/windscreen');
  for (const share of [0.2, 0.5, 0.3]) lays(pane, share);
  expect([pane.begun, isGlued(pane)]).toEqual([{ glue: 0.5 }, false]);
  lays(pane, 1);
  lays(pane, 1);
  lays(pane, 0.4);
  expect([pane.begun, pane.done]).toEqual([undefined, ['glued']]);
});

describe('a robot with a windshield', () => {
  const FOOT = { x: 1.4, y: 1.9, yaw: -Math.PI / 2 }, FRONT = { x: FOOT.x - 2.2, y: FOOT.y + 1.8, yaw: -Math.PI / 2 }, BY = Math.PI / 3, GLUER = item('gluer-1', FOOT.x + 2.2 * Math.cos(BY), FOOT.y + 2.2 * Math.sin(BY), BY - Math.PI);
  function planned(...more: Item[]) {
    const arm = bigArm(FOOT, 0.6, undefined, CUPS), plant = new Plant(site(item('station-1', 0, 0), item('hangers-1', FRONT.x, FRONT.y, FRONT.yaw, { brings: 'front' }), ...more)), berth = new Berth(arm, { x: 0, y: 0, yaw: 0 }, [0], CAR), planner = new Planner(plant, arm);
    const what = 'car/windscreen', nozzle = nozzleBy(plant.layout, arm.base.p, planner.far), hung = new Map([[what, frameOf(out(FRONT, hungAt(what, 0)))]]);
    const plan = new Fits({ arm, planner, berth, ways: new Ways(plant, arm, planner, berth), hung, share: [{ i: CAR.pieces.indexOf('windscreen'), stop: 0 }], nozzle });
    for (let n = 0; !plan.isReady && n < 5000; n++) {
      plant.advance(1 / 60);
      planner.begins();
      plan.goesOn();
    }
    return { arm, berth, plan, nozzle };
  }

  it('leads it past the nozzle at an even pace, out of the way of cars, and is back where it began', () => {
    const { arm, berth, plan, nozzle } = planned(GLUER), [{ glue, fixed }] = plan.all, { leg, at, laid } = glue!, held = { good: newGood('car/windscreen'), hold: { turn: 0, at: [0, 0, 0] as Vec3, gap: 0, open: 0, lean: 0 }, fixed };
    expect([plan.fails, plan.lacks, glue!.id]).toEqual([[], undefined, 'gluer-1']);
    leg.at(0).forEach((v, k) => expect([v, leg.at(leg.time)[k]]).toEqual([expect.closeTo(at.out[0][k], 9), expect.closeTo(at.out[0][k], 1)]));
    expect([laid(0), laid(leg.time)]).toEqual([0, 1]);
    const dabs = glueLines().windscreen, tip = add(nozzle!.tip, scale(nozzle!.way, BEAD.high));
    let last = 0, off = 0, since = 0;
    for (let t = 0; t <= leg.time; t += 0.05) {
      const share = laid(t), q = leg.at(t), i = share * dabs.length, k = Math.floor(i) % dabs.length, on = add(scale(own('windscreen', k), 1 - (i % 1)), scale(own('windscreen', (k + 1) % dabs.length), i % 1));
      expect(share).toBeGreaterThanOrEqual(last);
      if (share && share < 1) [off, since] = [Math.max(off, norm(sub(applyTransform(carriedTo(arm, q, fixed), on), tip))), since + 0.05];
      expect(berth.isOut(q, held)).toBe(true);
      last = share;
    }
    expect(off).toBeLessThan(0.004);
    // 3.8 m of glue at 0.25 m/s.
    expect(since).toBeGreaterThan(14);
    expect(since).toBeLessThan(18);
  });

  it('takes a way round that it gets to out of the way of cars before a quicker one that it would have to wait with', () => {
    const LEG: Leg = { time: 1, at: () => [] };
    let quickest: Stop | undefined;
    const ways = vi.spyOn(Ways.prototype, 'go').mockImplementation((_from, to, _held, _stop, wanted) => {
      if (wanted?.out) quickest ??= to;
      return wanted?.out && to === quickest ? null : LEG;
    });
    try {
      const { plan: { all: [{ glue }] } } = planned(GLUER);
      expect([!!quickest, !!glue, glue!.at === quickest]).toEqual([true, true, false]);
    } finally {
      ways.mockRestore();
    }
  });

  it('can do nothing with it where there is no nozzle, and says what is lacking', () => {
    const { plan } = planned();
    expect([plan.gets, plan.fails, plan.lacks]).toEqual([0, [{ what: 'car/windscreen', why: 'glue' }], 'nozzle']);
    // One that it can't lead the pane past is there, so that is not what is lacking.
    const { plan: other } = planned({ ...GLUER, at: { x: FOOT.x, y: FOOT.y + 2.2, yaw: Math.PI / 2 } });
    expect([other.gets, other.fails, other.lacks]).toEqual([0, [{ what: 'car/windscreen', why: 'glue' }], undefined]);
  });
});
