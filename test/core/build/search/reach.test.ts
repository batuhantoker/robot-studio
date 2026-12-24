import { describe, expect, it } from 'vitest';
import { reaching } from '@/core/build/checks/reach';
import type { Loadout } from '@/core/build/checks/types';
import { type Standing, searchReach } from '@/core/build/search/reach';
import { BARE, arm as part, base, loadout } from '../checks/parts';
import { finish, made, points } from './arm';

const arm = made(), tip = (q: number[]) => points(arm, q)[3];
/** From 0.3 m up it gets as far out as the height above that leaves of its 1 m. */
const down = Array.from({ length: 19 }, (_, i): [number, number] => [(i - 9) / 10, Math.sqrt(1 - ((i - 9) / 10) ** 2)]);
const l: Loadout = loadout({ arm: part({ down, reach: 1.1 }), base: base({ height: 0.3, span: [0.3, 0.4, 0.2, 0.2] }), tool: BARE });
const search = (change: Partial<Standing> = {}, on = l) => finish(searchReach({ arm, floor: 0, stops: () => null, dip: () => 0, ...change }, on));

describe('searching for what a robot on the stage reaches', () => {
  it('ends with the figures of the table when nothing is in the way', () => {
    const { floor, table } = reaching(l).figure;
    expect(search()).toEqual({ floor, table, blocked: [] });
  });

  it('takes the floor for where it is', () => {
    const heights: number[] = [];
    search({ floor: 0.1, stops: (q) => (heights.push(tip(q)[2]), null) });
    expect(Math.min(...heights)).toBeCloseTo(0.11, 3);
    expect(Math.max(...heights)).toBeCloseTo(0.86, 3);
  });

  it('leaves out the sides the base keeps it from, and says which', () => {
    const low = (q: number[]) => tip(q)[2] < 0.1, { floor, table, blocked } = search({ stops: (q) => (low(q) && Math.abs(tip(q)[1]) < 0.4 ? 'base' : null) });
    expect(floor).toEqual({ ahead: null, behind: null, left: expect.any(Number), right: expect.any(Number) });
    expect(blocked).toEqual(['ahead', 'behind']);
    expect(table).toEqual(reaching(l).figure.table);
    expect(search({ stops: (q) => (low(q) ? 'arm' : null) })).toMatchObject({ floor: { ahead: null, left: null }, blocked: [] });
  });

  it('never says more than the table', () => {
    const short = { ...l, arm: part({ down: down.map(([h, out]): [number, number] => [h, 0.8 * out]), reach: 1.1 }) }, most = reaching(short).figure.floor, { floor } = search({}, short);
    expect(floor).toEqual(most);
  });

  it('holds a gripper up by as much as its jaws reach past its tool point', () => {
    const jaws = (q: number[]) => (tip(q)[2] < 0.02 ? 'arm' : null);
    expect(search({ stops: jaws }).floor.ahead).toBeNull();
    expect(search({ stops: jaws, dip: () => 0.02 }).floor.ahead).toBe(reaching(l).figure.floor.ahead);
  });

  it('leaves it at the table where the arm finds no way to stand, and at nothing where the table has none', () => {
    const stiff = made({ elbow: [0, 0.01] });
    expect(search({ arm: stiff, stops: () => 'base' }).floor).toEqual(reaching(l).figure.floor);
    const nowhere = { ahead: null, behind: null, left: null, right: null };
    expect(searchReach({ arm, floor: 0, stops: () => 'base', dip: () => 0 }, { ...l, arm: part({ down: [] }) }).next()).toEqual({ done: true, value: { floor: nowhere, table: nowhere, blocked: [] } });
  });
});
