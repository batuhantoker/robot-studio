/** Somebody steers a robot out of the middle of a row of spots or strokes, and lets it go again: it goes on with that row, and nobody gives up on anything meanwhile. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyTransform } from '@/core/math/linear/transform';
import type { PlaceMemory } from '@/core/site/line/places/place';
import { RIDES } from '@/core/site/line/places/size';
import { weldSpots } from '@/core/site/products/car/joints/spots';
import { endOf } from '@/core/site/robots/arm/upright';
import { Plan } from '@/core/site/robots/line/seams/plan';
import type { Sprayer } from '@/core/site/robots/line/seams/sprayer';
import type { Welder } from '@/core/site/robots/line/seams/welder';
import { Planner } from '@/core/site/robots/work/planner';
import type { Plant } from '@/core/site/run/plant';
import { runs, staffed } from '../../../../../support/site/arms';
import { PAINT } from '../../../../../support/site/holder';
import { chain } from '../../../../../support/site/made';

const LINE = chain({ x: -9, y: 0, yaw: 0 }, ['linestart-1', { what: 'roof' }], ['station-1', {}], ['lineend-1', {}]), PRIMED = chain({ x: -12, y: 0, yaw: 0 }, ['linestart-1', { what: 'primed' }], ['station-1', { stops: '2', apart: 2 }], ['lineend-1', {}]);
const beside = (items: typeof LINE, side: number, back = 0) => ({ x: items.find((i) => i.id === 'station-1')!.at.x - back, y: 2.5 * side, yaw: (-side * Math.PI) / 2 }), on = { on: 'station-1' };
const welders = (...sides: number[]): Plant => staffed(LINE, ...sides.map((side) => ({ at: beside(LINE, side), set: on, arm: { big: true, up: 0.6 } })));
const painter = (): Plant => staffed(PRIMED, { at: beside(PRIMED, 1, 0.2), set: on, arm: { big: true, covers: PAINT, up: 0.8 } });

const robot = <T = Welder>(plant: Plant, key = 'main') => plant.team.worker(key) as T;
const says = (plant: Plant) => plant.team.says('main')!.text;
const car = (plant: Plant) => plant.goods.get((plant.memory('station-1') as PlaceMemory).rides.at(-1)?.good ?? '');
const spots = (plant: Plant) => car(plant)?.begun?.spots?.length ?? 0;
const sprayed = (plant: Plant) => (car(plant)?.begun?.strokes ?? []).reduce((sum, s) => sum + s, 0);

function until(plant: Plant, is: () => boolean, most = 150): number {
  const { time } = plant;
  while (!is() && plant.time - time < most) plant.advance(1 / 60);
  return plant.time - time;
}

/** By hand to there in so many seconds. */
function leads(plant: Plant, key: string, to: readonly number[], seconds: number): void {
  const from = [...plant.team.worker(key)!.q], n = seconds * 60;
  for (let i = 1; i <= n; i++) {
    plant.team.leads(key, from.map((v, k) => v + ((to[k] - v) * i) / n));
    plant.advance(1 / 60);
  }
}

/** A little back and to the side, and let go. */
function steers(plant: Plant): void {
  leads(plant, 'main', robot(plant).q.map((v, k) => v + [0.2, -0.3, 0.2, 0, 0, 0][k]), 1);
  plant.team.leads('main', null);
}

/** No way leads to the middle of a row, only to where one begins. */
function onlyRows(): void {
  const { way } = Plan.prototype;
  vi.spyOn(Plan.prototype, 'way').mockImplementation(function (this: Plan, from, to, stop, fits) {
    return this.deeds[stop]?.some((d) => (d.hop && d.from === to) || (d.along && d.to === to)) ? null : way.call(this, from, to, stop, fits);
  });
}

afterEach(() => vi.restoreAllMocks());

describe('a robot that is steered out of the middle of a row', () => {
  it('welds on from where it was, by way of where the row begins', () => {
    const plant = welders(1), one = robot(plant);
    onlyRows();
    until(plant, () => spots(plant) === 7);
    steers(plant);
    let shut = 0, was = one.gap, had = 7;
    // It has been taken with its gun shut.
    expect(was).toBeGreaterThan(0);
    until(plant, () => {
      if (one.gap === 0 && was > 0) shut++;
      was = one.gap;
      expect(says(plant)).not.toContain('no way');
      if (spots(plant) > had) {
        const [x, y, z] = applyTransform(one.arm.base, endOf(one.arm, one.q).p), { p } = weldSpots()[car(plant)!.begun!.spots!.at(-1)!];
        expect(Math.hypot(x - one.arm.base.p[0] - p[0], y - p[1], z - RIDES - p[2])).toBeLessThan(1e-3);
      }
      had = spots(plant);
      return had === 40;
    });
    expect([had, shut]).toEqual([40, 33]);
  });

  it('paints on from there, with its gun off over what is painted already', () => {
    const plant = painter(), one = robot<Sprayer>(plant);
    onlyRows();
    until(plant, () => !one.runs && sprayed(plant) === 1);
    steers(plant);
    let was = sprayed(plant), idle = 0, isOn = false;
    until(plant, () => {
      const now = sprayed(plant);
      expect(says(plant)).not.toContain('no way');
      if (one.runs && isOn && now === was) idle++;
      [was, isOn] = [now, one.runs];
      return now >= 4;
    });
    // Only at the very end of each stroke nothing is left to be done.
    expect([was, idle < 10]).toEqual([4, true]);
  });

  it('goes back to where it waits', () => {
    const plant = welders(1);
    until(plant, () => says(plant) === 'Waits for the next car' && plant.tally.of('main').parts === 1);
    runs(plant, 4);
    const waits = [...robot(plant).q], begin = vi.spyOn(Planner.prototype, 'begin');
    steers(plant);
    until(plant, () => says(plant) !== 'Goes back to its work', 20);
    robot(plant).q.forEach((v, k) => expect(v).toBeCloseTo(waits[k], 6));
    // It needs no other place to begin.
    expect(begin).not.toHaveBeenCalled();
  });
});

it('one that somebody holds in the way of another is waited for, however long that takes', () => {
  const plant = welders(1, -1), said = new Set<string>();
  until(plant, () => spots(plant) > 11);
  const now = car(plant)!;
  // Stretched out over the car.
  leads(plant, 'r2', [12, 70, 70, 0, 0, 0].map((v) => (v * Math.PI) / 180), 3);
  runs(plant, 60, () => said.add(says(plant)));
  expect([...said]).toEqual(['Welds the body', 'Lets another robot pass']);
  plant.team.leads('r2', null);
  until(plant, () => now.done.includes('welded'));
  expect(now.done).toContain('welded');
});
