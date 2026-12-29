import { describe, expect, it } from 'vitest';
import type { SorterMemory } from '@/core/site/belts/sorter/round';
import { adjusted } from '@/core/site/edit/lines/adjust';
import { layout } from '@/core/site/layout';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { SORTER, type Sorted, sorted } from '../../../../support/site/stages/sorted';
import { Watch } from '../../../../support/site/watch';

const LETTERS = 'ABCDEFGHIJKL';
const running = (set: Settings = {}, how: Sorted = {}) => { const plant = new Plant(sorted(set, how)); return { plant, watch: new Watch(plant), says: () => plant.says(SORTER)!, m: () => plant.memory(SORTER) as SorterMemory }; };
/** What went out, by the exit. */
const outs = (plant: Plant, n: number) => Array.from({ length: n }, (_, i) => (plant.memory(`outfeed-${i + 1}`) as { count: number } | undefined)?.count ?? 0);
/** The goods in lanes that are for another letter. */
const astray = (plant: Plant) => [...plant.goods.values()].filter((g) => g.on?.startsWith('rollers') && g.to !== LETTERS[+g.on.slice(8) - 1]).map((g) => `${g.to} on ${g.on}`);

describe('a loop sorter', () => {
  it.each([
    ['as it comes', {}, {}],
    ['with two ways in and long ways between exits', { ways: 'two', exits: 4, apart: 3 }, { every: 1 }],
    ['as fast and as short as it can be', { ways: 'two', exits: 1, apart: 1.8, pace: 2 }, { every: 1 }],
    ['slow', { pace: 0.5, exits: 2 }, { every: 3 }],
  ] as const)('%s drops every parcel at the exit with its letter, and none ever jumps or gets into another', (_, set, how) => {
    const { plant, watch } = running(set, how), wrong: string[] = [];
    for (let i = 0; i < 18; i++) {
      watch.run(10, 1 / 60);
      wrong.push(...astray(plant));
    }
    const all = outs(plant, 2 * (('exits' in set ? set.exits : undefined) ?? 3));
    expect([[...watch.wrong], wrong, all.every((n) => n > 0)]).toEqual([[], [], true]);
  });

  it('takes the parcels of an exit that is full round again, and drops them once there is room', () => {
    const { plant, watch, says, m } = running({ exits: 1 }, { shut: ['a1'], every: 3 });
    watch.run(150, 1 / 30);
    expect([[...watch.wrong], says(), m().exits.a1.full, m().exits.b1.full]).toEqual([[], { state: 'works', text: expect.stringMatching(/^\d+ on the loop, \d+ go round again$/) }, true, false]);
    const waiting = [...plant.goods.values()].filter((g) => g.on === SORTER && g.to === 'A').length;
    const lane = plant.on('rollers-1').sort((a, b) => b.at.x - a.at.x);
    expect(plant.take(lane[0], null)).toBe(true);
    plant.drop(lane[0]);
    watch.changed().run(60, 1 / 30);
    expect([[...watch.wrong], plant.on('rollers-1').length, [...plant.goods.values()].filter((g) => g.on === SORTER && g.to === 'A').length > waiting]).toEqual([[], lane.length, true]);
  });

  it('is full when nothing gets off any more, and then takes no more in', () => {
    const { plant, watch, says } = running({ exits: 1, apart: 1.8 }, { shut: ['a1', 'b1'], every: 1 });
    watch.run(120, 1 / 30);
    const on = plant.on(SORTER).length;
    watch.run(20, 1 / 30);
    expect([[...watch.wrong], says(), plant.on(SORTER).length, plant.says('infeed-1')!.state]).toEqual([[], { state: 'blocked', text: 'Full, the exits don’t keep up' }, on, 'blocked']);
  });

  it('deals out what has no letter to the exits that lead on, in turn', () => {
    const { plant, watch } = running({}, { what: 'carton', every: 2, open: ['a2'] });
    watch.run(180, 1 / 30);
    const all = outs(plant, 6), dealt = all.filter((_, i) => i !== 1);
    expect([[...watch.wrong], all[1], Math.max(...dealt) - Math.min(...dealt) <= 2, Math.min(...dealt) > 5]).toEqual([[], 0, true, true]);
  });

  it('says which exit is missing: parcels for it go round for ever', () => {
    const { plant, watch, says } = running({}, {});
    watch.run(40, 1 / 30);
    const [good] = plant.on(SORTER).filter((g) => (plant.memory(SORTER) as SorterMemory).loads.some((l) => l?.good === g.id));
    good.to = 'K';
    watch.run(1);
    expect(says()).toEqual({ state: 'blocked', text: 'No exit for K', wrong: true });
    const less = running({}, { open: ['b3'] });
    less.watch.run(40, 1 / 30);
    less.plant.on(SORTER)[0].to = 'F';
    const [load] = less.m().loads.filter((l) => l !== null);
    less.plant.goods.get(load.good)!.to = 'F';
    less.watch.run(1);
    expect(less.says().text).toBe('Exit F leads nowhere');
  });

  it('lets nobody take from it or lay onto it, and tells what is too small', () => {
    const { plant, watch, says } = running({}, { what: 'blank', every: 5 });
    watch.run(20, 1 / 30);
    expect([says(), plant.on(SORTER)]).toEqual([{ state: 'blocked', text: 'Metal blocks are too small for the loop', wrong: true }, []]);
    const other = running();
    other.watch.run(30, 1 / 30);
    const [good] = other.plant.on(SORTER);
    expect([other.plant.free(good), other.plant.places(good, SORTER)]).toEqual([false, []]);
  });

  it('goes on when it is changed while it runs: what has its place stays, and nothing is left in the air', () => {
    for (const set of [{ pace: 2 }, { height: 1 }, { apart: 3 }, { exits: 2 }, { exits: 5 }, { ways: 'one' }] as Settings[]) {
      const { plant, watch, m } = running({ ways: 'two' }, { every: 1 });
      watch.run(50, 1 / 30);
      const was = plant.on(SORTER).length;
      plant.refit(adjusted(layout(plant.layout.site), SORTER, set));
      const height = set.height ?? 0.85, held = new Set([...m().loads.flatMap((l) => l?.good ?? []), ...[...Object.values(m().exits), ...Object.values(m().ways)].flatMap((e) => [...e.rides, ...('thrown' in e ? e.thrown : [])].map((r) => r.good))]);
      expect([set, plant.on(SORTER).every((g) => g.at.z === height && held.has(g.id)), plant.on(SORTER).length > was / 3]).toEqual([set, true, true]);
      watch.changed().run(40, 1 / 30);
      // Lanes stay where they are when there are fewer exits, so that some stand in others then.
      const own = [...watch.wrong].filter(([what]) => !set.exits || /sorter( and sorter)?$/.test(what));
      expect([set, own, set.exits ? [] : astray(plant)]).toEqual([set, [], []]);
    }
  });

  it('only labels parcels for exits that lead on', () => {
    const { plant, watch } = running({}, { open: ['a1', 'b2'] });
    watch.run(60, 1 / 30);
    expect([...new Set([...plant.goods.values()].map((g) => g.to))].sort()).toEqual(['B', 'C', 'D', 'F']);
  });
});
