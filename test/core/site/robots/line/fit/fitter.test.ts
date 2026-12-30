/** A robot that puts panels on cars: it has the next one ready, puts on what a car wants, hangs back what it doesn't, and stays out of the way of cars. */
import { describe, expect, it } from 'vitest';
import { moved } from '@/core/site/edit/change';
import { adjusted } from '@/core/site/edit/lines/adjust';
import type { Good } from '@/core/site/goods';
import type { Hangers } from '@/core/site/line/hangers/conveyor';
import type { PlaceMemory } from '@/core/site/line/places/place';
import type { Fitter } from '@/core/site/robots/line/fit/fitter';
import type { Plant } from '@/core/site/run/plant';
import type { Item, Settings } from '@/core/site/types';
import { runs, staffed } from '../../../../../support/site/arms';
import { chain, item } from '../../../../../support/site/made';

const LEFT = ['door-front-left', 'door-rear-left', 'bonnet'], YAW = -Math.PI / 2;
const lineOf = (what: string): Item[] => chain({ x: -9, y: 0, yaw: 0 }, ['linestart-1', { what }], ['station-1', {}], ['lineend-1', {}]), X = lineOf('welded').find((i) => i.id === 'station-1')!.at.x;
const FOOT = { x: X + 1.8, y: 2.2, yaw: YAW }, HANGERS = item('hangers-1', FOOT.x - 2.2, FOOT.y + 1.8, YAW, { brings: 'left' }), JOB = { on: 'station-1', from: 'hangers-1' }, CUPS = { big: 'cups', up: 0.6 } as const;
const one = ({ what = 'welded', hangers = HANGERS, set = JOB as Settings } = {}): Plant => staffed([...lineOf(what), hangers], { at: FOOT, set, arm: CUPS });

const robot = (plant: Plant, key = 'main') => plant.team.worker(key) as Fitter;
const place = (plant: Plant) => plant.memory('station-1') as PlaceMemory;
const car = (plant: Plant): Good | undefined => plant.goods.get(place(plant).rides.at(-1)?.good ?? '');
const says = (plant: Plant, key = 'main') => plant.team.says(key)!.text;
const has = (plant: Plant) => LEFT.filter((what) => car(plant)?.done.includes(what));
function until(plant: Plant, is: () => boolean, most = 120): number {
  const { time } = plant;
  while (!is() && plant.time - time < most) plant.advance(1 / 60);
  return plant.time - time;
}

describe('a robot that puts panels on', () => {
  it('puts on all it is brought, one after the other, and the car goes on once it is out of the way', () => {
    const plant = one(), left = new Map<string, [string[], boolean]>();
    runs(plant, 170, () => {
      const now = car(plant);
      if (now && !place(plant).stands && has(plant).length === 3 && !left.has(now.id)) left.set(now.id, [now.done.filter((what) => LEFT.includes(what)), robot(plant).mate.clear]);
    });
    expect([...left.values()]).toEqual([[LEFT, true], [LEFT, true]]);
    expect(robot(plant).gets).toEqual({ all: 3, some: 3 });
    expect(plant.tally.of('main').parts).toBeGreaterThanOrEqual(2);
  });

  it('has the next one in its hand before a car comes, once it knows that those want it', () => {
    const plant = one();
    until(plant, () => plant.tally.of('main').parts === 1);
    until(plant, () => !place(plant).stands);
    until(plant, () => !!place(plant).stands);
    expect(robot(plant).held?.good.what).toBe('car/door-front-left');
  });

  it('holds each in its place until it is fixed, and has the conveyor go on meanwhile', () => {
    const plant = one(), n = () => (plant.memory('hangers-1') as Hangers).n;
    until(plant, () => says(plant).startsWith('Puts the front left door on'));
    expect(n()).toBe(1);
    const time = until(plant, () => has(plant).length === 1);
    expect(time).toBeGreaterThan(3);
    expect(robot(plant).held).toBeNull();
    until(plant, () => robot(plant).gap === robot(plant).arm.grip.max);
    until(plant, () => !!robot(plant).held);
    expect(robot(plant).held!.good.what).toBe('car/door-rear-left');
  });

  it('tells its cups how deep the panel is under each while it is at one, and nothing before', () => {
    const plant = one();
    expect(robot(plant).cups).toBeUndefined();
    until(plant, () => !!robot(plant).held);
    const { cups } = robot(plant);
    expect(cups).toHaveLength(6);
    expect(Math.max(...cups!)).toBeLessThan(0.054);
    until(plant, () => !robot(plant).held);
    until(plant, () => robot(plant).gap === robot(plant).arm.grip.max);
    runs(plant, 0.6);
    // On its way back from it.
    robot(plant).cups!.forEach((v, i) => expect(v).toBeGreaterThan(cups![i] + 0.02));
  });
});

describe('where cars want something else', () => {
  it('lets the conveyor go on until the right one is there', () => {
    const plant = one({ hangers: { ...HANGERS, set: { brings: 'left' } } });
    until(plant, () => !!place(plant).stands);
    car(plant)!.done.push('door-front-left', 'door-rear-left');
    until(plant, () => has(plant).length === 3);
    expect(car(plant)!.done.filter((what) => what === 'bonnet')).toHaveLength(1);
    expect((plant.memory('hangers-1') as Hangers).n).toBe(3);
  });

  it('hangs back what this car has already', () => {
    const plant = one();
    until(plant, () => !!robot(plant).held);
    const { good } = robot(plant).held!;
    car(plant)!.done.push('door-front-left');
    until(plant, () => says(plant).startsWith('Hangs the front left door back'), 10);
    until(plant, () => !robot(plant).held, 20);
    expect([good.on, good.by, plant.on('hangers-1').includes(good)]).toEqual(['hangers-1', null, true]);
    until(plant, () => has(plant).length === 3);
    expect(has(plant)).toEqual(LEFT);
  });

  it('leaves cars alone that want nothing of it, which go on, and says why once that isn’t just one', () => {
    const plant = one({ what: 'painted' }), heard = new Set<string>();
    runs(plant, 80, () => void heard.add(says(plant)));
    expect([robot(plant).held, says(plant), plant.on('hangers-1').some((g) => g.by), plant.tally.of('main').parts]).toEqual([null, 'Cars have these pieces already', false, 0]);
    expect([...heard].slice(-2)).toEqual(['Waits for the next car', 'Cars have these pieces already']);
    expect(place(plant).n).toBeGreaterThan(3);
  });
});

describe('somebody who steers it', () => {
  it('keeps the car waiting, and it goes on with what it has in its hand', () => {
    const plant = one();
    until(plant, () => says(plant).startsWith('Brings'));
    runs(plant, 0.5);
    const { held, q } = robot(plant), { good } = held!, by = q.map((v, i) => v + (i === 5 ? 0.2 : 0));
    plant.team.leads('main', by);
    runs(plant, 10, () => plant.team.leads('main', by));
    expect([robot(plant).held?.good, place(plant).stands, robot(plant).mate.clear]).toEqual([good, true, false]);
    plant.team.leads('main', null);
    until(plant, () => has(plant).length === 1);
    expect([has(plant), plant.goods.has(good.id)]).toEqual([['door-front-left'], false]);
  });

  it('gets the panel back onto its hanger when it is taken off its work', () => {
    const plant = one();
    until(plant, () => !!robot(plant).held);
    const { good } = robot(plant).held!;
    plant.team.dismiss('main');
    expect([good.by, good.on, plant.on('hangers-1').includes(good)]).toEqual([null, 'hangers-1', true]);
  });
});

describe('a panel that is half on', () => {
  it('is on the car when the robot is taken off its work', () => {
    const plant = one();
    until(plant, () => says(plant).startsWith('Puts'));
    const { good } = robot(plant).held!;
    runs(plant, 1);
    plant.team.dismiss('main');
    expect([has(plant), plant.goods.has(good.id)]).toEqual([['door-front-left'], false]);
  });

  it('is put on once more after somebody has steered it, and no other panel goes by meanwhile', () => {
    const plant = one();
    until(plant, () => says(plant).startsWith('Puts'));
    runs(plant, 1);
    const { q } = robot(plant);
    runs(plant, 8, () => plant.team.leads('main', q));
    plant.team.leads('main', null);
    until(plant, () => has(plant).length === 1);
    expect((plant.memory('hangers-1') as Hangers).n).toBe(1);
    until(plant, () => has(plant).length === 3);
    expect(car(plant)!.done.filter((what) => LEFT.includes(what))).toEqual(LEFT);
  });
});

describe('a stage that is changed while it works', () => {
  it('has it think again for a conveyor that has been moved', () => {
    const plant = one();
    until(plant, () => has(plant).length === 1);
    plant.refit(moved(plant.layout.site, { 'hangers-1': { ...HANGERS.at, y: HANGERS.at.y + 0.2 } }));
    until(plant, () => robot(plant).gets === null, 30);
    until(plant, () => has(plant).length === 3);
    expect(has(plant)).toEqual(LEFT);
  });

  it('lets the cars go on where it gets to nothing any more, and says so', () => {
    const plant = one();
    until(plant, () => has(plant).length === 1);
    const { n } = place(plant);
    plant.refit(moved(plant.layout.site, { 'hangers-1': { ...HANGERS.at, y: HANGERS.at.y + 4 } }));
    until(plant, () => place(plant).n > n + 1);
    expect(place(plant).n).toBeGreaterThan(n + 1);
    expect([robot(plant).gets, says(plant), plant.team.says('main')!.state]).toEqual([{ all: 3, some: 0 }, 'Can’t get pieces to Station', 'blocked']);
  });

  it('tells what it lacks, and doesn’t keep cars waiting for that', () => {
    const plant = one(), set = (more: Settings) => { plant.refit(adjusted(plant.layout, 'main', more)); runs(plant, 2); return says(plant); };
    expect(set({ from: '' })).toBe('Needs an overhead conveyor to take from');
    expect(robot(plant).mate.gets).toBe(false);
    expect(set({ from: 'hangers-1', on: '' })).toBe('Has no line to put pieces on');
    expect(set({ on: 'station-1' })).not.toMatch(/^(Has|Needs)/);
  });

  it('leaves a conveyor to the first robot that takes from it', () => {
    const plant = staffed([...lineOf('welded'), HANGERS], { at: FOOT, set: JOB, arm: CUPS }, { at: { x: X - 3, y: 2.6, yaw: YAW }, set: JOB, arm: CUPS });
    runs(plant, 20);
    expect([says(plant, 'r2'), robot(plant, 'r2').mate.gets]).toEqual(['Another robot takes from Overhead conveyor', false]);
    until(plant, () => has(plant).length === 3);
    expect(has(plant)).toEqual(LEFT);
  });
});
