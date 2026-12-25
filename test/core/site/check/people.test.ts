import '../../../support/stand-ins/fill';
import { describe, expect, it } from 'vitest';
import { idle } from '@/core/site/check/people';
import { layout } from '@/core/site/layout';
import type { Item, Settings } from '@/core/site/types';
import { pressed, told } from '../../../support/checks';
import { chain, item, site } from '../../../support/site';

const says = (...items: Item[]) => { const all = layout(site(...items)); return idle(all, new Map()).map((p) => told(all, p)); };
const mill = item('mill-1', 0, 4), feed = chain({ x: -4, y: 0, yaw: 0 }, ['infeed-1', { what: 'blank' }], ['belt-1', { hold: true }]);
const operator = (set: Settings = {}) => item('operator-1', 0, 1, 0, set), carrier = (set: Settings = {}) => item('carrier-1', 0, 1, 0, set);

describe('people without work', () => {
  it('ask for a place, and find one', () => {
    expect(says(operator())).toEqual(['Operator has no place to work.']);
    expect(says(operator(), mill)).toEqual(['Operator has no place to work. [Find one]']);
    expect(pressed(site(operator(), mill))!.items[0].set.at).toBe('mill-1');
  });

  it('ask again when their place is gone', () => {
    expect(says(operator({ at: 'mill-7' }), mill)).toEqual(['Operator has no place to work. [Find one]']);
  });

  it('need somewhere for what they take out of a machine they feed, and nothing to look after one', () => {
    expect(says(operator({ at: 'mill-1' }), mill)).toEqual([]);
    expect(says(operator({ at: 'mill-1', from: 'belt-1' }), mill, ...feed)).toEqual(['Operator has nowhere to put finished parts.']);
    expect(says(operator({ at: 'mill-1', from: 'belt-1' }), mill, ...feed, item('bench-1', 3, 1))).toEqual(['Operator has nowhere to put finished parts. [Find a place]']);
  });

  it('carry from one place to another', () => {
    const pallets = [item('pallet-1', 3, 1), item('pallet-2', 6, 1, 0, { layers: 0 })];
    expect(says(carrier())).toEqual(['Carrier has nothing to take things from.']);
    expect(says(carrier({ from: 'pallet-1' }), pallets[0])).toEqual(['Carrier has nowhere to bring things.']);
    expect(says(carrier({ from: 'pallet-1', to: 'pallet-2' }), ...pallets)).toEqual([]);
  });
});
