import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { destinations } from '@/core/site/parcels/labels';
import { SIZES } from '@/core/site/parcels/sizes';
import { Plant } from '@/core/site/run/plant';
import { item, site } from '../../../support/site/made';

const line = (what: string) => site(item('infeed-1', 0, 0, 0, { what, every: 1, speed: 1 }), item('belt-1', 6.45, 0, 0, { length: 12, speed: 1 }), item('outfeed-1', 12.9, 0, 0, { speed: 1 }));

describe('parcels', () => {
  it('come in all sizes and for all destinations, by chance but the same way every time', () => {
    const run = () => {
      const plant = new Plant(line('parcel')), seen = new Map<string, string>();
      for (let i = 0; i < 60 * 30; i++) {
        plant.advance(1 / 30);
        for (const g of plant.goods.values()) seen.set(g.id, `${g.to} ${g.size[2]} ${g.mass}`);
      }
      return [...seen.values()];
    };
    const all = run();
    expect([all.length > 50, new Set(all).size, [...new Set(all.map((s) => s[0]))].sort()]).toEqual([true, 4 * SIZES.length, ['A', 'B', 'C', 'D']]);
    expect(run()).toEqual(all);
  });

  it('are the only goods that need chance: nothing else runs another way for them', () => {
    const plant = new Plant(line('carton'));
    let asked = 0;
    const by = plant.chance;
    plant.chance = () => (asked++, by());
    plant.advance(20);
    expect([asked, [...plant.goods.values()].every((g) => g.to === undefined)]).toEqual([0, true]);
  });

  it('are as they are told to be, where that is said', () => {
    const plant = new Plant(site(item('bench-1')));
    expect(plant.make('parcel', 'bench-1', { x: 0, y: 0, z: 0.85, yaw: 0 }, { to: 'K', size: [0.4, 0.3, 0.24], mass: 9 })).toMatchObject({ to: 'K', size: [0.4, 0.3, 0.24], mass: 9 });
  });

  it('go to the first few letters where nothing sorts them', () => {
    expect(destinations(layout(line('parcel')))).toEqual(['A', 'B', 'C', 'D']);
  });
});
