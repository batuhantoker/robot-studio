import { describe, expect, it } from 'vitest';
import type { GoodId } from '@/core/site/goods';
import type { SealerMemory } from '@/core/site/machines/sealer';
import { BELTS, CUT, GATE, RAISED } from '@/core/site/machines/sealer/size';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { type InLine, count, lineOf, moment, until } from '../../../support/site/stages/in-line';
import { Watch } from '../../../support/site/watch';

const ID = 'sealer-1', MINUTES = 60;
const start = (more?: InLine) => new Plant(lineOf(ID, more));
const memory = (plant: Plant) => plant.memory(ID) as SealerMemory;
const says = (plant: Plant) => plant.says(ID)!.text;
/** The goods that have left it. */
const behind = (plant: Plant) => [...plant.on('belt-2'), ...plant.on('outfeed-2')];

describe('a carton sealer', () => {
  it.each(['carton', 'box'] as const)('tapes every %s for 20 minutes, about as many a minute as a real one', (what) => {
    const plant = start({ what }), watch = new Watch(plant);
    for (let k = 0; k < 20; k++) {
      watch.run(MINUTES);
      for (const g of behind(plant)) expect(g.done).toEqual(['sealed']);
      for (const g of plant.on('belt-1')) expect(g.done).toEqual([]);
      expect(plant.on(ID).filter((g) => g.done.includes('begun')).length).toBeLessThan(2);
    }
    expect([...watch.wrong]).toEqual([]);
    const perMinute = count(plant, 'outfeed-2') / 20;
    expect(perMinute).toBeGreaterThan(12);
    expect(perMinute).toBeLessThan(what === 'carton' ? 16 : 20);
  });

  it('lets a tote through under its raised head as it is', () => {
    const plant = start({ what: 'tote' }), watch = new Watch(plant).run(20 * MINUTES);
    expect([...watch.wrong]).toEqual([]);
    expect(count(plant, 'outfeed-2')).toBeGreaterThan(200);
    for (const g of behind(plant)) expect(g.done).toEqual([]);
    expect(memory(plant)).toMatchObject({ head: RAISED, used: 0 });
  });

  it.each([['blank', 'Metal blocks are too small for rollers'], ['bar', 'Round bars are too small for rollers']] as const)('does not take a %s, and says why', (what, why) => {
    const plant = start({ what }), watch = new Watch(plant).run(20 * MINUTES);
    expect([...watch.wrong, says(plant), count(plant, 'outfeed-2'), plant.on(ID)]).toEqual([why, 0, []]);
  });

  it('sets itself to what comes next, and only once the one before is out of its belts', () => {
    const plant = start(), watch = new Watch(plant).run(40), heads = new Set<number>();
    for (const what of ['box', 'tote', 'carton', 'box'] as GoodId[]) {
      plant.refit(lineOf(ID, { what }));
      for (let i = 0; i < 40 * 30; i++) {
        const was = memory(plant).head;
        watch.run(1 / 30);
        const { head, apart, under, load } = memory(plant), good = plant.goods.get(under);
        if (head !== was && load) expect(load.back).toBeGreaterThan(BELTS.to);
        // Whatever is under the head has the room that it needs.
        if (good && load && load.front > GATE && load.back < CUT) expect([head >= good.size[2], apart >= good.size[1] - 1e-9]).toEqual([true, true]);
        if (good?.done.includes('begun')) expect([head, +apart.toFixed(6)]).toEqual([good.size[2], good.size[1]]);
        if (says(plant).startsWith('Sets')) heads.add(good?.size[2] ?? 0);
      }
    }
    expect([...watch.wrong]).toEqual([]);
    expect(heads.size).toBeGreaterThan(1);
  });

  it('waits when the way out is blocked, and goes on where it was', () => {
    const plant = start({ hold: true }), watch = new Watch(plant).run(3 * MINUTES);
    expect(plant.says(ID)).toEqual({ state: 'blocked', text: 'Parts wait at the end' });
    const stood = JSON.stringify(memory(plant).rides), all = plant.goods.size;
    watch.run(MINUTES);
    expect([JSON.stringify(memory(plant).rides), plant.goods.size, ...watch.wrong]).toEqual([stood, all]);
    plant.refit(lineOf(ID));
    watch.changed().run(2 * MINUTES);
    expect([...watch.wrong]).toEqual([]);
    expect(count(plant, 'outfeed-2')).toBeGreaterThan(15);
    for (const g of behind(plant)) expect(g.done).toEqual(['sealed']);
  });

  it('keeps the carton it has begun when its settings change in the middle', () => {
    const plant = start();
    until(plant, () => plant.on(ID).some((g) => g.done.includes('begun')));
    const [begun] = plant.on(ID).filter((g) => g.done.includes('begun')), watch = new Watch(plant);
    for (const set of [{ speed: 0.1 }, { speed: 0.6, height: 1.1 }, { width: 0.4, height: 0.5 }, { width: 1 }] as Settings[]) {
      plant.refit(lineOf(ID, { set }));
      expect([begun.on, plant.poseOf(begun).z]).toEqual([ID, set.height ?? 0.85]);
      expect([...watch.changed().run(0.4).wrong]).toEqual([]);
    }
    watch.run(20);
    expect([begun.done, ...watch.wrong]).toEqual([['sealed']]);
  });

  it('runs the same way twice, and remembers only what can be saved', () => {
    const [a, b] = [start({ what: 'box' }), start({ what: 'box' })];
    a.advance(20 * MINUTES);
    for (let i = 0; i < 20; i++) b.advance(MINUTES);
    expect(moment(a)).toBe(moment(b));
    expect(JSON.parse(JSON.stringify(memory(a)))).toEqual(memory(a));
    a.restart();
    expect([memory(a), a.goods.size]).toEqual([memory(start({ what: 'box' })), 0]);
  });
});
