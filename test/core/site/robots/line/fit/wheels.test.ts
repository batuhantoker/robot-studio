/** A robot that bolts wheels on: each from its hanger into the wheel house, held there until its nuts are tight, and nothing for one with another tool. */
import { describe, expect, it } from 'vitest';
import type { PlaceMemory } from '@/core/site/line/places/place';
import type { Fitter } from '@/core/site/robots/line/fit/fitter';
import { lacking } from '@/core/site/run/counts/covered';
import type { Plant } from '@/core/site/run/plant';
import { runs, staffed } from '../../../../../support/site/arms';
import { chain, item } from '../../../../../support/site/made';
import { said } from '../../../../../support/site/stages/shops';

const YAW = -Math.PI / 2, line = (what: string) => chain({ x: -9, y: 0, yaw: 0 }, ['linestart-1', { what }], ['station-1', {}], ['lineend-1', {}]), X = line('bumper-rear').find((i) => i.id === 'station-1')!.at.x;
const FOOT = { x: X - 0.05, y: 2.6, yaw: YAW }, WHEELS = ['wheel-rear-left', 'wheel-front-left'];
const one = (brings = 'wheels-left', big: 'jaws' | 'cups' = 'jaws', lifts: number | null = null): Plant =>
  staffed([...line(brings === 'left' ? 'welded' : 'bumper-rear'), item('hangers-1', FOOT.x - 2.2, FOOT.y + 1.8, YAW, { brings })], { at: FOOT, set: { on: 'station-1', from: 'hangers-1' }, arm: { big, up: 0.4, lifts } });

const robot = (plant: Plant) => plant.team.worker('main') as Fitter;
const place = (plant: Plant) => plant.memory('station-1') as PlaceMemory;
const says = (plant: Plant) => plant.team.says('main')!;
const has = (plant: Plant) => WHEELS.filter((what) => plant.goods.get(place(plant).rides.at(-1)?.good ?? '')?.done.includes(what));
function until(plant: Plant, is: () => boolean, most = 120): number {
  const { time } = plant;
  while (!is() && plant.time - time < most) plant.advance(1 / 60);
  return plant.time - time;
}

describe('a robot with a wheel gripper', () => {
  it('puts both wheels of its side on every car, the rear one first', () => {
    const plant = one(), whole = new Set<string>(), halves = new Set<string>();
    runs(plant, 150, () => {
      const [first, second] = has(plant);
      if (second) whole.add(place(plant).rides.at(-1)!.good);
      else if (first) halves.add(first);
    });
    expect([...halves]).toEqual(WHEELS.slice(0, 1));
    expect(robot(plant).gets).toEqual({ all: 2, some: 2 });
    expect(whole.size).toBeGreaterThanOrEqual(2);
    expect(plant.tally.of('main').parts).toBeGreaterThanOrEqual(2);
  });

  it('holds each in its place until its nuts are tight, which is when the car has it', () => {
    const plant = one();
    until(plant, () => says(plant).text.startsWith('Bolts'));
    const [{ text }, { q }, had] = [says(plant), robot(plant), has(plant)], tight = until(plant, () => has(plant).length === 1, 20);
    expect([text, had]).toEqual(['Bolts the rear left wheel on', []]);
    expect(tight).toBeCloseTo(6, 1);
    expect([robot(plant).q, robot(plant).held]).toEqual([q, null]);
  });

  it('opens its jaws before it goes, and only to where it can get off again', () => {
    const plant = one();
    until(plant, () => says(plant).text.startsWith('Bolts'));
    const { min, max } = robot(plant).arm.grip;
    expect(robot(plant).gap).toBeCloseTo(min, 2);
    until(plant, () => has(plant).length === 1);
    const { q } = robot(plant);
    until(plant, () => robot(plant).q !== q);
    expect(robot(plant).gap).toBe(max);
  });
});

describe('with a tool that is not for that, or an arm that doesn’t lift it', () => {
  it.each([
    ['cups', 'wheels-left', null, 'Needs a wheel gripper for wheels', '. Wheels need a robot with a wheel gripper.'],
    ['jaws', 'left', null, 'Needs a panel gripper for these pieces', '. The rest needs a robot with a panel gripper.'],
    ['cups', 'left', 8, 'These pieces are too heavy for it', '. The rest is too heavy for the robots there.'],
  ] as const)('a robot with %s for %s, lifting %s, says what it takes, has no car wait, and the stage says so too', (big, brings, lifts, text, needs) => {
    const plant = one(brings, big, lifts);
    runs(plant, 20);
    expect([says(plant), robot(plant).mate.gets, said(plant), lacking(plant)!.words.at(-1)]).toEqual([{ state: 'blocked', text }, false, `[main]: ${text}.`, needs]);
    until(plant, () => place(plant).n > 2);
    expect([place(plant).n > 2, plant.tally.of('main').parts]).toEqual([true, 0]);
  });
});
