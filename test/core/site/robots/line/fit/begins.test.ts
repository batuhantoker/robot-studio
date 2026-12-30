/** How a robot that puts panels on begins: at its conveyor, with the first panel that it knows how to put on, while it still thinks about the others. */
import { describe, expect, it, vi } from 'vitest';
import { applyTransform } from '@/core/math/linear/transform';
import { moved } from '@/core/site/edit/change';
import type { Hangers } from '@/core/site/line/hangers/conveyor';
import type { PlaceMemory } from '@/core/site/line/places/place';
import { pointsAt } from '@/core/site/robots/arm/aim';
import { AtLine } from '@/core/site/robots/line/at-line';
import type { Fits } from '@/core/site/robots/line/fit/fits';
import type { Fitter } from '@/core/site/robots/line/fit/fitter';
import type { Plant } from '@/core/site/run/plant';
import { runs, staffed } from '../../../../../support/site/arms';
import { chain, item } from '../../../../../support/site/made';

const YAW = -Math.PI / 2, LINE = chain({ x: -9, y: 0, yaw: 0 }, ['linestart-1', { what: 'welded' }], ['station-1', {}], ['lineend-1', {}]), X = LINE.find((i) => i.id === 'station-1')!.at.x;
const FOOT = { x: X + 1.8, y: 2.2, yaw: YAW }, HANGERS = item('hangers-1', FOOT.x - 2.2, FOOT.y + 1.8, YAW, { brings: 'left' });
const one = (): Plant => staffed([...LINE, HANGERS], { at: FOOT, set: { on: 'station-1', from: 'hangers-1' }, arm: { big: 'cups', up: 0.6 } });

const robot = (plant: Plant) => plant.team.worker('main') as Fitter;
const says = (plant: Plant) => plant.team.says('main')!.text;
/** What it knows how to put on by now, in the order it has found out. */
const known = (plant: Plant) => ((robot(plant) as unknown as { task: Fits | null }).task?.all ?? []).map(({ what }) => what);
const place = (plant: Plant) => plant.memory('station-1') as PlaceMemory, n = (plant: Plant) => (plant.memory('hangers-1') as Hangers).n;
function until(plant: Plant, is: () => boolean, most = 120): void {
  for (let t = 0; !is() && t < most * 60; t++) plant.advance(1 / 60);
  expect(is()).toBe(true);
}

/** It comes once a car stands there, which has all of that already. */
function late(...has: string[]): Plant {
  const plant = one(), { arm } = robot(plant);
  plant.team.dismiss('main');
  until(plant, () => !!place(plant).stands);
  plant.goods.get(place(plant).rides.at(-1)!.good)!.done.push(...has);
  plant.team.seat('main', arm);
  return plant;
}

/** It gets no further than the first panel with its thoughts, until it `goesOn`. */
function slowly(plant: Plant, does: (goesOn: () => void) => void): void {
  const { thinksOn } = AtLine.prototype;
  let isSlow = true;
  const thinks = vi.spyOn(AtLine.prototype, 'thinksOn').mockImplementation(function (this: AtLine) { if (!isSlow || !known(plant).length) thinksOn.call(this); });
  try {
    does(() => { isSlow = false; });
  } finally {
    thinks.mockRestore();
  }
}

describe('a robot that has only just come', () => {
  it('is at its conveyor', () => {
    const plant = one(), { arm } = robot(plant), off = (q: readonly number[]) => { const [x, y] = applyTransform(arm.base, pointsAt(arm, q).p); return Math.hypot(x - HANGERS.at.x, y - HANGERS.at.y); };
    plant.advance(1 / 60);
    expect(off(robot(plant).q)).toBeLessThan(1);
    expect(off(arm.ready)).toBeGreaterThan(1.5);
  });

  it('begins with the first panel that it knows how to put on, and thinks about the others on its way', () => {
    const plant = late(), learnt = new Set<number>();
    until(plant, () => says(plant).startsWith('Takes'), 2);
    expect([known(plant), robot(plant).gets]).toEqual([['car/door-front-left'], null]);
    let was = robot(plant).q;
    until(plant, () => { const { q, gets } = robot(plant); if (q.some((v, k) => v !== was[k])) learnt.add(known(plant).length); was = q; return !!gets; }, 10);
    expect([...learnt]).toContain(2);
    expect(robot(plant).gets).toEqual({ all: 3, some: 3 });
  });
});

it('keeps the car, and has its conveyor wait, for as long as it doesn’t know about the next one', () => {
  const plant = late(), { good } = place(plant).rides.at(-1)!, has = () => plant.goods.get(good)!.done.filter((what) => /door|bonnet/.test(what));
  slowly(plant, (goesOn) => {
    until(plant, () => has().length > 0);
    runs(plant, 15);
    expect([known(plant), n(plant), robot(plant).held, place(plant).stands, place(plant).rides.at(-1)!.good]).toEqual([['car/door-front-left'], 1, null, true, good]);
    goesOn();
    until(plant, () => has().length === 3);
    expect([has(), n(plant)]).toEqual([['door-front-left', 'door-rear-left', 'bonnet'], 3]);
  });
});

describe('what it thinks about first', () => {
  it('is what the car there wants, and that goes on it before it knows about the rest', () => {
    const plant = late('door-front-left', 'door-rear-left');
    slowly(plant, () => {
      until(plant, () => says(plant).startsWith('Puts the hood on'));
      expect([known(plant), n(plant), place(plant).stands]).toEqual([['car/bonnet'], 3, true]);
    });
  });

  it('is what it has in its hand, though its conveyor has gone on', () => {
    const plant = one();
    until(plant, () => says(plant).startsWith('Puts the front left door on'));
    plant.refit(moved(plant.layout.site, { 'hangers-1': { ...HANGERS.at, y: HANGERS.at.y + 0.01 } }));
    until(plant, () => known(plant).length > 0);
    expect([known(plant), n(plant), !!robot(plant).held]).toEqual([['car/door-front-left'], 1, true]);
  });
});
