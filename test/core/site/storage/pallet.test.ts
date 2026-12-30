import { describe, expect, it } from 'vitest';
import { GOODS, type LooseId } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import type { PalletMemory } from '@/core/site/storage/pallet';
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
      expect(plant.says(ID)).toEqual({ state: 'blocked', text: 'Empty, and nobody brings the next one', wrong: true });
      up(plant, ID, gone);
      expect(plant.on(ID).map(layerOf)).toEqual(Array.from({ length: n * 4 }, (_, i) => Math.floor(i / 4)));
      expect(plant.on(ID).map((g) => [g.at.x, g.at.y, g.at.z].map((v) => expect.closeTo(v, 9)))).toEqual(was.map(({ x, y, z }) => [x, y, z]));
    }
  });

  it.each(Object.keys(GOODS) as LooseId[])('takes as many as there is room for of %s, and gives them all back', (what) => {
    const plant = of({ load: 'none' }), goods = fill(plant, ID, what);
    expect([goods.length, meet(plant, ID), Math.max(...goods.map((g) => g.at.z + g.size[2])) <= 1.651]).toEqual([{ carton: 20, tote: 24, box: 160, blank: 35, bar: 70, parcel: 65 }[what], [], true]);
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

describe('parcels on a pallet', () => {
  /** Where each column ends. */
  const tops = (plant: Plant) => { const all = new Map<string, number>(); for (const { at, size } of plant.on(ID)) { const k = `${at.x.toFixed(2)} ${at.y.toFixed(2)}`; all.set(k, Math.max(all.get(k) ?? 0, at.z + size[2])); } return [...all.values()]; };

  it('stand in eight columns that stay about as high as each other, each on the one below it', () => {
    for (const plant of [of({ load: 'parcel' }), of({ load: 'none', high: 1.05 })]) {
      if (!plant.on(ID).length) fill(plant, ID, 'parcel');
      const all = tops(plant), goods = plant.on(ID);
      expect([all.length, Math.max(...all) - Math.min(...all) < 0.241, meet(plant, ID)]).toEqual([8, true, []]);
      expect(goods.every((g) => g.at.z < 0.145 || goods.some((o) => Math.hypot(o.at.x - g.at.x, o.at.y - g.at.y) < 1e-6 && Math.abs(o.at.z + o.size[2] - g.at.z) < 1e-6))).toBe(true);
    }
  });

  it('are taken from the highest column first, and a pallet is full once the highest parcel wouldn’t go on it', () => {
    const plant = of({ load: 'parcel', parcels: 2 }), heights = down(plant, ID).map((g) => g.at.z + g.size[2]);
    expect(heights).toHaveLength(16);
    const to = of({ load: 'none', high: 1.05 });
    fill(to, ID, 'parcel');
    expect([to.says(ID)!.text, Math.min(...tops(to)) + 0.24 > 1.05]).toEqual([expect.stringMatching(/^\d+ parcels, full$/), true]);
  });

  it('are the same on every pallet that looks alike, but not where they go', () => {
    const [a, b, c] = [{ look: 1 }, { look: 1 }, { look: 2 }].map((set, i) => { const plant = new Plant(site(item(ID, 0, 0, 0, { load: 'parcel', ...set })), i + 1); return plant.on(ID); });
    const lie = (all: typeof a) => all.map((g) => [g.at.z, ...g.size]), go = (all: typeof a) => all.map((g) => g.to).join('');
    expect([lie(b), lie(c).join() === lie(a).join(), go(a) === go(b)]).toEqual([lie(a), false, false]);
  });
});

describe('one that is changed for another once it is done with', () => {
  const placed = (set: Settings) => { const plant = of(set); return { plant, m: plant.memory(ID) as PalletMemory, lies: () => plant.on(ID).length }; };

  it.each([{ load: 'parcel', parcels: 5 }, { load: 'carton', cartons: 4 }, { load: 'tote', totes: 3 }] as Settings[])('may be part full at the start, with the lowest of what the next one has: %o', (set) => {
    const lie = (more: Settings) => of({ ...set, ...more }).on(ID).map((g) => g.at), all = lie({}), n = all.length;
    expect([100, 50, 20, 5].map((filled) => lie({ filled }).length)).toEqual([n, n / 2, Math.ceil(n / 5), Math.ceil(n / 20)]);
    expect(lie({ filled: 50 })).toEqual(all.slice(0, n / 2));
    const { plant, m, lies } = placed({ ...set, filled: 20 });
    for (const good of plant.on(ID)) plant.drop(good);
    m.there = false;
    plant.advance(1 / 30);
    expect(lies()).toBe(n);
  });

  it('counts for how long it has been full or empty, and begins anew when it isn’t any more', () => {
    const { plant, m } = placed({ load: 'none', high: 0.5 }), goods = fill(plant, ID, 'carton');
    plant.advance(2);
    expect(m.done).toBeCloseTo(2);
    plant.take(goods[3], null);
    plant.advance(0.1);
    expect(m.done).toBe(0);
    const taken = placed({ cartons: 1 });
    for (const good of down(taken.plant, ID)) taken.plant.drop(good);
    taken.plant.advance(1);
    expect(taken.m.done).toBeCloseTo(1);
  });

  it('is never done with while it is as it began, whether that is full or empty', () => {
    for (const set of [{ load: 'none' }, { cartons: 5 }, { load: 'tote', totes: 6 }] as Settings[]) {
      const { plant, m } = placed(set);
      plant.advance(3);
      expect([set, m.done]).toEqual([set, 0]);
    }
  });

  it('offers no place while it is away', () => {
    const { plant, m, lies } = placed({ load: 'none' }), good = plant.make('carton', ID, { x: 9, y: 9, z: 0, yaw: 0 });
    plant.move(good, null);
    expect(plant.places(good, ID).length).toBeGreaterThan(0);
    m.there = false;
    expect([plant.places(good, ID), plant.says(ID), lies()]).toEqual([[], { state: 'waits', text: 'Waits for the next pallet' }, 0]);
  });

  it('is there again as it began when nobody is left who would bring one', () => {
    const { plant, m, lies } = placed({ cartons: 2 }), was = plant.on(ID).map((g) => ({ ...g.at }));
    for (const good of plant.on(ID)) plant.drop(good);
    m.there = false;
    plant.advance(1 / 30);
    expect([m.there, m.done, lies(), plant.on(ID).map((g) => g.at)]).toEqual([true, 0, 8, was]);
  });
});
