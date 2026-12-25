import { describe, expect, it } from 'vitest';
import { GOODS, type GoodId } from '@/core/site/goods';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { item, site } from '../../../support/site/made';
import { down, fill, layerOf, meet, offered, up } from './handling';

const ID = 'pallet-1';
const of = (set: Settings = {}) => new Plant(site(item(ID, 3, 1, 0.4, set)));

describe('a pallet', () => {
  it('starts with as many layers as it is set to, and says so', () => {
    const says = (set: Settings) => of(set).says(ID);
    expect([says({}), says({ load: 'tote', totes: 6 }), says({ load: 'none' })]).toEqual([
      { state: 'waits', text: '12 cartons' }, { state: 'waits', text: '24 totes, full' }, { state: 'waits', text: 'Empty' },
    ]);
  });

  it.each(['carton', 'tote'] as const)('is taken down and built up again twice with a %s in every place, layer by layer', (load) => {
    const plant = of({ load }), was = plant.on(ID).map((g) => ({ ...g.at })), n = was.length / 4;
    for (let round = 0; round < 2; round++) {
      const gone = down(plant, ID);
      expect(gone.map(layerOf)).toEqual(Array.from({ length: n * 4 }, (_, i) => n - 1 - Math.floor(i / 4)));
      plant.advance(1 / 60);
      expect(plant.says(ID)).toEqual({ state: 'waits', text: 'Empty' });
      up(plant, ID, gone);
      expect(plant.on(ID).map(layerOf)).toEqual(Array.from({ length: n * 4 }, (_, i) => Math.floor(i / 4)));
      expect(plant.on(ID).map((g) => [g.at.x, g.at.y, g.at.z].map((v) => expect.closeTo(v, 9)))).toEqual(was.map(({ x, y, z }) => [x, y, z]));
    }
  });

  it.each(Object.keys(GOODS) as GoodId[])('takes as many as there is room for of %s, and gives them all back', (what) => {
    const plant = of({ load: 'none' }), goods = fill(plant, ID, what);
    expect([goods.length, meet(plant, ID), Math.max(...goods.map((g) => g.at.z + g.size[2])) <= 1.651]).toEqual([{ carton: 20, tote: 24, box: 160, blank: 35, bar: 70 }[what], [], true]);
    expect(down(plant, ID)).toHaveLength(goods.length);
  });

  it('is stacked no higher than it is set to', () => {
    const plant = of({ load: 'none', high: 1.05 });
    expect(fill(plant, ID, 'carton')).toHaveLength(12);
    expect(plant.says(ID)!.text).toBe('12 cartons, full');
  });

  it('has a layer filled by people before the next is begun, while a robot stacks as it is told', () => {
    for (const robot of [null, 'main']) {
      const plant = of({ cartons: 2 }), [one, two, three, last] = offered(plant, ID);
      for (const good of [one, two, three]) plant.take(good, null, robot);
      const at = plant.poseOf(last), over = { ...at, z: at.z + last.size[2] };
      expect([robot, plant.put(one, ID, over), plant.free(last)]).toEqual([robot, robot !== null, robot === null]);
    }
  });
});

describe('one that is swapped when it is done with', () => {
  const swapped = (set: Settings) => { const plant = of({ swap: true, ...set }); return { plant, lies: () => plant.on(ID).length, first: () => plant.on(ID)[0] }; };

  it('goes once it is full, after a moment, and leaves room for as much again', () => {
    const { plant, lies, first } = swapped({ load: 'none', high: 0.5 }), goods = fill(plant, ID, 'carton');
    plant.advance(3.9);
    expect([lies(), first().fade, plant.free(goods[3])]).toEqual([4, undefined, true]);
    plant.advance(0.5);
    expect([lies(), offered(plant, ID).length]).toEqual([4, 0]);
    expect(first().fade).toBeGreaterThan(0);
    expect(first().fade).toBeLessThan(1);
    plant.advance(0.6);
    expect([lies(), plant.goods.size]).toEqual([0, 0]);
    expect(fill(plant, ID, 'carton')).toHaveLength(4);
  });

  it('comes again as it was once it is empty', () => {
    const { plant, lies, first } = swapped({ cartons: 1 });
    for (const good of down(plant, ID)) plant.drop(good);
    plant.advance(3.9);
    expect(lies()).toBe(0);
    plant.advance(0.5);
    expect([lies(), offered(plant, ID).length, first().fade! < 1]).toEqual([4, 0, true]);
    plant.advance(1);
    expect([offered(plant, ID).length, first().fade, first().done]).toEqual([4, undefined, ['sealed']]);
  });

  it('stays while it is neither full nor empty, and always where it isn’t set to be swapped', () => {
    const half = swapped({ cartons: 1 }), kept = swapped({ load: 'none', high: 0.5, swap: false });
    for (const good of offered(half.plant, ID).slice(1)) half.plant.drop(good);
    fill(kept.plant, ID, 'carton');
    for (const { plant } of [half, kept]) plant.advance(20);
    expect([half.lies(), kept.lies()]).toEqual([1, 4]);
  });
});
