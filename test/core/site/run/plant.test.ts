import { describe, expect, it } from 'vitest';
import { lengthAlong } from '@/core/site/goods';
import { goodNear, letGo, take } from '@/core/site/run/hands';
import { Plant } from '@/core/site/run/plant';
import type { Item, Site } from '@/core/site/types';

const item = (id: string, x = 0, y = 0, yaw = 0, set = {}): Item => ({ id, kind: id.split('-')[0], at: { x, y, yaw }, set });
const site = (...items: Item[]): Site => ({ id: 's', name: 'Test', items });
/** In, two belts round a corner of the stage's frame, and out. */
const line = (yaw = 0, set = {}) => {
  const at = (x: number): [number, number, number] => [x * Math.cos(yaw), x * Math.sin(yaw), yaw];
  return site(item('infeed-1', ...at(-1.45), { every: 3 }), item('belt-1', ...at(0), set), item('belt-2', ...at(2)), item('outfeed-1', ...at(3.45)));
};
const run = (plant: Plant, seconds: number, frame = 1 / 60) => {
  for (let t = 0; t < seconds - 1e-9; t += frame) plant.advance(frame);
};
/** Along the line's own direction, where each good is on the stage. */
const along = (plant: Plant, yaw = 0) => [...plant.goods.values()].map((g) => { const p = plant.poseOf(g); return p.x * Math.cos(yaw) + p.y * Math.sin(yaw); });

describe('a line of conveyors', () => {
  it('brings goods in, on from belt to belt, and out', () => {
    const plant = new Plant(line());
    run(plant, 59);
    // One every 3 s, and 5.4 m to go at a quarter of a metre a second: 21.6 s.
    expect(plant.says('infeed-1')?.text).toMatch(/^20 in/);
    expect(plant.says('outfeed-1')?.text).toBe('13 out');
    expect(plant.goods.size).toBe(7);
  });

  it('moves every good smoothly past the joints, whichever way the line lies', () => {
    for (const yaw of [0, 2.3]) {
      const plant = new Plant(line(yaw));
      let last = new Map<string, number>();
      for (let i = 0; i < 1500; i++) {
        plant.advance(1 / 60);
        const now = new Map([...plant.goods.keys()].map((id, k) => [id, along(plant, yaw)[k]]));
        for (const [id, x] of now) if (last.has(id)) expect(Math.abs(x - last.get(id)! - 0.25 / 60)).toBeLessThan(1e-9);
        last = now;
      }
      expect(last.size).toBeGreaterThan(3);
    }
  });

  it('comes out the same at any frame rate', () => {
    const [fast, slow] = [new Plant(line()), new Plant(line())];
    run(fast, 40, 1 / 120);
    run(slow, 40, 1 / 12);
    const [a, b] = [along(fast), along(slow)];
    expect(a.length).toBe(b.length);
    a.forEach((x, i) => expect(x).toBeCloseTo(b[i], 9));
  });

  it('waits behind a good held at the end, without goods meeting, and goes on once it is taken', () => {
    const plant = new Plant(line(0, { hold: true }));
    run(plant, 40);
    expect(plant.says('belt-1')).toEqual({ state: 'blocked', text: 'Goods wait at the end' });
    const goods = [...plant.goods.values()], xs = along(plant);
    expect(Math.max(...xs)).toBeCloseTo(1 - 0.2, 6);
    const sorted = [...xs].sort((a, b) => a - b);
    sorted.slice(1).forEach((x, i) => expect(x - sorted[i]).toBeGreaterThan(lengthAlong(goods[0], 0)));
    const first = goodNear(plant, [0.8, 0, 0.9], 0.05)!;
    expect(take(plant, first, 'robot')).toBe(true);
    expect(first).toMatchObject({ on: null, by: 'robot' });
    run(plant, 1);
    expect(plant.says('belt-1')?.state).toBe('works');
  });

  it('runs again the same way after a new start', () => {
    const plant = new Plant(line());
    run(plant, 25);
    const was = along(plant);
    plant.restart();
    expect([plant.time, plant.goods.size]).toEqual([0, 0]);
    run(plant, 25);
    expect(along(plant)).toEqual(was);
  });
});

describe('a site changed while it runs', () => {
  it('keeps what an item carries when others are added and it is moved', () => {
    const plant = new Plant(line());
    run(plant, 20);
    const on = plant.on('belt-1').map((g) => ({ ...g.at }));
    expect(on.length).toBeGreaterThan(1);
    const { items } = line();
    plant.refit(site(...items.map((i) => (i.id === 'belt-1' ? { ...i, at: { x: 0, y: 3, yaw: 1 } } : i)), item('bench-1', 5, 5)));
    expect(plant.on('belt-1').map((g) => g.at)).toEqual(on);
    expect(plant.layout.next.has('infeed-1.out')).toBe(false);
  });

  it('drops the goods of what is taken away', () => {
    const plant = new Plant(line());
    run(plant, 20);
    const n = plant.on('belt-1').length, all = plant.goods.size;
    plant.refit(site(...line().items.filter((i) => i.id !== 'belt-1')));
    expect(plant.goods.size).toBe(all - n);
    expect(plant.memory('belt-1')).toBeUndefined();
  });
});

describe('a good let go by a robot', () => {
  const plant = new Plant(site(item('bench-1', 2, 0), item('belt-1', 0, 0, 0, { hold: true })));
  const good = () => {
    const g = plant.make('blank', 'bench-1', { x: 0, y: 0, z: 0.85, yaw: 0 });
    take(plant, g, 'robot');
    return g;
  };
  it('lies on the bench below it, but not in another one', () => {
    const a = good(), b = good();
    letGo(plant, a, { x: 2.1, y: 0.2, z: 0.87, yaw: 0.4 });
    expect([a.on, a.by]).toEqual(['bench-1', null]);
    expect(plant.poseOf(a).z).toBeCloseTo(0.85, 12);
    letGo(plant, b, { x: 2.12, y: 0.2, z: 0.87, yaw: 0 });
    expect(b.on).toBeNull();
    expect(b.at.z).toBe(0);
  });
  it('rides on when it is set down on a belt', () => {
    const c = good();
    letGo(plant, c, { x: -0.5, y: 0.05, z: 0.77, yaw: 0 });
    expect(c.on).toBe('belt-1');
    run(plant, 2);
    const { x, y, z } = plant.poseOf(c);
    [0, 0.05, 0.75].forEach((v, i) => expect([x, y, z][i]).toBeCloseTo(v, 9));
  });
});
