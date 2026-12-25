import { describe, expect, it } from 'vitest';
import { away, letGo, take } from '@/core/site/run/hands';
import { Plant } from '@/core/site/run/plant';
import { Things } from '@/core/site/run/things';
import { item, site } from '../../../support/site/made';

const stage = () => new Plant(site(item('bench-1', 2), item('belt-1', 0, 0, 0, { hold: true })));
const held = (plant: Plant) => {
  const g = plant.make('blank', 'bench-1', { x: 0, y: 0.4, z: 0.85, yaw: 0 });
  expect(take(plant, g, 'robot')).toBe(true);
  return g;
};

describe('a robot’s hand', () => {
  it('finds the nearest good that can be taken, and takes it from nobody else’s', () => {
    const plant = stage(), g = held(plant);
    expect(new Things(plant).near([2, 0.4, 0.9], 0.1)).toBeNull();
    expect(take(plant, g, 'other')).toBe(false);
    const lying = plant.make('blank', 'bench-1', { x: 0, y: -0.4, z: 0.85, yaw: 0 });
    expect(away(lying, plant.poseOf(lying), [2, -0.4, 0.95])).toBeCloseTo(0.04, 9);
    expect(new Things(plant).near([2, -0.4, 0.95], 0.05)).toBe(lying);
  });

  it('sets a good down on the bench right below it, as it is turned', () => {
    const plant = stage(), g = held(plant);
    expect(letGo(plant, g, { x: 2.1, y: 0.2, z: 0.87, yaw: 0.4 })).toBe(true);
    expect([g.on, g.by]).toEqual(['bench-1', null]);
    const { x, y, z, yaw } = plant.poseOf(g);
    [2.1, 0.2, 0.85, 0.4].forEach((v, i) => expect([x, y, z, yaw][i]).toBeCloseTo(v, 12));
  });

  it('keeps hold where the good would fall, or stand in another one', () => {
    const plant = stage(), a = held(plant);
    letGo(plant, a, { x: 2.1, y: 0.2, z: 0.85, yaw: 0 });
    const b = held(plant), was = { ...b.at };
    for (const at of [{ x: 2.12, y: 0.2, z: 0.87, yaw: 0 }, { x: 2.1, y: -0.4, z: 1.1, yaw: 0 }, { x: 5, y: 5, z: 0.4, yaw: 0 }]) expect(letGo(plant, b, at)).toBe(false);
    expect([b.on, b.by, b.at]).toEqual([null, 'robot', was]);
  });

  it('sets a good down on a clear bit of floor, and not under the bench’s leg', () => {
    const plant = stage(), g = held(plant), leg = plant.layout.items.get('bench-1')!.solids.find((s) => s.part === 'leg')!.at;
    expect(letGo(plant, g, { x: leg.x, y: leg.y, z: 0.01, yaw: 0 })).toBe(false);
    expect(letGo(plant, g, { x: 5, y: 1, z: 0.01, yaw: 0.3 })).toBe(true);
    expect([g.on, g.by, g.at]).toEqual([null, null, { x: 5, y: 1, z: 0, yaw: 0.3 }]);
    expect(new Things(plant).near([5, 1, 0.03], 0.01)).toBe(g);
  });

  it.each(['small', 'large'])('lets a block fall into the vice of a %s mill from over its jaws, but not from higher or beside it', (size) => {
    const plant = new Plant(site(item('mill-1', 0, 0, 0, { size }))), g = plant.make('blank', 'mill-1', { x: 0, y: 0, z: 0, yaw: 0 });
    expect(take(plant, g, 'robot')).toBe(true);
    const [rest] = plant.places(g, 'mill-1');
    for (const off of [{ z: rest.z + 0.06 }, { z: rest.z + 0.035, y: rest.y + 0.05 }]) expect(letGo(plant, g, { ...rest, ...off })).toBe(false);
    expect(letGo(plant, g, { ...rest, z: rest.z + 0.035 })).toBe(true);
    expect([g.on, plant.poseOf(g).z]).toEqual(['mill-1', expect.closeTo(rest.z, 9)]);
  });

  it('gives a good to a belt, which carries it on from there', () => {
    const plant = stage(), g = held(plant);
    expect(letGo(plant, g, { x: -0.5, y: 0.05, z: 0.87, yaw: 0 })).toBe(true);
    expect(g.on).toBe('belt-1');
    for (let i = 0; i < 120; i++) plant.advance(1 / 60);
    const { x, y, z } = plant.poseOf(g);
    [0.1, 0.05, 0.85].forEach((v, i) => expect([x, y, z][i]).toBeCloseTo(v, 9));
  });
});
