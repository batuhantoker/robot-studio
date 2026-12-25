import { describe, expect, it } from 'vitest';
import { lengthAlong } from '@/core/site/goods';
import { take } from '@/core/site/run/hands';
import { Things } from '@/core/site/run/things';
import { Plant } from '@/core/site/run/plant';
import { item, site } from '../../../support/site/made';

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
    // One every 3 s, and 5.3 m to go at 0.3 m/s: 17.7 s.
    const count = (id: string) => (plant.memory(id) as { count: number }).count;
    expect([count('infeed-1'), count('outfeed-1'), plant.goods.size]).toEqual([20, 14, 6]);
    expect(plant.says('infeed-1')?.text).toBe('Next one in 1 s');
  });

  it('moves every good smoothly past the joints, whichever way the line lies', () => {
    for (const yaw of [0, 2.3]) {
      const plant = new Plant(line(yaw));
      let last = new Map<string, number>();
      for (let i = 0; i < 1500; i++) {
        plant.advance(1 / 60);
        const now = new Map([...plant.goods.keys()].map((id, k) => [id, along(plant, yaw)[k]]));
        for (const [id, x] of now) if (last.has(id)) expect(Math.abs(x - last.get(id)! - 0.3 / 60)).toBeLessThan(1e-9);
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
    expect(plant.says('belt-1')).toEqual({ state: 'blocked', text: 'Parts wait at the end' });
    const goods = [...plant.goods.values()], xs = along(plant);
    expect(Math.max(...xs)).toBeCloseTo(1 - 0.25, 6);
    const sorted = [...xs].sort((a, b) => a - b);
    sorted.slice(1).forEach((x, i) => expect(x - sorted[i]).toBeGreaterThan(lengthAlong(goods[0], 0)));
    const first = new Things(plant).near([0.75, 0, 1], 0.05)!;
    expect(take(plant, first, 'robot')).toBe(true);
    expect(first).toMatchObject({ on: null, by: 'robot' });
    run(plant, 1);
    expect(plant.says('belt-1')?.state).toBe('works');
  });

  it('runs again the same way after a new start, down to the names of its goods', () => {
    const plant = new Plant(line());
    run(plant, 25);
    const was = JSON.stringify([...plant.goods.values()]);
    plant.restart();
    expect([plant.time, plant.goods.size]).toEqual([0, 0]);
    run(plant, 25);
    expect(JSON.stringify([...plant.goods.values()])).toBe(was);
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

  it('drops the goods past the end of a belt that is made shorter, and its place is free again', () => {
    const plant = new Plant(line(0, { hold: true }));
    run(plant, 40);
    const was = plant.on('belt-1').length;
    plant.refit(line(0, { hold: true, length: 1 }));
    const { rides } = plant.memory('belt-1') as { rides: { good: string }[] }, left = plant.on('belt-1').map((g) => g.id);
    expect(left.length).toBeLessThan(was);
    expect(rides.map((r) => r.good).sort()).toEqual([...left].sort());
    expect(left.every((id) => plant.goods.has(id))).toBe(true);
  });

  it('leaves goods lying on a bench that is made higher, and drops those it no longer reaches under', () => {
    const plant = new Plant(site(item('bench-1')));
    const [near, far] = [0, 0.6].map((y) => plant.make('blank', 'bench-1', { x: 0, y, z: 0.85, yaw: 0.2 }));
    plant.refit(site(item('bench-1', 1, 0, 0, { height: 1, length: 1 })));
    expect(plant.on('bench-1')).toEqual([near]);
    expect(near.at).toEqual({ x: 0, y: 0, z: 1, yaw: 0.2 });
    expect(plant.goods.has(far.id)).toBe(false);
  });

  it('starts from nothing when it is another site, even one with the same items', () => {
    const plant = new Plant(line());
    run(plant, 20);
    plant.refit({ ...line(), id: 'other' });
    expect([plant.time, plant.goods.size]).toEqual([0, 0]);
    expect(plant.make('blank', 'belt-1', { x: 0, y: 0, z: 1, yaw: 0 }).id).toBe('blank-1');
  });
});
