import { describe, expect, it } from 'vitest';
import type { GoodId } from '@/core/site/goods';
import { layout } from '@/core/site/layout';
import { GOODS } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import { PALLET } from '@/core/site/storage/parts/deck';
import { RACK, type RackSet, heightOf, highOf, slotsOf } from '@/core/site/storage/parts/loads';
import type { Settings } from '@/core/site/types';
import { clashes } from '../../../support/site/joints';
import { item, site } from '../../../support/site/made';
import { down, fill, layerOf, meet, up } from './handling';

const ID = 'rack-1';
const of = (set: Settings = {}) => new Plant(site(item(ID, 1, 2, 0.7, set)));
const settings = (set: Settings = {}): RackSet => layout(site(item(ID, 0, 0, 0, set))).items.get(ID)!.it.set as RackSet;

describe('a pallet rack', () => {
  it('says how many bays it has and what there is to take', () => {
    const says = (set: Settings) => of(set).says(ID);
    expect([says({}), says({ bays: 1, gap: 0.9 }), says({ filled: 0 })]).toEqual(['2 bays, 12 cartons to take', '1 bay, 4 cartons to take', '2 bays, nothing to take'].map((text) => ({ state: 'waits', text })));
  });

  it('has one pallet on the floor that is taken down and built up again twice, layer by layer', () => {
    const plant = of();
    for (let round = 0; round < 2; round++) {
      const gone = down(plant, ID);
      expect(gone.map(layerOf)).toEqual([2, 2, 2, 2, 1, 1, 1, 1, 0, 0, 0, 0]);
      up(plant, ID, gone);
      expect(plant.on(ID).map(layerOf)).toEqual([0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2]);
    }
  });

  it.each((Object.keys(GOODS) as GoodId[]).filter((what) => what !== 'parcel'))('has room under the beam for goods of kind %s, in full layers', (what) => {
    const plant = of();
    down(plant, ID).forEach((g) => plant.drop(g));
    const goods = fill(plant, ID, what), layers = goods.map(layerOf), one = layers.filter((n) => !n).length;
    expect([meet(plant, ID), layers, Math.max(...goods.map((g) => g.at.z + g.size[2])) < 1.5 - RACK.beam]).toEqual([[], layers.map((_, i) => Math.floor(i / one)), true]);
    expect(down(plant, ID)).toHaveLength(goods.length);
  });

  it('has room for parcels too, that stand in columns', () => {
    const plant = of();
    down(plant, ID).forEach((g) => plant.drop(g));
    const goods = fill(plant, ID, 'parcel');
    expect([goods.length > 24, meet(plant, ID), Math.max(...goods.map((g) => g.at.z + g.size[2])) < 1.5 - RACK.beam]).toEqual([true, [], true]);
    expect(down(plant, ID)).toHaveLength(goods.length);
  });

  it('is filled as far as it is set to, the same way every time', () => {
    for (const look of [1, 2, 8]) for (const filled of [0, 35, 80, 100]) {
      const set = settings({ filled, look, bays: 3, levels: 4 }), slots = slotsOf(set), full = slots.filter((s) => s.load);
      expect([full.length, full.some((s) => s.open), slotsOf(set)]).toEqual([Math.ceil((filled / 100) * 36), filled > 0, slots]);
    }
  });

  it('has loads that go in under the beams at every height, and none beside its uprights', () => {
    for (const gap of [0.9, 1.2, 1.5, 2.5]) for (const wide of [2, 3, 4]) for (const look of [1, 5]) {
      const set = settings({ gap, wide, look, filled: 100 }), slots = slotsOf(set);
      expect(slots.filter((s) => heightOf(s.load!) > gap - RACK.beam - 0.05)).toEqual([]);
      for (const a of slots) for (const b of slots) if (a !== b && a.level === b.level) expect(Math.abs(a.y - b.y)).toBeGreaterThan(PALLET.wide);
      expect(highOf(set)).toBe((set.levels - 1) * gap + 0.6);
    }
  });

  it('goes on in the next one that stands beside it: they share an upright', () => {
    const both = site(item('rack-1', 0, 0, 0), item('rack-2', 0, 5.6, 0)), { items } = layout(both);
    const posts = ['rack-1', 'rack-2'].map((id) => items.get(id)!.solids.filter((s) => s.part === 'upright').map((s) => [s.at.y - s.size[1] / 2, s.at.y + s.size[1] / 2]));
    expect([clashes(both), posts[0].at(-1)![1], posts[0].at(-1)![1] - posts[0].at(-1)![0]]).toEqual([[], expect.closeTo(posts[1][0][0], 9), expect.closeTo(RACK.post / 2, 9)]);
  });
});
