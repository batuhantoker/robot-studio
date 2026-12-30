/** Loose goods of a stage's own in machines that work on one kind only. */
import { expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import { item, ownGood, site } from '../../../support/site/made';

const HERE = { x: 1, y: 1, z: 1, yaw: 0 };

it.each([['mill-1', 'blank'], ['press-1', 'blank'], ['lathe-1', 'bar']] as const)('are worked on in a %s where they are like its blank and as large', (id, like) => {
  const plant = new Plant(site(item(id), item('belt-1', 5)));
  const places = (what: string) => { const good = plant.make(what, 'belt-1', HERE), all = plant.places(good, id); plant.drop(good); return all.length > 0; };
  expect([like, ownGood({ like, name: 'Cast one', mass: 2 }), ownGood({ like, size: [0.1, 0.1, 0.06] }), ownGood({ like: 'carton', name: 'Other' })].map(places)).toEqual([true, true, false, false]);
});
