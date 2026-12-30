/** What a unit goes through by itself does to it what is one of its steps, and lets others through. */
import { expect, it } from 'vitest';
import type { Rides } from '@/core/site/line/places/rides';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { chain, site } from '../../../../support/site/made';

const PACK: OwnData = { name: 'Pack', parts: { tray: { size: [1, 1, 0.1], at: [0, 0, 0], mass: 5 }, lid: { size: [1, 1, 0.1], at: [0, 0, 0.1], mass: 1 } } };
const own = idOf(PACK);

/** What a tunnel says while one goes through, how long that stands in there, and what has been done to it afterwards. */
function through(type: string, product: string, what: string, first = 'none'): { heard: Set<string>; stood: number; done: readonly string[] } {
  const link = (id: string, set: Settings) => [id, { ...set, product }] as const, line = chain({ x: 0, y: 0, yaw: 0 }, link('linestart-1', { what }), link('tunnel-1', { type, time: 30, first }), link('station-1', { wait: 100 }));
  const plant = new Plant({ ...site(...line), products: { [own]: PACK } }), memory = (id: string) => plant.memory(id) as Rides, heard = new Set<string>();
  let stood = 0;
  while (!memory('station-1').stands && plant.time < 200) {
    plant.advance(1 / 30);
    heard.add(plant.says('tunnel-1')!.text.replace(/\d+/, 'N'));
    if (memory('tunnel-1').stands) stood += 1 / 30;
  }
  return { heard, stood, done: plant.goods.get(memory('station-1').rides[0].good)!.done };
}

it('primes, dries and checks what is primed, painted and checked', () => {
  const [primer, oven, light] = [through('primer', 'car', 'welded'), through('oven', 'car', 'painted'), through('light', 'car', 'painted')];
  expect([primer.done.at(-1), oven.done.at(-1), light.done.at(-1)]).toEqual(['primed', 'painted', 'checked']);
  expect([primer, oven, light].every(({ stood }) => stood > 29.9)).toBe(true);
  // The oven leaves the paint as it is.
  expect(through('oven', 'car', 'welded', 'painted').done.filter((step) => step.startsWith('painted'))).toEqual([expect.stringMatching(/^painted-[a-z]+$/)]);
  expect([primer.heard.has('Primes a car, N s left'), oven.heard.has('Dries the paint, N s left'), light.heard.has('Checks a car, N s left')]).toEqual([true, true, true]);
});

it('lets through at once what gets no primer and no paint, says so, and does nothing to it', () => {
  const [primer, oven, light] = ['primer', 'oven', 'light'].map((type) => through(type, own, 'lid'));
  expect([primer, oven, light].map(({ done }) => done)).toEqual([['tray', 'lid'], ['tray', 'lid'], ['tray', 'lid', 'checked']]);
  // Only until the doors are open.
  expect([primer.stood < 5, oven.stood < 5, light.stood > 29.9]).toEqual([true, true, true]);
  expect([...primer.heard, ...oven.heard]).toEqual(['Packs get no primer', 'Packs have no paint to dry']);
});
