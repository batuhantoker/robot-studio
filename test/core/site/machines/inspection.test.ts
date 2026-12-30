import { describe, expect, it } from 'vitest';
import { closed } from '@/core/site/belts/parts/strips';
import type { GoodId } from '@/core/site/goods';
import { GOODS } from '@/core/site/loose/ready';
import type { InspectionMemory } from '@/core/site/machines/inspection';
import { LONG, OUT } from '@/core/site/machines/inspection/size';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { type InLine, count, inHands, lineOf, moment, until } from '../../../support/site/stages/in-line';
import { Watch } from '../../../support/site/watch';

const ID = 'inspection-1', MINUTES = 60, WHAT = Object.keys(GOODS) as GoodId[];
const start = (more?: InLine) => new Plant(lineOf(ID, more));
const memory = (plant: Plant) => plant.memory(ID) as InspectionMemory;
/** What it turns down may leave the stage in its box. */
const watched = (plant: Plant) => new Watch(plant, ['outfeed', 'inspection']);
const with_ = (plant: Plant, id: string, mark: string) => plant.on(id).filter((g) => g.done.includes(mark)).length;

describe('an inspection station', () => {
  it.each(WHAT.flatMap((what) => [[what, true], [what, false]] as const))('looks at every %s for 20 minutes, with a line at its side: %s', (what, side) => {
    const plant = start({ what, side, set: { bad: 20 } }), watch = watched(plant);
    for (let k = 0; k < 20; k++) {
      watch.run(MINUTES);
      for (const id of ['belt-2', 'outfeed-2']) expect([id, with_(plant, id, 'checked'), with_(plant, id, 'rejected')]).toEqual([id, plant.on(id).length, 0]);
      for (const id of ['belt-3', 'outfeed-3']) expect([id, with_(plant, id, 'rejected')]).toEqual([id, plant.on(id).length]);
    }
    expect([...watch.wrong]).toEqual([]);
    // Every one that came in is counted once: those that are still under way too.
    const { passed, turned } = memory(plant), here = plant.on(ID), beyond = (n: number) => count(plant, `outfeed-${n}`) + plant.on(`belt-${n}`).length + plant.on(`outfeed-${n}`).length;
    expect(passed).toBe(beyond(2) + with_(plant, ID, 'checked'));
    if (side) expect(turned).toBe(beyond(3) + with_(plant, ID, 'rejected'));
    expect(passed + turned).toBe(count(plant, 'infeed-1') - plant.on('belt-1').length - plant.on('infeed-1').length - here.filter((g) => !g.done.length).length);
    expect(passed + turned).toBeGreaterThan(300);
    expect(turned / (passed + turned)).toBeGreaterThan(0.14);
    expect(turned / (passed + turned)).toBeLessThan(0.27);
  });

  it('turns down as many as it is set to', () => {
    for (const [bad, from, to] of [[0, 0, 0], [5, 0.02, 0.09], [50, 0.42, 0.58]]) {
      const plant = start({ what: 'box', set: { bad } });
      plant.advance(20 * MINUTES);
      const { passed, turned } = memory(plant), share = turned / (passed + turned);
      expect([bad, share >= from, share <= to]).toEqual([bad, true, true]);
    }
  });

  it('turns down again what was turned down before', () => {
    const plant = start({ set: { bad: 0 }, every: 60 }), good = inHands(plant, 'box', { x: 0, y: 0, z: 0, yaw: 0 }, ['rejected']);
    expect(plant.put(good, 'belt-1', plant.places(good, 'belt-1')[0])).toBe(true);
    until(plant, () => !plant.goods.has(good.id));
    expect(memory(plant).turned).toBe(1);
  });

  it('lets a bad one fall into its box, where it is gone only once the strips hang before it', () => {
    const plant = start({ what: 'carton', set: { bad: 50 } });
    let last: string[] = [], fell = 0, deepest = 1;
    for (let i = 0; i < 240 * 30; i++) {
      const there = plant.on(ID), low = Math.min(...there.map((g) => g.at.z), 1);
      deepest = Math.min(deepest, low);
      for (const g of there) if (g.at.z < 0.85) expect([g.done.includes('rejected'), Math.abs(g.at.x - (OUT - LONG / 2)) < 0.01]).toEqual([true, true]);
      last = there.map((g) => g.id);
      plant.advance(1 / 30);
      for (const id of last) if (!plant.goods.has(id)) {
        fell++;
        expect(closed(memory(plant).strips, plant.time)).toBe(true);
      }
    }
    expect(fell).toBeGreaterThan(20);
    expect(deepest).toBeLessThan(0.6);
  });

  it('waits while the line at its side is full, and goes on when there is room', () => {
    const plant = start({ what: 'box', side: true, hold: true, set: { bad: 50 } }), watch = watched(plant).run(4 * MINUTES);
    expect(plant.says(ID)!.state).toBe('blocked');
    const { passed, turned } = memory(plant);
    watch.run(MINUTES);
    expect([memory(plant).passed, memory(plant).turned, ...watch.wrong]).toEqual([passed, turned]);
    plant.refit(lineOf(ID, { what: 'box', side: true, set: { bad: 50 } }));
    expect([...watch.changed().run(3 * MINUTES).wrong]).toEqual([]);
    expect(memory(plant).turned).toBeGreaterThan(turned + 15);
  });

  it('says that the side is full', () => {
    const plant = start({ what: 'box', side: true, set: { bad: 50 } }), site = lineOf(ID, { what: 'box', side: true, set: { bad: 50 } });
    plant.refit({ ...site, items: site.items.map((i) => (i.id === 'belt-3' ? { ...i, set: { ...i.set, hold: true } } : i)) });
    until(plant, () => plant.says(ID)!.text === 'The side is full', 300);
    expect(memory(plant).full).toBe(true);
  });

  it('bears any change of its settings in the middle', () => {
    const plant = start({ what: 'box', side: true, set: { bad: 30 } }), watch = watched(plant).run(20);
    const changes: [Settings, boolean][] = [[{ bad: 50, speed: 0.8 }, true], [{ side: 'right', bad: 50 }, true], [{ width: 0.3, bad: 50 }, false], [{ height: 0.4, side: 'right' }, false], [{ width: 1, height: 1.2 }, true]];
    for (let k = 0; k < 40; k++) {
      const [set, side] = changes[k % changes.length];
      plant.refit(lineOf(ID, { what: 'box', side, set }));
      expect([k, ...watch.changed().run(1.7 + 0.37 * (k % 7)).wrong]).toEqual([k]);
    }
    expect(memory(plant).passed + memory(plant).turned).toBeGreaterThan(30);
  });

  it('runs the same way twice, and remembers only what can be saved', () => {
    const more = { what: 'box', set: { bad: 25 } } as const, [a, b] = [start(more), start(more)];
    a.advance(20 * MINUTES);
    for (let i = 0; i < 20; i++) b.advance(MINUTES);
    expect(moment(a)).toBe(moment(b));
    expect(JSON.parse(JSON.stringify(memory(a)))).toEqual(memory(a));
  });
});
