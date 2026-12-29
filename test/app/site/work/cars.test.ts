/** Real robots at a line that cars stop at: each car gets all that is to be done to it, and nothing touches it or another robot but at the work itself. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { StageCheck } from '@/app/collision/stage';
import type { Catalog } from '@/app/library/catalog';
import { type Opened, opened } from '@/app/site/trial/open';
import { outside } from '@/core/site/car/body/surface';
import { type Cars, standing } from '@/core/site/car/places/cars';
import { RIDES } from '@/core/site/car/places/size';
import type { Welder } from '@/core/site/robots/car/welder';
import type { Site } from '@/core/site/types';
import { fetchFromPack, pack, robots } from '../../../support/pack';
import { chain, site } from '../../../support/site/made';

const LINE = chain({ x: -9, y: 0, yaw: 0 }, ['carsin-1', { what: 'roof' }], ['carline-1', {}], ['carsout-1', {}]), X = LINE.find((i) => i.id === 'carline-1')!.at.x;
const GUNS: Site = { ...site(...LINE), robots: [1, -1].map((side, k) => ({ key: k ? 'r2' : 'main', entry: 'cad:armor-fanuc-r2000ic-165f', at: { x: X, y: 2.5 * side, yaw: (-side * Math.PI) / 2 }, set: { on: 'carline-1', tool: 'weld_gun', stand: 0.6 } })) };

describe.skipIf(!pack)('two robots with spot guns', () => {
  let stage: Opened;
  beforeAll(async () => {
    fetchFromPack();
    stage = await opened(GUNS, { robots } as Catalog, { behind: 0 });
  });
  afterAll(() => stage.dispose());

  it('weld each car all over, and touch neither it nor each other on the way', () => {
    const { plant, crew } = stage, workers = crew.map((c) => plant.team.worker(c.key) as Welder), bases = new Map(crew.map((c) => [c.key, c.at])), check = new StageCheck((key) => bases.get(key)!), wrong = new Set<string>(), welded = new Set<string>();
    let first = Infinity;
    for (let i = 0; i < 60 * 240; i++) {
      plant.advance(1 / 60);
      if (i % 4) continue;
      const m = plant.memory('carline-1') as Cars, ride = standing(m), isMoving = m.rides.some((r) => r.v > 0);
      for (const { good } of m.rides) if (plant.goods.get(good)?.done.includes('welded')) { welded.add(good); first = Math.min(first, plant.time); }
      const stands = crew.map(({ key, session, hand }, k) => { hand!.opens(workers[k].gap); return { key, session, q: hand!.whole(workers[k].q), body: null, running: true }; });
      for (const { contact: { a, b } } of check.meetings(check.placed(stands))) wrong.add(`${a} ↔ ${b}`);
      for (const { key, arm, q } of workers) for (const bar of arm.bars(q)) for (const { from, to, wide } of bar.fine?.() ?? [bar]) for (const u of [0, 0.25, 0.5, 0.75, 1]) {
        const [x, y, z] = from.map((v, k) => v + u * (to[k] - v));
        if (isMoving && Math.abs(y) - wide < 0.95 && z - wide < 2.1) wrong.add(`${key} is in the way`);
        if (ride && !bar.tool && outside([x - X, y, z - RIDES]) < wide) wrong.add(`${key} touches the car`);
      }
    }
    check.dispose();
    expect([...wrong]).toEqual([]);
    expect(workers.map((w) => w.gets)).toEqual([{ all: 40, some: 40 }, { all: 40, some: 40 }]);
    expect(first).toBeLessThan(90);
    expect(welded.size).toBeGreaterThanOrEqual(3);
  });
});
