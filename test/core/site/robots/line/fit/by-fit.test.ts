/** Who stands in for a robot that puts panels on until it has come: cars get the same from them, in about the same time, and nothing is on the way when the robot takes over. */
import { describe, expect, it } from 'vitest';
import type { Rides } from '@/core/site/line/places/rides';
import type { Fitter } from '@/core/site/robots/line/fit/fitter';
import { Plant } from '@/core/site/run/plant';
import { BOLTS, type Wears } from '@/core/site/surface/tools';
import type { Item, Settings, Site } from '@/core/site/types';
import { staffed } from '../../../../../support/site/arms';
import { chain, item, site } from '../../../../../support/site/made';

const LEFT = ['door-front-left', 'door-rear-left', 'bonnet'], YAW = -Math.PI / 2;
const LINE = chain({ x: -9, y: 0, yaw: 0 }, ['linestart-1', { what: 'welded' }], ['station-1', {}], ['lineend-1', {}]), X = LINE.find((i) => i.id === 'station-1')!.at.x;
const FOOT = { x: X + 1.8, y: 2.2, yaw: YAW }, THINGS = [...LINE, item('hangers-1', FOOT.x - 2.2, FOOT.y + 1.8, YAW, { brings: 'left' })], JOB = { on: 'station-1', from: 'hangers-1' };

function alone(set: Settings = JOB): Plant {
  const plant = new Plant({ ...site(...THINGS), robots: [{ key: 'main', at: FOOT, set }] } as Site);
  plant.team.wears = () => ({ does: 'fit' });
  return plant;
}
const car = (plant: Plant) => plant.goods.get((plant.memory('station-1') as Rides).rides.at(-1)?.good ?? '');
const has = (plant: Plant) => LEFT.filter((what) => car(plant)?.done.includes(what));

/** Seconds from the first car that stands there until so many have all of it. */
function takes(plant: Plant, cars: number): number {
  const whole = new Set<string>();
  let since = 0;
  while (plant.time < 300) {
    plant.advance(1 / 30);
    if ((plant.memory('station-1') as Rides).stands) since ||= plant.time;
    if (has(plant).length === 3) whole.add(car(plant)!.id);
    if (whole.size === cars) return plant.time - since;
  }
  return Infinity;
}

describe('somebody who stands in for a robot that puts panels on', () => {
  it('puts on the same, in about the same time', () => {
    const plant = alone();
    expect(plant.team.crew('station-1')).toEqual([{ does: 'fit', gets: true, through: 0, clear: true }]);
    let is = 0;
    plant.team.standsIn(() => { is = takes(plant, 2); });
    const real = takes(staffed(THINGS, { at: FOOT, set: JOB, arm: { big: 'cups', up: 0.6 } }), 2);
    expect(is).toBeGreaterThan(0.7 * real);
    expect(is).toBeLessThan(1.4 * real);
  });

  it('takes longer for glass, for the glue on it, and leaves it alone where no nozzle is near', () => {
    const items = [...LINE.map((i) => (i.id === 'linestart-1' ? { ...i, set: { what: 'painted' } } : i)), { ...THINGS.at(-1)!, set: { brings: 'glass' } }], nozzle = item('gluer-1', FOOT.x + 1, FOOT.y + 2);
    const done = (seconds: number, ...more: Item[]) => {
      const plant = new Plant({ ...site(...items, ...more), robots: [{ key: 'main', at: FOOT, set: JOB }] } as Site), stands = () => (plant.memory('station-1') as Rides).stands;
      plant.team.wears = () => ({ does: 'fit' });
      plant.team.standsIn(() => {
        while (!stands()) plant.advance(1 / 30);
        for (let t = 0; t < seconds; t += 1 / 30) plant.advance(1 / 30);
      });
      return ['windscreen', 'window-rear'].filter((what) => car(plant)?.done.includes(what));
    };
    expect([done(30, nozzle), done(60, nozzle), done(30)]).toEqual([[], ['windscreen'], []]);
    expect(done(60, { ...nozzle, at: { ...nozzle.at, y: nozzle.at.y + 3 } })).toEqual([]);
  });

  it('has the first one for each car ready, with its glue on, if there is time for it', () => {
    const items = [...LINE.map((i) => (i.id === 'linestart-1' ? { ...i, set: { what: 'painted' } } : i)), { ...THINGS.at(-1)!, set: { brings: 'glass' } }, item('gluer-1', FOOT.x + 1, FOOT.y + 2)];
    /** Seconds from when the second car stands there until it has its panes. */
    const second = (wait: number) => {
      const plant = new Plant({ ...site(...items.map((i) => (i.id === 'station-1' ? { ...i, set: { wait } } : i))), robots: [{ key: 'main', at: FOOT, set: JOB }] } as Site), line = () => plant.memory('station-1') as Rides, at: number[] = [];
      plant.team.wears = () => ({ does: 'fit' });
      plant.team.standsIn(() => {
        while (line().n < 2 || !line().stands) plant.advance(1 / 30);
        const since = plant.time;
        for (const what of ['windscreen', 'window-rear']) {
          while (!car(plant)?.done.includes(what)) plant.advance(1 / 30);
          at.push(plant.time - since);
        }
      });
      return at;
    };
    const [early, late] = [second(200), second(0)];
    expect(early[0]).toBeLessThan(10);
    expect(late[0]).toBeGreaterThan(20);
    // The other one it can only fetch then.
    expect(early[1] - early[0]).toBeGreaterThan(30);
  });

  it('puts wheels on with the tool for them, and with that nothing else', () => {
    const done = (tool: Wears, brings: string) => {
      const hung = { ...THINGS.at(-1)!, set: { brings } }, plant = new Plant({ ...site(...LINE, hung), robots: [{ key: 'main', at: FOOT, set: JOB }] } as Site);
      plant.team.wears = () => tool;
      let gets = false;
      plant.team.standsIn(() => {
        for (let t = 0; t < 60; t += 1 / 30) plant.advance(1 / 30);
        [{ gets }] = plant.team.crew('station-1');
      });
      return [gets, plant.tally.of('main').parts > 0];
    };
    expect([done(BOLTS, 'wheels-left'), done({ does: 'fit' }, 'wheels-left'), done(BOLTS, 'left')]).toEqual([[true, true], [false, false], [false, false]]);
  });

  it('has each panel on its hanger or on the car whenever it is done, for the robot to go on', () => {
    for (const seconds of [20, 34, 41, 52]) {
      const plant = alone();
      plant.team.standsIn(() => { for (let t = 0; t < seconds; t++) plant.advance(1); });
      expect([...plant.goods.values()].filter((g) => g.by || (g.what !== 'car' && g.on !== 'hangers-1'))).toEqual([]);
      const come = staffed(THINGS, { at: FOOT, set: JOB, arm: { big: 'cups', up: 0.6 } }).team.worker('main') as Fitter, had = has(plant).length;
      plant.team.seat('main', come.arm);
      for (let i = 0; i < 60 * 90 && has(plant).length < 3; i++) plant.advance(1 / 60);
      expect([seconds, had < 3, has(plant)]).toEqual([seconds, true, LEFT]);
    }
  });

  it('counts the cars it is through with, and leaves alone what it has no use for', () => {
    const plant = alone();
    plant.team.standsIn(() => { for (let t = 0; t < 150; t++) plant.advance(1); });
    expect(plant.tally.of('main').parts).toBe(2);
    for (const set of [{ from: 'hangers-1' }, { on: 'station-1' }, { from: 'hangers-1', to: 'station-1' }] as Settings[]) {
      const idle = alone(set), count = () => idle.on('hangers-1').length;
      idle.advance(1);
      const had = count();
      idle.team.standsIn(() => { for (let t = 0; t < 60; t++) idle.advance(1); });
      expect([count(), idle.tally.of('main').parts, [...idle.goods.values()].some((g) => g.by)]).toEqual([had, 0, false]);
    }
  });
});
