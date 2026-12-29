/** The button that has pallets changed: what it adds, and that it is of use then. */
import { describe, expect, it } from 'vitest';
import { mended, problems } from '@/core/site/check/all';
import { stuck } from '@/core/site/check/stuck';
import { layout } from '@/core/site/layout';
import { Plant } from '@/core/site/run/plant';
import type { Item, Settings } from '@/core/site/types';
import { told } from '../../../support/site/checks';
import { docked } from '../../../support/site/docked';
import { item, site } from '../../../support/site/made';
import { fill } from '../storage/handling';
import { TruckWatch } from '../trucks/watch';

const OUT: Settings = { load: 'none', high: 0.5 }, HALL = item('hall-1', 0, 0, 0, { type: 'warehouse', length: 16, width: 12, height: 5 });
const [DOCK, TRUCK] = docked({ x: 5, y: 0, yaw: 0 });

/** A stage whose pallet-1 is full: what it says, and what its button makes of it. */
function filled(...items: Item[]) {
  const plant = new Plant(site(...items));
  fill(plant, 'pallet-1', 'carton');
  for (let t = 0; t < 8; t++) plant.advance(1);
  const all = stuck(plant), next = all[0]?.tries ? mended(all[0], plant.layout, new Map()) : null;
  return { plant, says: all.map((p) => told(plant.layout, p)), next, added: next?.items.filter((i) => !items.some((o) => o.id === i.id)) ?? [] };
}

describe('a pallet that nobody fetches', () => {
  it.each<[string, Item[], string, string[]]>([
    ['in the open', [], 'Pallet is full, and nobody fetches it. [Add a truck and a dock]', ['dock', 'truck']],
    ['in a hall', [HALL], 'Pallet is full, and nobody fetches it. [Add a truck and a dock]', ['dock', 'truck']],
    ['with a dock', [DOCK], 'Pallet is full, and nobody fetches it. [Add a pallet truck]', ['truck']],
    ['with a truck', [TRUCK], 'Pallet truck finds no loading dock. [Add a loading dock]', ['dock']],
  ])('%s gets what is missing, and is changed then', (_, others, text, kinds) => {
    const { plant, says, next, added } = filled(item('pallet-1', -1, 1, 0.3, OUT), ...others);
    expect([says, added.map((i) => i.kind)]).toEqual([[text], kinds]);
    expect(problems(layout(next!), new Map())).toEqual([]);
    if (others.includes(HALL)) expect(added[0].set.stands).toBe('wall');
    plant.refit(next!);
    const watch = new TruckWatch(plant).run(100);
    expect([...watch.wrong, watch.changed, plant.on('pallet-1').length]).toEqual([1, 0]);
    expect(stuck(plant)).toEqual([]);
  });

  it('says so of an empty one that began full, too, but not of one that is in use', () => {
    const plant = new Plant(site(item('pallet-1', 0, 0, 0, { cartons: 1 }), item('pallet-2', 3, 0, 0, OUT))), says = () => stuck(plant).map((p) => told(plant.layout, p));
    plant.advance(1);
    expect(says()).toEqual([]);
    plant.on('pallet-1').forEach((g) => plant.drop(g));
    plant.advance(1);
    expect(says()).toEqual(['Pallet is empty, and nobody brings the next one. [Add a truck and a dock]']);
  });

  it('has nobody to miss where people or robots see to it by hand', () => {
    const [full, empty] = [item('pallet-1', 0, 0, 0, OUT), item('pallet-2', 3, 0, 0, { cartons: 1 })], says = (...jobs: Settings[]) => {
      const plant = new Plant({ ...site(full, empty, item('carrier-1', 0, 4, 0, jobs[0])), robots: jobs.slice(1).map((set) => ({ key: 'main', at: { x: 9, y: 9, yaw: 0 }, set })) });
      fill(plant, 'pallet-1', 'carton');
      plant.on('pallet-2').forEach((g) => plant.drop(g));
      plant.advance(1 / 30);
      return ['pallet-1', 'pallet-2'].map((id) => plant.says(id)!.state);
    };
    expect(says({ from: 'pallet-2', to: 'pallet-1' })).toEqual(['blocked', 'blocked']);
    expect(says({ from: 'pallet-1', to: 'pallet-2' })).toEqual(['waits', 'waits']);
    expect(says({}, { from: 'pallet-1' })).toEqual(['waits', 'blocked']);
  });

  it('gets nothing that would be of no use, where no truck can get to it', () => {
    const { says, next } = filled(item('pallet-1', 0, 0, 0, OUT), item('bench-1', 0, 1.2, Math.PI / 2, { length: 3 }), item('bench-2', 0, -1.2, Math.PI / 2, { length: 3 }));
    expect([says, next]).toEqual([['Pallet is full, and nobody fetches it. [Add a truck and a dock]'], null]);
  });
});
