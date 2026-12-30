/** When a robot at a line has something to work on, and which ways it may go while it has not. */
import { describe, expect, it } from 'vitest';
import { stuck } from '@/core/site/check/stuck';
import { adjusted } from '@/core/site/edit/lines/adjust';
import type { Rides } from '@/core/site/line/places/rides';
import type { Leg, Stop } from '@/core/site/robots/arm/types';
import type { AtLine } from '@/core/site/robots/line/at-line';
import type { Berth } from '@/core/site/robots/line/berth';
import type { Plan } from '@/core/site/robots/line/seams/plan';
import type { Stands } from '@/core/site/robots/line/task';
import type { Plant } from '@/core/site/run/plant';
import type { Item } from '@/core/site/types';
import { type Worker, staffed } from '../../../../support/site/arms';
import { PAINT } from '../../../../support/site/holder';
import { chain, item } from '../../../../support/site/made';

/** What it keeps to itself. */
type Inside = Pick<AtLine, 'says' | 'held' | 'q' | 'mate'> & { stands: Stands | null; berth: Berth; leg: Leg | null; here: Stop; asides: readonly Stop[]; mayGo(leg: Leg): boolean; isLate(leg: Leg): boolean };
const inside = (plant: Plant) => plant.team.worker('main') as AtLine as unknown as Inside;
const until = (plant: Plant, is: () => unknown) => { while (!is() && plant.time < 200) plant.advance(1 / 60); };

const YAW = -Math.PI / 2, FROM = { x: -9, y: 0, yaw: 0 };
/** One that brings panels to the first of two places, `far` on from its middle; the car goes on to the middle of the second one. */
function one(length: number, far: number): Plant {
  const line = chain(FROM, ['linestart-1', { what: 'welded' }], ['station-1', {}], ['station-2', { length }], ['lineend-1', {}]), { x } = line.find((i) => i.id === 'station-1')!.at, foot = { x: x + far, y: 2.2, yaw: YAW };
  return staffed([...line, item('hangers-1', foot.x - 2.2, foot.y + 1.8, YAW, { brings: 'left' })] as Item[], { at: foot, set: { on: 'station-1', from: 'hangers-1' }, arm: { big: 'cups', up: 0.6 } });
}

/** One that welds at the only place. */
function alone(items: Item[] = chain(FROM, ['linestart-1', { what: 'roof' }], ['station-1', {}], ['lineend-1', {}])): Plant {
  return staffed(items, { at: { x: items.find((i) => i.id === 'station-1')!.at.x, y: 2.5, yaw: YAW }, set: { on: 'station-1' }, arm: { big: true, up: 0.6 } });
}

describe('a robot at a line', () => {
  /** How long a car stands there that it takes for one that is still on its way, and whether the one before that rolls on meanwhile. */
  function waits(plant: Plant): { late: number; rolls: boolean } {
    let late = 0, rolls = true;
    for (let i = 0; i < 60 * 150; i++) {
      plant.advance(1 / 60);
      const [here, next] = ['station-1', 'station-2'].map((id) => plant.memory(id) as Rides);
      if (!here.stands || inside(plant).stands) continue;
      late += 1 / 60;
      rolls &&= !next.stands && next.rides.some((r) => r.v > 0);
    }
    return { late, rolls };
  }

  it('begins with a car once the one before it is no longer on its way within its reach', () => {
    // It is further to the second place than to the first, so the car before is still on its way.
    const { late, rolls } = waits(one(9, 2.4));
    expect([late > 2, late < 5, rolls]).toEqual([true, true, true]);
  });

  it('doesn’t wait for a car that it can’t reach', () => {
    expect(waits(one(9, -1.8)).late).toBe(0);
  });

  it('keeps out of the way of cars while none stands there, unless it is in there already', () => {
    const plant = one(6, 1.8), me = inside(plant);
    until(plant, () => me.says.text.startsWith('Brings') && me.leg);
    const { leg, berth, held } = me, stays: Leg = { time: 1, at: () => [...me.q] };
    expect([!!leg, berth.staysOut(leg!, held), me.mayGo(leg!), me.isLate(leg!)]).toEqual([true, false, true, false]);
    until(plant, () => !me.stands && me.held);
    expect([me.stands, me.mayGo(leg!), me.mayGo(stays)]).toEqual([null, false, true]);
    // What it was to do for the car that stood there is over, but not a way that is still one for it.
    expect([me.isLate(leg!), me.isLate(stays)]).toEqual([true, false]);
    // Nor is what it does for the next one.
    Object.assign(me, { says: { state: 'works', text: 'Takes the hood' } });
    expect(me.isLate(stays)).toBe(false);
    // Let go in the middle of the lane it has to get out of it somehow.
    me.q = leg!.at(leg!.time);
    expect(me.mayGo(leg!)).toBe(true);
  });

  it('lets cars come and go wherever it is out of their way, also where it has made room for another robot', () => {
    const plant = alone(), me = inside(plant);
    until(plant, () => me.asides.length > 1 && !me.leg && me.says.text.startsWith('Waits'));
    const at = (stop: Stop) => { Object.assign(me, { here: stop, q: [...stop.out[0]] }); return me.mate.clear; };
    expect(me.asides.map(at)).toEqual(me.asides.map(() => true));
    expect(at({ out: [[0, 0.9, 0.2, 0, 0.3, 0]], lean: 0 })).toBe(false);
  });

  it('that works along seams does nothing more for a car that has gone, also from beside it', () => {
    const plant = alone(), me = inside(plant), stays: Leg = { time: 1, at: () => [...me.q] };
    until(plant, () => me.stands && me.says.state === 'works');
    expect(me.isLate(stays)).toBe(false);
    Object.assign(plant.memory('station-1') as Rides, { stands: false });
    expect([me.stands, me.isLate(stays)]).toEqual([null, true]);
  });

  it('goes back to where it waits out of the way of cars that may come', () => {
    // None ever does.
    const plant = alone(chain(FROM, ['station-1', {}], ['lineend-1', {}])), me = inside(plant);
    until(plant, () => me.asides.length > 1 && !me.leg && me.says.text.startsWith('Waits'));
    const { here: home } = me, seen = me.asides.map((stop) => {
      Object.assign(me, { here: stop, q: [...stop.out[0]] });
      let isOut = true;
      for (let i = 0; i < 12 * 60 && me.here !== home; i++) {
        plant.advance(1 / 60);
        isOut &&= me.berth.isOut(me.q);
      }
      return [isOut, me.here === home];
    });
    expect(seen).toEqual(seen.map(() => [true, true]));
  });
});

describe('a robot at a line whose work', () => {
  /** After so many cars that come like that, `far` from the middle of the place. */
  function after(what: string, { arm, from }: Pick<Worker, 'arm'> & { from?: string }, { cars = 3, far = 0, every = 0, each = (_: Plant) => {} } = {}): Plant {
    const line = chain(FROM, ['linestart-1', { what, every }], ['station-1', {}], ['lineend-1', {}]), at = { x: line.find((i) => i.id === 'station-1')!.at.x + far, y: 2.5, yaw: YAW };
    const plant = staffed([...line, ...(from ? [item(from, at.x - 2.2, at.y + 1.8, YAW, { brings: 'left' })] : [])], { at, set: { on: 'station-1', ...(from && { from }) }, arm });
    until(plant, () => (each(plant), !cars || (plant.memory('station-1') as Rides & { n: number }).n > cars));
    return plant;
  }
  /** What it says and gets, and whether that is told as something wrong. */
  const told = (plant: Plant) => [plant.team.says('main'), plant.team.gets('station-1').map(({ share }) => share < 1), stuck(plant).length];
  const welder = { arm: { big: true, up: 0.6 } } as const, painter = { arm: { big: true, covers: PAINT, up: 0.8 } } as const, fitter = { arm: { big: 'cups', up: 0.6 }, from: 'hangers-1' } as const, bolter = { arm: { big: 'jaws', up: 0.6 }, from: 'hangers-1' } as const;

  it.each([
    ['welds', welder, 'welded', 'Cars are welded already'], ['paints', painter, 'painted', 'Cars are painted already'], ['puts pieces on', fitter, 'tailgate', 'Cars have these pieces already'],
    ['couldn’t put them on', bolter, 'tailgate', 'Cars have these pieces already'],
  ] as const)('is done before cars come to it has nothing to do, and nothing is wrong: one that %s', (_, robot, what, text) => {
    expect(told(after(what, robot))).toEqual([{ state: 'waits', text }, [], 0]);
  });

  it('is done before knows it before the first car comes, as the line tells', () => {
    const early = (what: string, robot: Parameters<typeof after>[1]) => {
      const plant = after(what, robot, { cars: 0 }), me = plant.team.worker('main') as AtLine;
      until(plant, () => me.gets && !me.says.text.startsWith('Looks'));
      return [plant.on('station-1').length, plant.team.says('main')!.text, me.gets!.all];
    };
    expect([early('tailgate', bolter), early('welded', welder), early('painted', painter)]).toEqual(Array(3).fill([0, 'Waits for the next car', 0]));
    expect([early('welded', bolter), early('roof', welder)]).toMatchObject([[0, 'Needs a panel gripper for these pieces', 3], [0, 'Waits for the next car', 80]]);
  });

  it('is done before but for what it doesn’t get to is still told of that', () => {
    const plant = after('roof', welder, { far: 1.9, each: (plant) => {
      const { task } = plant.team.worker('main') as unknown as { task: Plan | null };
      for (const car of plant.on('station-1')) if (task?.isReady) car.begun = { spots: task.deeds.flat().map(({ i }) => i) };
    } });
    expect(told(plant)).toEqual([{ state: 'waits', text: 'Waits for the next car' }, [true], 0]);
  });

  it('is done before sees that on cars that don’t stop for it, too', () => {
    const plant = after('welded', bolter, { every: 25 }), { n } = plant.memory('station-1') as Rides & { n: number };
    expect(told(plant)[0]).toMatchObject({ state: 'blocked' });
    plant.refit(adjusted(plant.layout, 'linestart-1', { what: 'tailgate' }));
    until(plant, () => (plant.memory('station-1') as Rides & { n: number }).n > n + 3);
    expect(told(plant)).toEqual([{ state: 'waits', text: 'Cars have these pieces already' }, [], 0]);
  });

  it('is done before finds out anew what it gets to once other pieces come', () => {
    const plant = after('tailgate', fitter), me = plant.team.worker('main') as AtLine;
    expect(me.gets).toEqual({ all: 0, some: 0 });
    plant.refit(adjusted(plant.layout, 'hangers-1', { brings: 'glass' }));
    until(plant, () => me.gets?.all !== 0 && me.gets);
    expect(me.gets).toEqual({ all: 2, some: 0, lacks: 'nozzle' });
  });

  it.each([
    ['puts pieces on', fitter, 'roof', 'Cars aren’t welded yet'], ['couldn’t put them on', bolter, 'welded', 'Needs a panel gripper for these pieces'],
  ] as const)('can’t be done to cars as they come is held up: one that %s', (_, robot, what, text) => {
    expect(told(after(what, robot))).toEqual([{ state: 'blocked', text }, [true], 1]);
  });
});
