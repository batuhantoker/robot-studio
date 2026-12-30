import { describe, expect, it, vi } from 'vitest';
import { into } from '@/core/site/frames';
import type { Good, GoodId } from '@/core/site/goods';
import { GOODS } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import { lanesOf, slide } from '@/core/site/storage/parts/flow';
import type { Settings } from '@/core/site/types';
import { clashes } from '../../../support/site/joints';
import { item, site } from '../../../support/site/made';
import { down, fill, meet, offered, up } from './handling';

const ID = 'shelf-1', AT = { x: 2, y: -1, yaw: 0.9 };
const of = (set: Settings = {}) => new Plant(site(item(ID, AT.x, AT.y, AT.yaw, set)));
const flow = (set: Settings = {}) => of({ type: 'flow', ...set });
const wait = (plant: Plant, seconds: number) => { for (let i = 0; i < seconds * 20; i++) plant.advance(0.05); };
const x = (plant: Plant, good: Good) => into(AT, plant.poseOf(good)).x;

describe('a shelf', () => {
  it('has goods on the boards at hand height, says how many, and gives all of them out and back', () => {
    const plant = of(), n = plant.on(ID).length, was = plant.on(ID).map((g) => g.id).sort();
    expect([plant.says(ID), plant.on(ID).every((g) => g.at.z > 0.7 && g.at.z < 1.45)]).toEqual([{ state: 'waits', text: `${n} small boxes` }, true]);
    const gone = down(plant, ID);
    up(plant, ID, gone);
    expect(plant.on(ID).map((g) => g.id).sort()).toEqual(was);
  });

  it.each(Object.keys(GOODS) as GoodId[])('takes goods of kind %s on its boards, and says when it is full', (what) => {
    const plant = of({ load: 'none' }), goods = fill(plant, ID, what);
    expect([goods.length > 3, meet(plant, ID), plant.says(ID)]).toEqual([true, [], { state: 'waits', text: expect.stringMatching(new RegExp(`^${goods.length} .*, full$`)) }]);
    expect(down(plant, ID)).toHaveLength(goods.length);
  });

  it('goes on in the next one that stands beside it, of either type', () => {
    for (const type of ['boards', 'flow']) expect(clashes(site(item('shelf-1', 0, 0, 0, { type }), item('shelf-2', 0, 2, 0, { type }), item('shelf-3', 0, 3.5, 0, { type, bays: 1 })))).toEqual([]);
  });
});

describe('a flow rack', () => {
  it('gives out what is at the front, and the next one slides up to it', () => {
    const plant = flow({ filled: 100 }), all = plant.on(ID).length;
    expect([all, offered(plant, ID).length]).toEqual([36, 12]);
    const [first] = offered(plant, ID), lane = plant.on(ID).filter((g) => g !== first && Math.abs(into(AT, plant.poseOf(g)).y - into(AT, plant.poseOf(first)).y) < 0.1 && Math.abs(g.at.z - first.at.z) < 0.25).sort((a, b) => x(plant, b) - x(plant, a));
    const front = x(plant, first), [next] = lane;
    expect([plant.free(next), plant.take(first, null), plant.free(next)]).toEqual([false, true, false]);
    let was = x(plant, next);
    for (let i = 0; i < 40; i++) {
      plant.advance(0.05);
      expect(x(plant, next) - was).toBeLessThan(0.0151);
      was = x(plant, next);
    }
    expect([was, plant.free(next)]).toEqual([expect.closeTo(front, 9), true]);
  });

  it('looks round for what people have in their hands only while something slides', () => {
    const plant = flow({ filled: 100 }), held = vi.fn(() => []), step = () => slide(lanesOf(3), plant.on(ID), 0.05, held);
    wait(plant, 1);
    step();
    expect(held).not.toHaveBeenCalled();
    plant.take(offered(plant, ID)[0], null);
    step();
    expect(held).toHaveBeenCalledTimes(1);
  });

  it('takes the next one in at the back once there is room, and gives them out in the order they came', () => {
    const plant = flow({ bays: 1, boxes: 'none' }), came: string[] = [];
    for (let i = 0; i < 3; i++) {
      const good = plant.make('carton', ID, { x: 50, y: 0, z: 0, yaw: 0 });
      plant.move(good, null);
      const [at] = plant.places(good, ID);
      expect([into(AT, at).x < -0.4, plant.put(good, ID, at)]).toEqual([true, true]);
      came.push(good.id);
      const other = plant.make('carton', ID, { x: 50, y: 0, z: 0, yaw: 0 });
      plant.move(other, null);
      expect(plant.put(other, ID, at)).toBe(false);
      plant.drop(other);
      wait(plant, 4);
    }
    const went: string[] = [];
    for (let i = 0; i < 3; i++) { const [one] = offered(plant, ID); went.push(one.id); plant.take(one, null); wait(plant, 4); }
    expect([went, plant.on(ID)]).toEqual([came, []]);
  });

  it('has no place for what does not ride on rollers', () => {
    const plant = flow({ boxes: 'none' });
    expect((Object.keys(GOODS) as GoodId[]).filter((what) => { const n = fill(plant, ID, what).length; plant.on(ID).forEach((g) => plant.drop(g)); return n > 0; }).sort()).toEqual(['box', 'carton', 'tote']);
  });
});
