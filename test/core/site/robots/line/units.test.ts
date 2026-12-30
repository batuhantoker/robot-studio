/** How near robots are to what is built on a line, wherever that stands or goes by. */
import { describe, expect, it, vi } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { newGood } from '@/core/site/goods';
import { layout } from '@/core/site/layout';
import type { Rides } from '@/core/site/line/places/rides';
import { RIDES, roomOf } from '@/core/site/line/places/size';
import { CAR } from '@/core/site/products/car/car';
import type { Arm, Bar } from '@/core/site/robots/arm/types';
import { rollsBy, struckBy, unitsNear } from '@/core/site/robots/line/units';
import type { Held } from '@/core/site/robots/moves/held';
import { Plant } from '@/core/site/run/plant';
import { chain, site } from '../../../../support/site/made';

/** Its places are at x 3 and 9, and the first unit goes from one to the other. */
const LINE = site(...chain({ x: 0, y: 0, yaw: 0 }, ['station-1', { first: 'welded', wait: 10 }], ['station-2', {}], ['lineend-1', {}]));

it('those at other places only count if they are near', () => {
  const near = (far: number) => unitsNear(layout(LINE), 'station-1', [3, 2, 0], far).map(({ p }) => +p[0].toFixed(2));
  expect([near(3), near(5)]).toEqual([[], [9]]);
});

describe('one that went on from a place', () => {
  const ID = 'station-1', lineOf = (product: string) => new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1', { product }], [ID, { product, wait: 1 }], ['station-2', { product, length: 14, wait: 30 }], ['lineend-1', { product }])));
  /** How far on it is while the next one stands there and it counts as rolling by, at the first and the last such moment, for a foot 2 m beside the middle. */
  function rolls(plant: Plant, far: number): number[] {
    const { x, y } = plant.layout.items.get(ID)!.item.at, all: number[] = [];
    for (let i = 0; i < 60 * 60; i++) {
      plant.advance(1 / 60);
      const { rides, stands } = plant.memory(ID) as Rides, on = [...plant.goods.values()].filter((g) => g.id !== rides.at(-1)?.good).map((g) => plant.poseOf(g).x - x);
      if (stands && rollsBy(plant, ID, [x, y + 2, 0], far)) all.push(Math.max(...on));
    }
    return [all[0], all.at(-1)!].map((v) => +(v ?? 0).toFixed(1));
  }

  it('rolls by until nobody reaches it any more, or it stands', () => {
    // It is 7.2 m on by the time the next one stands, and will stop 10 m on.
    const BY = roomOf(CAR).half + 0.2;
    expect([Math.hypot(8.5, 2) - BY, 20, 4].map((far) => rolls(lineOf('car'), far))).toEqual([[7.2, 8.5], [7.2, 10], [0, 0]]);
  });

  it('is no longer on its way where it stands, however near that is', () => {
    const plant = lineOf('car'), [here, next] = [ID, 'station-2'].map((id) => () => plant.memory(id) as Rides);
    for (let i = 0; i < 60 * 60 && !(here().stands && next().stands); i++) plant.advance(1 / 60);
    expect([here().stands, next().stands, rollsBy(plant, ID, [0, 0, 0], 100)]).toEqual([true, true, false]);
  });

  it('is in the way for as long as it can’t go on, also where it hasn’t left yet', () => {
    const plant = lineOf('cabinet'), { crew } = plant.team, here = plant.layout.items.get(ID)!.item.at.x;
    // Somebody holds a robot in its way.
    vi.spyOn(plant.team, 'crew').mockImplementation((id) => (id === 'station-2' && plant.time > 15 ? [{ does: 'fit', gets: true, through: 0, clear: false }] : crew.call(plant.team, id)));
    for (let i = 0; i < 60 * 60; i++) plant.advance(1 / 60);
    const { rides, stands } = plant.memory(ID) as Rides, near = (far: number) => rollsBy(plant, ID, [here, 2, 0], far);
    expect([rides.length, stands, near(3), near(0.5)]).toEqual([2, true, true, false]);
  });
});

/** Its first step is over, and the car stands there. */
function standing(): Plant {
  const plant = new Plant(LINE);
  plant.advance(1 / 30);
  return plant;
}

describe('a robot', () => {
  /** A single bar from beside the line to there. */
  const reaches = ([x, y, z]: Vec3, { tool, wide = 0.1 }: Partial<Bar> = {}): Arm => ({ bars: () => [{ from: [x, 2.4, z], to: [x, y, z], wide, tool }], chain: { base: { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [x, 2.4, z] }, tip: { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] }, joints: [] }, base: { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] } }) as unknown as Arm;
  const HIGH = 1.2, struck = (plant: Plant, arm: Arm, on = 'station-1', held: Held | null = null) => struckBy(plant, { arm, q: [], held, set: { on } })?.what;

  it('is in the one that stands where it works with its arm, but not with its tool or what that holds', () => {
    const plant = standing(), door: Held = { good: newGood('car/door-front-left'), hold: { at: [0, 0, 0], turn: 0, lean: 0, gap: 0, open: 0.1 }, fixed: { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, -1.6, 0] } };
    expect([struck(plant, reaches([3, 0.5, HIGH])), struck(plant, reaches([3, 0.5, HIGH], { tool: true })), struck(plant, reaches([3, 2.3, HIGH]), 'station-1', door)]).toEqual(['car', undefined, undefined]);
    // Whoever works somewhere else has no business there at all.
    expect([struck(plant, reaches([3, 0.5, HIGH], { tool: true }), 'station-2'), struck(plant, reaches([3, 2.3, HIGH]), 'station-2', door)]).toEqual(['car', 'car']);
  });

  it('is in one that goes by, tool and all, for as long as that takes', () => {
    const plant = new Plant(LINE), arm = reaches([6, 0.5, HIGH], { tool: true }), said: (string | undefined)[] = [];
    for (let t = 0; t < 35; t += 1 / 30) {
      plant.advance(1 / 30);
      const now = struck(plant, arm);
      if (!said.length || said.at(-1) !== now) said.push(now);
    }
    expect(said).toEqual([undefined, 'car', undefined]);
  });

  it('may be a little nearer than its bars say, as they are wider than what is in them', () => {
    /** So far in the side of the car, for a bar that is 0.1 m wide. */
    const plant = standing(), deep = (far: number) => { let y = 1.5; while (CAR.off([0, y, HIGH - RIDES]) > 0.1 - far) y -= 1e-3; return struck(plant, reaches([3, y, HIGH])); };
    expect([-0.01, 0.02, 0.04].map(deep)).toEqual([undefined, undefined, 'car']);
  });
});
