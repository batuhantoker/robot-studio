import { expect, it } from 'vitest';
import { flat, out } from '@/core/site/frames';
import { isInside } from '@/core/site/people/walk/cells';
import { Plant } from '@/core/site/run/plant';
import { chain, item, site } from '../../../../support/site/made';
import { PeopleWatch, memoryOf } from '../watch';

/** A belt that goes in among robots behind a fence with a light curtain, and somebody who brings it parcels from a pallet, until it is full. */
function run(pallet: readonly [number, number], home: readonly [number, number]) {
  const plant = new Plant(site(
    ...chain(flat(-5, 0), ['belt-1', { length: 8 }]),
    item('fence-1', 0, 0, 0, { door: 'none' }, [[0, -3], [6, -3], [6, 3], [0, 3], [0, -3]]), item('curtain-1', 3, -3, Math.PI / 2, { width: 1.5 }),
    item('pallet-1', ...pallet, 0, { load: 'parcel', parcels: 5 }), item('carrier-1', ...home, 0, { from: 'pallet-1', to: 'belt-1' }),
  )), said = new Set<string>();
  let inside = 0;
  const watch = new PeopleWatch(plant).run(240, () => {
    said.add(plant.says('carrier-1')!.text);
    if (isInside(plant.layout, out(plant.layout.items.get('carrier-1')!.item.at, memoryOf(plant, 'carrier-1').at))) inside++;
  });
  return { plant, said, watch, inside };
}

it('nobody goes in among robots for room on a belt that they get at from outside', () => {
  const { said, watch, inside } = run([-3, -2.6], [-3, -1.2]);
  expect([...watch.wrong]).toEqual([]);
  expect(inside).toBe(0);
  expect(said).toContain('Waits for room on Belt');
  expect([...said].filter((text) => /^Can’t|^Has/.test(text))).toEqual([]);
});

it('whoever has something to do in there uses the part of the belt that is in there', () => {
  const { plant, watch, inside } = run([3.6, 1.8], [2, 1.2]);
  expect([...watch.wrong]).toEqual([]);
  expect(inside).toBeGreaterThan(0);
  expect(plant.on('belt-1').length).toBeGreaterThan(3);
});
