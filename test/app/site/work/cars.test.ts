/** Real robots at a line that cars stop at: each car gets all that is to be done to it, and nothing touches it or another robot but at the work itself. */
import { beforeAll, describe, expect, it } from 'vitest';
import { StageCheck } from '@/app/collision/stage';
import type { Catalog } from '@/app/library/catalog';
import { opened } from '@/app/site/trial/open';
import { outside } from '@/core/site/car/body/surface';
import { type Cars, standing } from '@/core/site/car/places/cars';
import { RIDES } from '@/core/site/car/places/size';
import { colourOf } from '@/core/site/car/steps';
import type { Good } from '@/core/site/goods';
import type { AtCar } from '@/core/site/robots/car/at-car';
import type { Plant } from '@/core/site/run/plant';
import type { Site } from '@/core/site/types';
import { fetchFromPack, pack, robots } from '../../../support/pack';
import { chain, site } from '../../../support/site/made';

type Set = Readonly<Record<string, string | number | boolean>>;
/** A line with one place for cars that come like that, and a robot on either side of it. */
function line(what: string, place: Set, entry: string, [x, y]: readonly [number, number], set: Set): Site & { x: number } {
  const items = chain({ x: -12, y: 0, yaw: 0 }, ['carsin-1', { what }], ['carline-1', place], ['carsout-1', {}]), mid = items.find((i) => i.id === 'carline-1')!.at.x;
  return { x: mid, ...site(...items), robots: [1, -1].map((side, k) => ({ key: k ? 'r2' : 'main', entry: `cad:${entry}`, at: { x: mid + x, y: side * y, yaw: (-side * Math.PI) / 2 }, set: { on: 'carline-1', ...set } })) };
}

/** Lets it run for so long, and tells what touched what, which it never may; `each` gets the time and the cars at the place. */
async function watched({ x, ...at }: ReturnType<typeof line>, seconds: number, each: (plant: Plant, cars: readonly Good[]) => void): Promise<{ wrong: string[]; workers: AtCar[] }> {
  const { plant, crew, dispose } = await opened(at, { robots } as Catalog, { behind: 0 }), { kind, it: made } = plant.layout.items.get('carline-1')!, stops = kind.cars!(made);
  const workers = crew.map((c) => plant.team.worker(c.key) as AtCar), bases = new Map(crew.map((c) => [c.key, c.at])), check = new StageCheck((key) => bases.get(key)!), wrong = new Set<string>();
  for (let i = 0; i < 60 * seconds; i++) {
    plant.advance(1 / 60);
    if (i % 4) continue;
    const m = plant.memory('carline-1') as Cars, ride = standing(m), isMoving = m.rides.some((r) => r.v > 0);
    each(plant, m.rides.flatMap((r) => plant.goods.get(r.good) ?? []));
    const stands = crew.map(({ key, session, hand }, k) => { hand!.opens(workers[k].gap); return { key, session, q: hand!.whole(workers[k].q), body: null, running: true }; });
    for (const { contact: { a, b } } of check.meetings(check.placed(stands))) wrong.add(`${a} ↔ ${b}`);
    for (const { key, arm, q } of workers) for (const bar of arm.bars(q)) for (const { from, to, wide } of bar.fine?.() ?? [bar]) for (const u of [0, 0.25, 0.5, 0.75, 1]) {
      const [px, py, pz] = from.map((v, k) => v + u * (to[k] - v));
      if (isMoving && Math.abs(py) - wide < 0.95 && pz - wide < 2.1) wrong.add(`${key} is in the way`);
      // A gun that welds reaches round the sheets.
      if (ride && !(bar.tool && arm.welds) && outside([px - x - stops[ride.stop], py, pz - RIDES]) < wide) wrong.add(`${key} touches the car`);
    }
  }
  check.dispose();
  dispose();
  return { wrong: [...wrong], workers };
}

describe.skipIf(!pack)('two robots at a car', () => {
  beforeAll(fetchFromPack);

  it('weld it all over, and touch neither it nor each other on the way', async () => {
    const welded = new Set<string>();
    let first = Infinity;
    const { wrong, workers } = await watched(line('roof', {}, 'armor-fanuc-r2000ic-165f', [0, 2.5], { tool: 'weld_gun', stand: 0.6 }), 240, ({ time }, cars) => {
      for (const { id, done } of cars) if (done.includes('welded')) [first] = [Math.min(first, time), welded.add(id)];
    });
    expect(wrong).toEqual([]);
    expect(workers.map((w) => w.gets)).toEqual([{ all: 40, some: 40 }, { all: 40, some: 40 }]);
    expect(first).toBeLessThan(90);
    expect(welded.size).toBeGreaterThanOrEqual(3);
  });

  it('paint it all over in one go at each of two stops', async () => {
    const painted = new Map<string, string | null>();
    let first = Infinity;
    const { wrong, workers } = await watched(line('primed', { stops: '2', apart: 2 }, 'armor-fanuc-r2000ic-165f', [-0.2, 2.5], { tool: 'spray_gun', stand: 0.9 }), 220, ({ time }, cars) => {
      for (const { id, done } of cars) if (colourOf(done)) [first] = [Math.min(first, time), painted.set(id, colourOf(done))];
    });
    expect(wrong).toEqual([]);
    expect(workers.map((w) => w.gets)).toEqual([{ all: 26, some: 26 }, { all: 26, some: 26 }]);
    expect(first).toBeLessThan(110);
    expect(new Set(painted.values()).size).toBe(2);
  });
});
