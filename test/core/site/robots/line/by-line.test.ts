/** Who stands in at a line for cars for robots that haven't come yet: they do the same to each car, in about the same time. */
import { describe, expect, it } from 'vitest';
import { craftOf } from '@/core/site/line/crafts/all';
import type { Rides } from '@/core/site/line/places/rides';
import { CAR } from '@/core/site/products/car/car';
import type { Welder } from '@/core/site/robots/line/seams/welder';
import { Plant } from '@/core/site/run/plant';
import type { Site } from '@/core/site/types';
import { staffed } from '../../../../support/site/arms';
import { chain, site } from '../../../../support/site/made';

const WELD = craftOf(CAR, 'weld');
const LINE = chain({ x: -9, y: 0, yaw: 0 }, ['linestart-1', { what: 'roof' }], ['station-1', {}], ['lineend-1', {}]), X = LINE.find((i) => i.id === 'station-1')!.at.x;
const CREW = [1, -1].map((side, k) => ({ key: k ? 'r2' : 'main', at: { x: X, y: 2.5 * side, yaw: (-side * Math.PI) / 2 }, set: { on: 'station-1' } }));

/** Seconds from when the first car stands there until it is welded. */
function takes(plant: Plant): number {
  let since = 0;
  while (plant.time < 200) {
    plant.advance(1 / 30);
    const { rides, stands } = plant.memory('station-1') as Rides;
    if (stands) since ||= plant.time;
    if (since && plant.goods.get(rides.at(-1)?.good ?? '')?.done.includes('welded')) return plant.time - since;
  }
  return Infinity;
}

describe('somebody who stands in at a line for cars', () => {
  it('is known by the tool of the robot, and takes about as long as that', () => {
    const plant = new Plant({ ...site(...LINE), robots: CREW } as Site);
    plant.team.wears = () => ({ does: 'weld' });
    expect(plant.team.crew('station-1')).toEqual(Array(2).fill({ does: 'weld', gets: true, through: 0, clear: true }));
    let alone = 0;
    plant.team.standsIn(() => { alone = takes(plant); });
    const real = takes(staffed(LINE, ...CREW.map(({ at, set }) => ({ at, set, arm: { big: true, up: 0.6 } }))));
    expect(alone).toBeGreaterThan(0.8 * real);
    expect(alone).toBeLessThan(1.2 * real);
  });

  it('needs a moment to get to a car, and then only from one spot to the next', () => {
    const plant = new Plant({ ...site(...LINE), robots: CREW.slice(0, 1) } as Site), at: number[] = [], line = () => plant.memory('station-1') as Rides, spots = () => plant.goods.get(line().rides.at(-1)?.good ?? '')?.begun?.spots?.length ?? 0;
    plant.team.wears = () => ({ does: 'weld' });
    plant.team.standsIn(() => {
      while (!line().stands) plant.advance(1 / 30);
      const since = plant.time;
      while (at.length < 3) {
        plant.advance(1 / 30);
        if (spots() > at.length) at.push(plant.time - since);
      }
    });
    expect(at[0]).toBeGreaterThan(3 + WELD.time(0, 1));
    expect(at[0]).toBeLessThan(6 + WELD.time(0, 1));
    expect(at[2] - at[1]).toBeCloseTo(WELD.time(2, 1), 1);
  });

  it('leaves the car as it is for the robots, who go on from there', () => {
    const plant = new Plant({ ...site(...LINE), robots: CREW } as Site);
    plant.team.wears = () => ({ does: 'weld' });
    plant.team.standsIn(() => { for (let t = 0; t < 45; t++) plant.advance(1); });
    const car = plant.goods.get((plant.memory('station-1') as Rides).rides.at(-1)!.good)!, had = [...car.begun!.spots!];
    expect(had.length).toBeGreaterThan(20);
    expect(had.length).toBeLessThan(80);
    const come = staffed(LINE, ...CREW.map(({ at, set }) => ({ at, set, arm: { big: true, up: 0.6 } })));
    for (const [key, { arm }] of CREW.map(({ key }) => [key, come.team.worker(key) as Welder] as const)) plant.team.seat(key, arm);
    for (let i = 0; i < 60 * 80 && !car.done.includes('welded'); i++) plant.advance(1 / 60);
    expect(car.done).toContain('welded');
    expect(plant.tally.of('main').parts + plant.tally.of('r2').parts).toBeGreaterThan(0);
  });

  it('has nothing to do at a line without cars', () => {
    const plant = new Plant({ ...site(...chain({ x: 0, y: 0, yaw: 0 }, ['station-1', {}])), robots: [{ ...CREW[0], at: { x: 0, y: 2.5, yaw: 0 } }] } as Site);
    plant.team.wears = () => ({ does: 'weld' });
    plant.team.standsIn(() => { for (let t = 0; t < 20; t++) plant.advance(1); expect(plant.team.says('main')!.text).toBe('Waits for the next car'); });
    expect(plant.tally.of('main').parts).toBe(0);
  });
});
