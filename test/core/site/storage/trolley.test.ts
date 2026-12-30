import { describe, expect, it } from 'vitest';
import type { GoodId } from '@/core/site/goods';
import { GOODS } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { item, site } from '../../../support/site/made';
import { down, fill, meet, up } from './handling';

const ID = 'trolley-1';
const of = (set: Settings = {}) => new Plant(site(item(ID, 1, 1, 2, set)));

describe('a trolley', () => {
  it('comes with goods on its top tray only, and gives them out and back', () => {
    for (const load of ['blank', 'bar', 'box']) {
      const plant = of({ load, trays: 3 }), gone = down(plant, ID);
      expect([load, gone.length > 5, gone.every((g) => g.at.z > 0.8)]).toEqual([load, true, true]);
      up(plant, ID, gone);
      expect(plant.on(ID)).toHaveLength(gone.length);
    }
  });

  it.each(Object.keys(GOODS) as GoodId[])('has room for goods of kind %s on every tray that they fit in under the next, the top one first', (what) => {
    for (const trays of [2, 3]) {
      const plant = of({ load: 'none', trays }), goods = fill(plant, ID, what), heights = [...new Set(goods.map((g) => Math.round(g.at.z * 1000)))];
      expect([heights.length, heights[0], meet(plant, ID)]).toEqual([what === 'carton' && trays === 3 ? 1 : trays, 870, []]);
    }
  });
});
