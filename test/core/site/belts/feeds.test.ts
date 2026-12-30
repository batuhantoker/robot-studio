import { describe, expect, it } from 'vitest';
import { type FeedMemory, HOUSING } from '@/core/site/belts/feeds';
import { type StripMemory, reachOf } from '@/core/site/belts/parts/strips';
import { type Good, type GoodId, lengthAlong } from '@/core/site/goods';
import { GOODS } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { chain, site } from '../../../support/site/made';

const WHAT = Object.keys(GOODS) as GoodId[], { mouth: MOUTH, long: LONG } = HOUSING;
/** Parts in with its middle at 0, one belt, and parts out. */
const line = (feed: Settings = {}, belt: Settings = {}, out: Settings = {}) =>
  new Plant(site(...chain({ x: MOUTH, y: 0, yaw: 0 }, ['infeed-1', feed], ['belt-1', belt], ['outfeed-1', out])));
const [IN, OUT] = ['infeed-1', 'outfeed-1'], memory = (plant: Plant, id: string) => plant.memory(id) as FeedMemory;
const half = (g: Good) => g.size[0] / 2;
/** Whether strips hang down again, which takes them a moment after they slid off something. */
const hang = (m: StripMemory, time: number) => !m.under.length && (!m.fell || time - m.fell.time > 0.29);

describe('parts in', () => {
  it('brings one every so many seconds, exactly, in frames of any length', () => {
    for (const [every, frame] of [[2, 1 / 60], [3.5, 1 / 7], [6, 0.05]]) {
      const plant = line({ every }, { length: 12 });
      while (plant.time < 25) plant.advance(frame);
      const xs = [...plant.goods.values()].map((g) => plant.poseOf(g).x).sort((a, b) => b - a);
      expect(memory(plant, IN).count).toBe(Math.floor(plant.time / every + 1e-6) + 1);
      expect(xs.length).toBeGreaterThan(3);
      xs.slice(1).forEach((x, i) => expect(xs[i] - x).toBeCloseTo(every * 0.3, 9));
    }
  });

  it('says when the next one comes, and that it waits when the line is full', () => {
    const plant = line({ every: 4 }, { hold: true });
    plant.advance(0.5);
    expect(plant.says(IN)).toEqual({ state: 'works', text: 'Next one in 4 s' });
    plant.advance(3);
    expect(plant.says(IN)?.text).toBe('Next one in 1 s');
    plant.advance(40);
    const count = memory(plant, IN).count;
    expect(plant.says(IN)).toEqual({ state: 'blocked', text: 'Waits for room on the line' });
    plant.advance(10);
    expect(memory(plant, IN).count).toBe(count);
    plant.drop(plant.on('belt-1').sort((a, b) => b.at.x - a.at.x)[0]);
    plant.advance(4);
    expect(memory(plant, IN).count).toBe(count + 1);
    expect(plant.says(IN)?.state).toBe('works');
  });

  it('comes sooner once it is asked to, and not all at once for the time it waited', () => {
    const plant = line({ every: 60 });
    plant.advance(5);
    plant.refit(line({ every: 3 }).layout.site);
    plant.advance(3.1);
    expect(memory(plant, IN).count).toBe(2);
    expect(plant.says(IN)?.text).toBe('Next one in 3 s');
  });

  it('makes goods where nobody sees it: behind strips that hang, or behind the one that is still in the mouth', () => {
    for (const what of WHAT) for (let every = 1; every <= 6; every += 0.5) {
      const plant = line({ what, every }, { length: 6 });
      for (let made = 0, i = 0; i < 600; i++) {
        const last = [...plant.goods.values()].at(-1), inner = structuredClone(memory(plant, IN).inner);
        plant.advance(1 / 30);
        if (memory(plant, IN).count === made) continue;
        made = memory(plant, IN).count;
        const fresh = [...plant.goods.values()].at(-1)!, { x } = plant.poseOf(fresh), rear = last ? plant.poseOf(last).x - half(last) : Infinity;
        expect(x - half(fresh)).toBeGreaterThan(MOUTH - LONG + HOUSING.wall);
        expect(rear < MOUTH + 0.05 || hang(inner, plant.time)).toBe(true);
      }
    }
  });
});

describe('parts out', () => {
  it('counts every part once, and takes it away where nobody sees it', () => {
    for (const what of WHAT) for (const [every, speed] of [[1, 0.3], [2, 0.3], [3, 0.3], [4.5, 0.3], [2, 1]]) {
      const plant = line({ what, every, speed }, { speed }, { speed });
      for (let i = 0; i < 900; i++) {
        const was = memory(plant, OUT).count, goods = new Set(plant.goods.keys());
        plant.advance(1 / 30);
        const now = memory(plant, OUT), left = [...goods].filter((id) => !plant.goods.has(id));
        expect(left.length).toBe(now.count - was);
        // They hang again, or the next one stands in the mouth.
        if (left.length) expect(now.under.length > 0 || hang(now, plant.time)).toBe(true);
      }
      expect(memory(plant, OUT).count).toBeGreaterThan(3);
      expect(memory(plant, IN).count).toBe(memory(plant, OUT).count + plant.goods.size);
    }
  });

  it('says what it does', () => {
    const plant = line({ every: 60 });
    expect(plant.says(OUT)).toEqual({ state: 'waits', text: 'Waits for a part' });
    while (memory(plant, OUT).count < 1) {
      plant.advance(1 / 60);
      const [part] = plant.on(OUT);
      if (part) expect(plant.says(OUT)).toEqual({ state: 'works', text: 'Takes a part' });
    }
    plant.advance(1);
    expect(plant.says(OUT)?.text).toBe('Waits for a part');
  });

  /** What becomes of a good that somebody lays on the belt before it. */
  function laid(what: GoodId, width: number, y: number, yaw: number): { plant: Plant; good: Good } {
    const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['belt-1', { width }], ['outfeed-1', { width }]))), good = plant.make(what, 'belt-1', { x: 99, y: 0, z: 0, yaw: 0 });
    plant.move(good, null, 'hand');
    expect(plant.put(good, 'belt-1', { x: 1, y, z: 0.85, yaw })).toBe(true);
    return { plant, good };
  }

  it('takes what lies a little askew or aside, and nobody can reach for it inside', () => {
    for (const [what, width, y, yaw] of [['tote', 1, 0.1, 0.6], ['tote', 0.6, 0, Math.PI / 2], ['carton', 0.6, -0.1, 0.1], ['carton', 0.3, 0.02, 0.05]] as const) {
      const { plant, good } = laid(what, width, y, yaw);
      while (good.on !== OUT && plant.time < 20) plant.advance(1 / 60);
      expect(plant.take(good, null, 'robot')).toBe(false);
      plant.advance(6);
      expect(memory(plant, OUT).count).toBe(1);
    }
  });

  it('says why a part can’t come in, and lets it stand before the mouth rather than in its wall', () => {
    for (const [what, width, y, yaw, text] of [['tote', 0.4, 0, Math.PI / 2, 'Too narrow for a tote'], ['carton', 0.6, 0.25, 0, 'A carton hangs too far over the edge']] as const) {
      const { plant, good } = laid(what, width, y, yaw);
      plant.advance(20);
      expect(plant.says(OUT)).toEqual({ state: 'blocked', text, wrong: true });
      expect(plant.poseOf(good).x + lengthAlong(good, yaw) / 2).toBeCloseTo(2, 6);
      plant.drop(good);
      plant.advance(0.1);
      expect(plant.says(OUT)?.text).toBe('Waits for a part');
    }
  });
});

describe('strips', () => {
  it('are pushed aside from the front of a part until its end has slid from under them', () => {
    const plant = line({ every: 60 }), seen: boolean[] = [];
    let end = 0;
    while (plant.time < 8) {
      plant.advance(1 / 60);
      const { under, fell } = memory(plant, IN);
      seen.push(under.length > 0);
      if (fell && !end) end = [...plant.goods.values()].map((g) => plant.poseOf(g).x - half(g))[0];
    }
    expect(seen.filter((on, i) => on !== seen[i - 1]).length).toBe(3);
    expect(end - (MOUTH - 0.04)).toBeCloseTo(reachOf(GOODS.carton.size[2]), 1);
  });
});
