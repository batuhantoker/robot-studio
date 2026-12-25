import { describe, expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import { type Work, cluttered } from './clutter';
import { PeopleWatch } from './watch';

/** Each of these has once kept somebody in the same place for good, or put what they carry into something. */
const STAGES: readonly (readonly [Work, number, string])[] = [
  ['press', 238, 'at the end of a line that ends close to a thing'],
  ['bench and belts', 10223, 'at the end of a line that ends close to a belt'],
  ['lathe', 10153, 'before a panel with a thing beside it'],
  ['press', 633, 'before a panel with no room at it'],
  ['pallets', 286, 'with a load that has to go in under something'],
  ['two carriers', 49, 'with a load held high under something'],
  ['pallets', 886, 'where their hands don’t get to a place'],
  ['two carriers', 859, 'with no room to step back'],
  ['two carriers', 154, 'where there is no room to make way'],
  ['two carriers', 209, 'too near to a thing, with somebody on the way out'],
  ['two carriers', 359, 'behind somebody who has just moved'],
  ['two carriers', 419, 'with a corner of a path close to a thing'],
  ['two carriers', 884, 'beside a pile that hangs over its pallet'],
  ['two carriers', 2144, 'under what somebody else holds'],
  ['bench beside a press', 10606, 'before somebody who stands in a gap'],
];

describe('whatever stands round them, nobody tries the same for ever', () => {
  it.each(STAGES)('%s, stage %i, %s', (work, seed) => {
    expect([...new PeopleWatch(new Plant(cluttered(work, seed))).run(90).wrong]).toEqual([]);
  });
});
