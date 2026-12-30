/** A robot that puts parts on, when its conveyor is told to bring others, or something else is built. */
import { describe, expect, it } from 'vitest';
import { adjusted } from '@/core/site/edit/lines/adjust';
import type { PlaceMemory } from '@/core/site/line/places/place';
import { knows } from '@/core/site/products/all';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import type { Fitter } from '@/core/site/robots/line/fit/fitter';
import { wordOf } from '@/core/site/robots/line/fit/handler';
import { lacking } from '@/core/site/run/counts/covered';
import type { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { runs, staffed } from '../../../../../support/site/arms';
import { chain, item } from '../../../../../support/site/made';

const YAW = -Math.PI / 2, LINE = chain({ x: -9, y: 0, yaw: 0 }, ['linestart-1', { what: 'welded' }], ['station-1', {}], ['lineend-1', {}]), X = LINE.find((i) => i.id === 'station-1')!.at.x;
const FOOT = { x: X + 1.8, y: 2.2, yaw: YAW }, HANGERS = item('hangers-1', FOOT.x - 2.2, FOOT.y + 1.8, YAW, { brings: 'left' });

const robot = (plant: Plant) => plant.team.worker('main') as Fitter;
const says = (plant: Plant) => plant.team.says('main')!.text;
const held = (plant: Plant) => robot(plant).held?.good.what;
function until(plant: Plant, is: () => boolean, most = 120): void {
  for (let t = 0; !is() && t < most * 60; t++) plant.advance(1 / 60);
  expect(is()).toBe(true);
}
const change = (plant: Plant, id: string, set: Settings) => plant.refit(adjusted(plant.layout, id, set));

/** It has a door in its hand, on the way to a car or already at it. */
function busy(text: RegExp): Plant {
  const plant = staffed([...LINE, HANGERS], { at: FOOT, set: { on: 'station-1', from: 'hangers-1' }, arm: { big: 'cups', up: 0.6 } });
  until(plant, () => text.test(says(plant)));
  expect(held(plant)).toBe('car/door-front-left');
  return plant;
}

describe.each([['on its way to a car', /^Brings the/], ['at a car', /^Puts the/]])('with a door in its hand, %s', (_, text) => {
  it('has none any more once that comes no more, and goes on with what does', () => {
    const plant = busy(text), door = robot(plant).held!.good, unit = plant.goods.get((plant.memory('station-1') as PlaceMemory).rides.at(-1)!.good)!;
    change(plant, 'hangers-1', { brings: 'bonnet' });
    expect([held(plant), plant.goods.has(door.id), unit.done.includes('door-front-left')]).toEqual([undefined, false, false]);
    until(plant, () => unit.done.includes('bonnet'));
  });

  it('keeps it where that still comes', () => {
    const plant = busy(text), door = robot(plant).held!.good;
    change(plant, 'hangers-1', { speed: 0.6 });
    expect(robot(plant).held?.good).toBe(door);
  });

  it('lets go of it once something else is built, whose parts it takes then', () => {
    const plant = busy(text);
    change(plant, 'station-1', { product: 'cabinet' });
    expect(held(plant)).toBeUndefined();
    expect([...plant.goods.values()].every((g) => g.what.startsWith('cabinet'))).toBe(true);
    for (let i = 0; i < 60 * 60; i++) plant.advance(1 / 60);
    expect(says(plant)).not.toMatch(/undefined/);
  });

  it('can be taken away right after that', () => {
    const plant = busy(text);
    change(plant, 'station-1', { product: 'cabinet' });
    plant.team.dismiss('main');
    expect(plant.on('main')).toEqual([]);
  });
});

it('says that it finds no hold where pieces are too small for its cups', () => {
  const mass = 1, CLIPS: OwnData = { name: 'Board', parts: { board: { size: [1.6, 1, 0.05], at: [0, 0, 0], mass: 9 }, 'clip-1': { size: [0.05, 0.05, 0.05], at: [0.3, 0.3, 0.05], mass }, 'clip-2': { size: [0.05, 0.05, 0.05], at: [-0.3, 0.3, 0.05], mass } } }, product = idOf(CLIPS);
  knows({ [product]: CLIPS });
  const plant = staffed([...LINE.map((i) => ({ ...i, set: { product } })), { ...HANGERS, set: { product, brings: 'clip-1' } }], { at: FOOT, set: { on: 'station-1', from: 'hangers-1' }, arm: { big: 'cups', up: 0.6 } });
  runs(plant, 20);
  expect([says(plant), lacking(plant)!.words.at(-1)]).toEqual(['Finds no hold on these pieces', '. The gripper finds no hold on the rest.']);
});

it('speaks of a piece as one does: "the windshield", but "module 2"', () => {
  const PACK: OwnData = { name: 'Pack', parts: { tray: { size: [1, 1, 0.1], at: [0, 0, 0], mass: 5 }, 'module-2': { size: [1, 1, 0.1], at: [0, 0, 0.1], mass: 1 } } }, id = idOf(PACK);
  knows({ [id]: PACK });
  expect(['car/windscreen', `${id}/tray`, `${id}/module-2`].map((what) => wordOf({ what }))).toEqual(['the windshield', 'the tray', 'module 2']);
});
