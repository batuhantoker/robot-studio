import { expect, it } from 'vitest';
import { stuck } from '@/core/site/check/stuck';
import type { GoodId } from '@/core/site/goods';
import { layout } from '@/core/site/layout';
import { GOODS } from '@/core/site/loose/ready';
import { aGood, nameOf, placeOf, troubles } from '@/core/site/people/jobs/words';
import type { Body } from '@/core/site/run/behaviour';
import { Plant } from '@/core/site/run/plant';
import type { Site } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

const LONGEST = 48;

it('what is wrong reads on from a name, and is short with the longest one too', () => {
  const on = layout(site({ ...item('pallet-12'), name: 'The pallet right beside the big gate' }));
  for (const got of ['lost', 'far', 'robot', 'tight']) {
    const { state, text } = troubles(got, nameOf(on, 'pallet-12'))!;
    expect([state, text.length <= LONGEST, /^(Has|Can’t) /.test(text)]).toEqual(['blocked', true, true]);
  }
  for (const what of Object.keys(GOODS) as GoodId[]) expect(`Can’t put ${aGood(what)} ${placeOf(on, 'pallet-12')}`.length).toBeLessThanOrEqual(LONGEST);
});

const ring = item('fence-1', 0, 0, 0, { door: 'none' }, [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6], [-1.6, -1.6]]);
const goes = [item('pallet-2', 5, 0, 0, { load: 'none' }), item('carrier-1', 3, 2, 0, { from: 'pallet-1', to: 'pallet-2' })];
const WRONG: readonly { text: string; on: Site; robots?: Body[] }[] = [
  { text: 'can’t get to Pallet', on: site(item('pallet-1'), ring, ...goes) },
  { text: 'has too little room at Shelf', on: site(item('shelf-1', 0, 0, 0, { filled: 100, bays: 1, depth: 0.4 }), item('bench-3', 0.95, 0, 0, { length: 2.4, depth: 0.6 }), goes[0], item('carrier-1', 3, 2, 0, { from: 'shelf-1', to: 'pallet-2' })) },
  { text: 'has a robot in the way at CNC mill', on: site(item('mill-1'), item('trolley-1', 4, -2), goes[0], item('operator-1', 4, 1, 0, { at: 'mill-1', from: 'trolley-1', to: 'pallet-2' })), robots: [{ id: 'robot-1', x: 1.6, y: 0, r: 0.5 }] },
  { text: 'can’t put a finished part in Press', on: site(item('press-1'), item('trolley-1', 3, -2.6), item('mill-1', 0, 5, 0, { cycle: 20 }), item('trolley-2', 3, 2.2, 0, { load: 'none' }), item('operator-1', 3, 5, 0, { at: 'mill-1', from: 'trolley-1', to: 'trolley-2' }), item('operator-2', 3, 0, 0, { at: 'press-1', from: 'trolley-2', to: 'trolley-1' })) },
];

it.each(WRONG)('whoever $text says it until something is changed, so that it is shown', ({ text, on, robots = [] }) => {
  const plant = new Plant(on);
  plant.robots = robots;
  let since = -1;
  for (let i = 0; i < 120 * 30; i++) {
    plant.advance(1 / 30);
    const shown = stuck(plant).map((p) => p.words.filter((w) => typeof w === 'string').join('').trim());
    if (since < 0 && shown.length) since = plant.time;
    if (since > 0) expect([plant.time, shown]).toEqual([plant.time, [`${text}.`]]);
  }
  expect(since).toBeGreaterThan(0);
  expect(since).toBeLessThan(90);
  expect(stuck(plant)[0].label).toBe('Show it');
});
