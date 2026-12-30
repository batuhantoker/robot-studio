/** Loose goods of a stage's own on conveyors, and through what stands in a line. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import type { LooseId } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { chain, ownGood, site } from '../../../support/site/made';
import { Watch } from '../../../support/site/watch';

const own = (like: LooseId, size: Vec3): string => ownGood({ like, name: 'Thing', size });
type Link = readonly [id: string, set?: Settings, enter?: string, leave?: string];

/** Brings such goods by a line for some minutes: how many have come and left, and that nothing has met anything on the way. */
function ran(what: string, minutes: number, ...links: Link[]): { plant: Plant; came: number; left: number } {
  const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['infeed-1', { what, every: 5 }], ...links, ['outfeed-1', { height: 1.2 }]))), watch = new Watch(plant, ['outfeed', 'inspection']).run(60 * minutes);
  expect([...watch.wrong]).toEqual([]);
  const [came, left] = ['infeed-1', 'outfeed-1'].map((id) => (plant.memory(id) as { count: number }).count);
  return { plant, came, left };
}

describe('goods of the stage’s own on conveyors', () => {
  it.each<[string, string]>([
    ['the largest', own('carton', [0.6, 0.4, 0.3])], ['the smallest', own('bar', [0.03, 0.03, 0.02])], ['long and narrow ones', own('blank', [0.6, 0.05, 0.05])],
    ['high and narrow ones', own('bar', [0.05, 0.05, 0.3])], ['ones wider than long', own('tote', [0.2, 0.4, 0.2])],
  ])('go all the way: %s', (_, what) => {
    const { plant, came, left } = ran(what, 3, ['belt-1', { length: 2 }], ['curve-1', { angle: '90' }], ['slope-1', { rise: 0.35, length: 2.5 }], ['belt-2', { length: 1, height: 1.2 }], ['merge-1', { height: 1.2 }], ['split-1', { sends: 'rejected', height: 1.2 }], ['belt-3', { length: 1, height: 1.2 }], ['inspection-1', { height: 1.2 }]);
    expect(came).toBe(37);
    expect(came - left - (plant.memory('inspection-1') as { turned: number }).turned).toBe(plant.goods.size);
    expect(plant.goods.size).toBeLessThan(12);
  });
});

/** What each of these things says after a while with such goods from the start of the line. */
const said = (what: string, id: string, set: Settings = {}) => {
  const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['infeed-1', { what, every: 5 }], ['belt-1', { length: 1 }], [id, set], ['outfeed-1'])));
  plant.advance(40);
  return plant.says(id)!.text;
};

describe('what stands in a line', () => {
  const [bin, bolt, case_] = [own('tote', [0.3, 0.2, 0.15]), ownGood({ like: 'blank', name: 'Bolt', size: [0.05, 0.05, 0.05] }), ownGood({ like: 'carton', name: 'Egg case', size: [0.4, 0.3, 0.2] })];

  it('says of the stage’s own goods by their name that they are too small, or too wide', () => {
    expect([said(bolt, 'rollers-1'), said(bolt, 'sealer-1'), said(bin, 'rollers-1')]).toEqual(['Bolts are too small for rollers', 'Bolts are too small for rollers', 'Runs']);
    const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['infeed-1', { what: case_, every: 5 }], ['belt-1', { length: 1 }], ['curve-1', { width: 0.2 }])));
    plant.advance(20);
    expect(plant.says('curve-1')!.text).toBe('Too narrow for an egg case');
  });

  it('tapes those shut that have flaps, and lets others through', () => {
    const shut = (what: string) => { const { plant } = ran(what, 1, ['belt-1', { length: 1 }], ['sealer-1'], ['belt-2', { length: 4, speed: 0.1 }]); return plant.on('belt-2').map((g) => g.done.join()); };
    expect([new Set(shut(case_)), new Set(shut(bin))]).toEqual([new Set(['sealed']), new Set([''])]);
  });

  it('goes aside at a split by its own name, or by that of what it is like', () => {
    const aside = (what: string, sends: string) => {
      const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['infeed-1', { what, every: 4 }], ['split-1', { sends }], ['belt-1', { length: 3, speed: 0.1 }])));
      plant.advance(25);
      // Nothing leads on at the side, so what is sent there waits.
      return !plant.on('belt-1').length;
    };
    expect([aside(bin, bin), aside(bin, 'tote'), aside('tote', bin), aside(bin, 'carton'), aside(case_, 'carton')]).toEqual([true, true, false, false, true]);
  });

  it('has a letter on its label where it is like a parcel, and always the size that it is given', () => {
    const sizes = (data: Parameters<typeof ownGood>[0]) => { const { plant } = ran(ownGood(data), 1, ['belt-1', { length: 6, speed: 0.1 }]), on = plant.on('belt-1'); return { letters: on.every((g) => /^[A-L]$/.test(g.to ?? '')), many: new Set(on.map((g) => `${g.size[2]} ${g.mass}`)).size > 1 }; };
    expect([sizes({ like: 'parcel', name: 'Bag' }), sizes({ like: 'parcel', size: [0.3, 0.2, 0.1] })]).toEqual([{ letters: true, many: true }, { letters: true, many: false }]);
  });
});
