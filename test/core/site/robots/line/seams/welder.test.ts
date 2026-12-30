/** Robots with spot guns at a line for cars: they weld each body all over, spot by spot, and let it go on once they are out of its way. */
import { describe, expect, it } from 'vitest';
import { applyTransform } from '@/core/math/linear/transform';
import { norm, sub } from '@/core/math/linear/vec';
import { SPOT } from '@/core/robot/effectors/spot';
import { moved } from '@/core/site/edit/change';
import { adjusted } from '@/core/site/edit/lines/adjust';
import type { Good } from '@/core/site/goods';
import type { PlaceMemory } from '@/core/site/line/places/place';
import { RIDES } from '@/core/site/line/places/size';
import { knows } from '@/core/site/products/all';
import { weldSpots } from '@/core/site/products/car/joints/spots';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { endOf } from '@/core/site/robots/arm/upright';
import type { Welder } from '@/core/site/robots/line/seams/welder';
import type { Plant } from '@/core/site/run/plant';
import { runs, staffed } from '../../../../../support/site/arms';
import { bigArm } from '../../../../../support/site/car/big';
import { chain, item } from '../../../../../support/site/made';

const LINE = chain({ x: -9, y: 0, yaw: 0 }, ['linestart-1', { what: 'roof' }], ['station-1', {}], ['lineend-1', {}]), X = LINE.find((i) => i.id === 'station-1')!.at.x;
const beside = (side: number, x = X) => ({ x, y: 2.5 * side, yaw: (-side * Math.PI) / 2 }), on = { on: 'station-1' };
const line = (...sides: number[]): Plant => staffed(LINE, ...sides.map((side) => ({ at: beside(side), set: on, arm: { big: true, up: 0.6 } })));

const robot = (plant: Plant, key = 'main') => plant.team.worker(key) as Welder;
const place = (plant: Plant) => plant.memory('station-1') as PlaceMemory;
/** The car at the place, or the last that was there. */
const car = (plant: Plant): Good | undefined => plant.goods.get(place(plant).rides.at(-1)?.good ?? '');
const spots = (plant: Plant) => car(plant)?.begun?.spots ?? [];
function until(plant: Plant, is: () => boolean, most = 120): number {
  const { time } = plant;
  while (!is() && plant.time - time < most) plant.advance(1 / 60);
  return plant.time - time;
}

describe('a robot with a spot gun', () => {
  it('makes each spot where that is on the car, with its gun shut for as long as it takes', () => {
    const plant = line(1, -1), one = robot(plant);
    let done = 0, shut = 0;
    until(plant, () => {
      const now = spots(plant), mine = now.filter((i) => weldSpots()[i].id.includes('left'));
      shut = one.gap === 0 ? shut + 1 / 60 : 0;
      if (mine.length > done) {
        const [x, y, z] = applyTransform(one.arm.base, endOf(one.arm, one.q).p), { p } = weldSpots()[mine.at(-1)!];
        expect(norm(sub([x - X, y, z - RIDES], p))).toBeLessThan(1e-3);
        expect(shut).toBeGreaterThan(SPOT.flows - 0.03);
        expect(one.flash!.since).toBeCloseTo(plant.time - SPOT.flows, 1);
        done = mine.length;
      }
      return now.length > 70;
    });
    expect(done).toBeGreaterThan(30);
  });

  it('does all of its side of each car, and the car goes on once both are done and out of the way', () => {
    const plant = line(1, -1), left: boolean[][] = [];
    let was: Good | undefined;
    runs(plant, 185, () => {
      const now = car(plant), isGoing = !place(plant).stands && !!now && now.done.includes('welded');
      if (isGoing && now !== was) {
        left.push(['main', 'r2'].map((key) => robot(plant, key).mate.clear));
        was = now;
      }
    });
    expect(left).toEqual([[true, true], [true, true]]);
    expect(['main', 'r2'].map((key) => [robot(plant, key).gets, plant.tally.of(key).parts])).toEqual([[{ all: 40, some: 40 }, 2], [{ all: 40, some: 40 }, 2]]);
  });

  it('does what it gets to where it is alone, and the car goes on with that', () => {
    const plant = line(1);
    until(plant, () => plant.tally.of('main').parts === 1);
    expect(robot(plant).gets).toEqual({ all: 80, some: 40 });
    expect(spots(plant)).toHaveLength(40);
    const { id } = car(plant)!;
    expect(until(plant, () => car(plant)?.id !== id, 20)).toBeLessThan(20);
  });

  it('keeps the car waiting while somebody steers it, and then does the rest', () => {
    const plant = line(1, -1);
    until(plant, () => spots(plant).length > 20);
    const had = spots(plant).filter((i) => weldSpots()[i].id.includes('left')).length;
    plant.team.leads('main', robot(plant).q);
    runs(plant, 60);
    expect([spots(plant).filter((i) => weldSpots()[i].id.includes('left')).length, place(plant).stands, plant.team.says('main')!.text]).toEqual([had, true, 'Steered by hand']);
    plant.team.leads('main', null);
    until(plant, () => !!car(plant)?.done.includes('welded'));
    expect(car(plant)!.done).toContain('welded');
  });

  it('thinks anew where it stands somewhere else, and says so where it gets to nothing', () => {
    const plant = line(1);
    until(plant, () => !!robot(plant).gets);
    const far = beside(1, X + 5);
    plant.refit(moved(plant.layout.site, { main: far }));
    plant.team.seat('main', bigArm(far, 0.6));
    expect(robot(plant).gets).toBeNull();
    until(plant, () => !!robot(plant).gets);
    expect(robot(plant).gets!.some).toBe(0);
    runs(plant, 3);
    expect(plant.team.says('main')).toMatchObject({ state: 'blocked', text: 'Can’t reach Station' });
    // Nobody waits for one that has nothing to do there.
    expect(robot(plant).mate.gets).toBe(false);
  });

  it('shares with one that comes later', () => {
    const plant = line(1), all = plant.layout.site;
    until(plant, () => !!robot(plant).gets);
    plant.refit({ ...all, robots: [...all.robots!, { key: 'r2', at: beside(-1), set: on }] });
    plant.team.wears = () => ({ does: 'weld' });
    until(plant, () => robot(plant).gets?.all === 40);
    expect(robot(plant).gets).toEqual({ all: 40, some: 40 });
  });

  it('has nothing to do at anything else', () => {
    const plant = staffed([...LINE, item('bench-1', 0, 6)], { at: beside(1), set: on, arm: { big: true, up: 0.6 } });
    plant.refit(adjusted(plant.layout, 'main', { on: 'bench-1' }));
    expect(plant.team.says('main')).toMatchObject({ state: 'blocked', text: 'Its tool has nothing to do there' });
  });

  it('says that there is nothing to weld on what has no welds, and lets that go on', () => {
    const PACK: OwnData = { name: 'Pack', parts: { tray: { size: [1, 1, 0.1], at: [0, 0, 0], mass: 5 }, lid: { size: [1, 1, 0.1], at: [0, 0, 0.1], mass: 1 } } }, product = idOf(PACK);
    knows({ [product]: PACK });
    const plant = staffed(LINE.map((i) => ({ ...i, set: { ...i.set, product, what: 'lid' } })), { at: beside(1), set: on, arm: { big: true, up: 0.6 } });
    until(plant, () => place(plant).n > 2);
    expect([place(plant).n, plant.team.says('main')]).toEqual([3, { state: 'waits', text: 'Packs have nothing to weld' }]);
  });
});
