import { describe, expect, it } from 'vitest';
import { rng } from '@/core/math/random/rng';
import { GAP } from '@/core/site/belts/parts/ride';
import { type RollersMemory, rollersOf } from '@/core/site/belts/rollers';
import { type Good, type GoodId, lengthAlong } from '@/core/site/goods';
import { GOODS } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { chain, item, site } from '../../../support/site/made';

const ID = 'rollers-1';
const memory = (plant: Plant) => plant.memory(ID) as RollersMemory;
/** Where a good begins and ends along the rollers, wherever it is on the stage. */
const span = (plant: Plant, g: Good, length: number) => { const { x } = plant.poseOf(g), half = lengthAlong(g, g.at.yaw) / 2; return { rear: x + length / 2 - half, front: x + length / 2 + half }; };
const lined = (plant: Plant, length: number) => plant.on(ID).map((g) => ({ g, ...span(plant, g, length) })).sort((a, b) => b.front - a.front);
/** A good in someone's hand, and set down on an item at x. */
function lay(plant: Plant, what: GoodId, on: string, x: number, yaw = 0): Good | null {
  const g = plant.make(what, on, { x: 99, y: 0, z: 0, yaw: 0 });
  plant.move(g, null, 'hand');
  if (plant.put(g, on, { x, y: 0, z: 0.85, yaw })) return g;
  plant.drop(g);
  return null;
}
const filled = (length: number, set: Settings = {}, every = 4) => {
  const plant = new Plant(site(item('infeed-1', -length / 2 - 0.45, 0, 0, { every }), item(ID, 0, 0, 0, { length, hold: true, ...set })));
  for (let i = 0; i < 6000; i++) plant.advance(1 / 60);
  return plant;
};

/** Runs on and says where a good went another way than the rollers it lies on, or came closer to the next than it may. */
function slips(plant: Plant, length: number, seconds: number, frame = 1 / 60): string[] {
  const { zones } = rollersOf(length), wrong: string[] = [], at = () => new Map([...plant.goods.values()].map((g) => [g.id, span(plant, g, length)]));
  let was = at(), ran = [...memory(plant).ran];
  for (let t = 0; t < seconds; t += frame) {
    plant.advance(frame);
    const now = at(), turned = memory(plant).ran.map((r, k) => (r - ran[k] + 1000) % 1000), line = lined(plant, length);
    for (const [id, { rear, front }] of now) {
      const before = was.get(id);
      // Goods that come in are one step ahead of the rollers, whose turn is before theirs.
      if (!before || before.rear < 1e-3 || rear > length) continue;
      const from = Math.floor(((rear + 1e-4) / length) * zones), to = Math.min(zones, Math.ceil(((Math.min(front, length) - 1e-4) / length) * zones));
      // One that a faster belt pulls off slides over rollers that another good lies on too.
      const pulled = (k: number) => plant.goods.get(id)!.on !== ID && line.some((l) => l.front > (k * length) / zones + 1e-4);
      for (let k = from; k < to; k++) if (!pulled(k) && Math.abs(turned[k] - (rear - before.rear)) > 1e-6) wrong.push(`${id} went ${rear - before.rear} on zone ${k} that turned ${turned[k]} at ${plant.time}`);
    }
    line.slice(1).forEach(({ g, front }, i) => { if (line[i].rear - front < GAP - 1e-6) wrong.push(`${g.id} is ${line[i].rear - front} behind`); });
    [was, ran] = [now, [...memory(plant).ran]];
  }
  return wrong;
}

describe('rollers', () => {
  it('are divided into zones a small box fits in, with three rollers or more under it', () => {
    for (let length = 0.5; length <= 12.001; length += 0.1) {
      const { zones, each, pitch } = rollersOf(length), box = GOODS.box.size[0];
      expect(zones * each * pitch).toBeCloseTo(length, 9);
      expect(length / zones).toBeGreaterThanOrEqual(Math.min(length, box + GAP) - 1e-9);
      expect(box / pitch).toBeGreaterThan(3);
      expect(pitch).toBeGreaterThan(0.06);
    }
  });

  it('close up what a belt would leave apart, each good at the end of a zone', () => {
    const plant = filled(4), line = lined(plant, 4), zone = 4 / rollersOf(4).zones;
    expect(plant.says(ID)).toEqual({ state: 'blocked', text: 'Parts wait at the end' });
    expect(line.length).toBe(6);
    expect(line[0].front).toBeCloseTo(4, 9);
    line.slice(1).forEach(({ front }, i) => {
      expect(line[i].rear - front).toBeLessThan(zone);
      expect(Math.abs(front / zone - Math.round(front / zone))).toBeLessThan(1e-6);
    });
    const belt = new Plant(site(item('infeed-1', -2.45, 0, 0, { every: 4 }), item('belt-1', 0, 0, 0, { length: 4, hold: true })));
    belt.advance(100);
    expect(belt.on('belt-1').length).toBeLessThan(line.length);
  });

  it('let goods off one by one: each starts once there is a free zone before it', () => {
    const plant = filled(4), line = lined(plant, 4).map((l) => l.g), was = line.map((g) => g.at.x), started = new Map<string, number>();
    plant.drop(line[0]);
    for (let i = 0; i < 600; i++) {
      plant.advance(1 / 60);
      line.slice(1).forEach((g, k) => { if (!started.has(g.id) && g.at.x > was[k + 1] + 1e-6) started.set(g.id, plant.time); });
    }
    const times = line.slice(1).map((g) => started.get(g.id)!);
    times.slice(1).forEach((t, i) => expect(t - times[i]).toBeGreaterThan(0.3));
    expect(lined(plant, 4)[0].front).toBeCloseTo(4, 9);
  });

  it('turn under a good exactly as far as it goes, and stand under one that stands', () => {
    for (const hold of [false, true]) for (const [speed, on] of [[0.3, 0.3], [0.5, 0.2], [0.2, 0.6]]) {
      const plant = new Plant(site(...chain({ x: -2, y: 0, yaw: 0 }, ['infeed-1', { every: 2, speed: on }], [ID, { length: 4, speed, hold }], ['belt-1', { speed: on }], ['outfeed-1', { speed: on }])));
      const chance = rng(5);
      for (let i = 0; i < 40; i++) {
        expect(slips(plant, 4, 3, i % 2 ? 1 / 60 : 1 / 30)).toEqual([]);
        const line = lined(plant, 4), some = line[Math.floor(chance() * line.length)];
        if (some && chance() < 0.4) plant.drop(some.g);
        else lay(plant, (['box', 'carton', 'tote'] as const)[Math.floor(chance() * 3)], ID, chance() * 4 - 2, chance() < 0.3 ? Math.PI / 2 : 0);
      }
    }
  });

  it('stand while nothing lies on them', () => {
    const plant = new Plant(site(item(ID))), was = JSON.stringify(plant.memory(ID));
    plant.advance(5);
    expect(JSON.stringify(plant.memory(ID))).toBe(was);
    expect(plant.says(ID)).toEqual({ state: 'waits', text: 'Empty' });
  });

  it('leave before them what would fall between them, and say so', () => {
    for (const [what, text] of [['blank', 'Metal blocks are too small for rollers'], ['bar', 'Round bars are too small for rollers']] as const) {
      const plant = new Plant(site(...chain({ x: -5, y: 0, yaw: 0 }, ['infeed-1', { every: 2, what }], ['belt-1'], [ID])));
      plant.advance(30);
      expect(plant.on(ID)).toEqual([]);
      expect(plant.says(ID)).toEqual({ state: 'blocked', text, wrong: true });
      expect(lay(plant, what, ID, 0)).toBeNull();
      // Once cartons come, it goes on.
      for (const g of plant.on('belt-1')) plant.drop(g);
      plant.advance(1);
      expect(plant.says(ID)?.text).toBe('Empty');
    }
  });

  it('go on from where they were when they are made longer or shorter', () => {
    const plant = filled(4);
    for (const length of [6, 2.5, 0.5, 4]) {
      plant.refit(site(item('infeed-1', -length / 2 - 0.45, 0, 0, { every: 4 }), item(ID, 0, 0, 0, { length, hold: true })));
      expect(memory(plant).ran.length).toBe(rollersOf(length).zones);
      expect(slips(plant, length, 20)).toEqual([]);
    }
  });
});
