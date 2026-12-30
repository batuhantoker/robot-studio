/** Which robot puts which panel on, and at which stop. */
import { expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { CAR } from '@/core/site/products/car/car';
import { broughtBy, isShared, piecesOf } from '@/core/site/robots/line/fit/shares';
import type { Feet } from '@/core/site/robots/line/task';
import type { Site, Spot } from '@/core/site/types';
import { item, site } from '../../../../../support/site/made';

const THINGS = [item('station-1', 0, 0), item('station-2', 12, 0, 0, { stops: '2', apart: 2 }), item('hangers-1', 0, 5, 0, { brings: 'left' }), item('hangers-2', 5, 5, 0, { brings: 'doors-left' }), item('hangers-3', 9, 5, 0, { brings: 'right' }), item('bench-1', 0, 9)];
const at = layout(site(...THINGS)), beside = (x: number): Spot => ({ x, y: 2, yaw: 0 });
const feet = (me: number, ...all: [x: number, from: string][]): Feet => () => ({ all: all.map(([x]) => beside(x)), from: all.map(([, from]) => from), me });
const named = (on: string, f: Feet) => piecesOf(at, on, f).map(({ i, stop }) => `${CAR.pieces[i]} ${stop}`);

it('has brought what its conveyor has, and nothing by other things', () => {
  expect(broughtBy(at, 'hangers-1')).toEqual(['car/door-front-left', 'car/door-rear-left', 'car/bonnet']);
  expect([broughtBy(at, 'bench-1'), broughtBy(at, 'gone'), broughtBy(at, '')]).toEqual([[], [], []]);
});

it('puts all of that on where nobody else has the same brought', () => {
  expect(named('station-1', feet(0, [2, 'hangers-1'], [-2, 'hangers-3']))).toEqual(['door-front-left 0', 'door-rear-left 0', 'bonnet 0']);
  expect(named('station-1', feet(1, [2, 'hangers-1'], [-2, 'hangers-3']))).toEqual(['door-front-right 0', 'door-rear-right 0', 'tailgate 0']);
});

it('leaves to another one what is nearer to that', () => {
  const both: [number, string][] = [[1.5, 'hangers-1'], [-1.5, 'hangers-2']];
  expect([named('station-1', feet(0, ...both)), named('station-1', feet(1, ...both))]).toEqual([['door-front-left 0', 'bonnet 0'], ['door-rear-left 0']]);
});

it('does each at one stop of a place that has two', () => {
  const all = named('station-2', feet(0, [12, 'hangers-1']));
  expect(all).toHaveLength(3);
  expect(new Set(all.map((s) => s.split(' ')[0])).size).toBe(3);
  expect([named('bench-1', feet(0, [0, 'hangers-1'])), named('gone', feet(0, [0, 'hangers-1'])), named('station-1', feet(-1))]).toEqual([[], [], []]);
});

it('can’t be two robots at one conveyor: the first of them has it', () => {
  const robots = [['main', 'hangers-1', ''], ['r2', 'hangers-1', 'station-1'], ['r3', 'hangers-1', 'station-1'], ['r4', 'hangers-2', 'station-1']].map(([key, from, on]) => ({ key, at: beside(0), set: { from, on } }));
  const there = layout({ ...site(...THINGS), robots } as Site);
  expect(['r2', 'r3'].map((key) => isShared(there, 'hangers-1', key))).toEqual([false, true]);
  expect(isShared(there, 'hangers-2', 'r4')).toBe(false);
});
