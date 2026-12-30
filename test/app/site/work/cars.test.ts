/** Real robots at a line that cars stop at: each car gets all that is to be done to it, and nothing touches it or another robot but at the work itself. */
import { beforeAll, describe, expect, it } from 'vitest';
import { type Vec3, norm, sub } from '@/core/math/linear/vec';
import type { Good } from '@/core/site/goods';
import { RIDES } from '@/core/site/line/places/size';
import { partOf } from '@/core/site/products/all';
import { CAR } from '@/core/site/products/car/car';
import { colourOf, upTo } from '@/core/site/products/steps';
import type { AtLine } from '@/core/site/robots/line/at-line';
import { carriedTo } from '@/core/site/robots/moves/held';
import type { Plant } from '@/core/site/run/plant';
import { fetchFromPack, pack } from '../../../support/pack';
import { type Foot, both, line } from '../../../support/site/car/line';
import { watched } from '../../../support/site/car/watched';

describe.skipIf(!pack)('two robots at a car', () => {
  beforeAll(fetchFromPack);

  it('weld it all over, and touch neither it nor each other on the way', async () => {
    const welded = new Set<string>();
    let first = Infinity;
    const { wrong, workers } = await watched(line('roof', {}, both('armor-fanuc-r2000ic-165f', [0, 2.5], { tool: 'weld_gun', stand: 0.6 })), 240, ({ time }, cars) => {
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
    const { wrong, workers } = await watched(line('primed', { stops: '2', apart: 2 }, both('armor-fanuc-r2000ic-165f', [-0.2, 2.5], { tool: 'spray_gun', stand: 0.9 })), 220, ({ time }, cars) => {
      for (const { id, done } of cars) if (colourOf(done)) [first] = [Math.min(first, time), painted.set(id, colourOf(done))];
    });
    expect(wrong).toEqual([]);
    expect(workers.map((w) => w.gets)).toEqual([{ all: 26, some: 26 }, { all: 26, some: 26 }]);
    expect(first).toBeLessThan(110);
    expect(new Set(painted.values()).size).toBe(2);
  });

  /** Once a robot holds a panel in its place, that is where the car will have it: how far off each of these is, and how far turned. */
  function placed() {
    const off: number[] = [], last = new Map<string, Vec3>();
    const look = (plant: Plant, cars: readonly Good[], crew: readonly AtLine[]) => {
      for (const { key, arm, q, held, says } of crew) if (held?.fixed && /^(Puts|Bolts) the/.test(says.text)) {
        const { p, R } = carriedTo(arm, q, held.fixed), { at } = partOf(held.good.what), far = cars.map((car) => plant.poseOf(car)).map(({ x, y }) => norm(sub(p, [x + at[0], y + at[1], RIDES + at[2]])));
        if (norm(sub(p, last.get(key) ?? [0, 0, 0])) < 1e-9) off.push(Math.min(...far), norm(sub([R[0], R[4], R[8]], [1, 1, 1])));
        last.set(key, p);
      }
    };
    return { off, look };
  }
  const tool = 'panel_gripper', entry = 'armor-abb-irb6640';

  it('put on its doors, the hood and the tailgate, each from its own conveyor, and every one right where it belongs', async () => {
    const whole = new Map<string, number>(), { off, look } = placed();
    const left: Foot = { entry, at: [2, 2.2], set: { tool, stand: 0.4 }, brings: { what: 'left', at: [-2.2, 1.8] } }, right: Foot = { entry, at: [-2.3, -2], set: { tool, stand: 0.5 }, brings: { what: 'right', at: [2.2, 1.6] } };
    const { wrong, workers } = await watched(line('welded', {}, [left, right]), 230, (plant, cars, crew) => {
      for (const { id, done } of cars) if (done.includes('tailgate') && done.length === 11 && !whole.has(id)) whole.set(id, plant.time);
      look(plant, cars, crew);
    });
    expect(wrong).toEqual([]);
    expect(workers.map((w) => w.gets)).toEqual([{ all: 3, some: 3 }, { all: 3, some: 3 }]);
    expect(whole.size).toBe(3);
    expect([...whole.values()][0]).toBeLessThan(100);
    expect(off.length).toBeGreaterThan(500);
    expect(Math.max(...off)).toBeLessThan(1e-3);
  });

  it('lead its glass past a nozzle, and put on that, the side windows and the bumpers', async () => {
    const whole = new Map<string, number>(), { off, look } = placed(), all = ['windscreen', 'windows-left', 'bumper-front', 'window-rear', 'windows-right', 'bumper-rear'];
    const front: Foot = { entry, at: [2.1, 2.2], set: { tool, stand: 0.7 }, brings: { what: 'front', at: [-2.2, 1.8] }, glue: [1.1, 1.905] }, rear: Foot = { entry, at: [-2.4, -2.1], set: { tool, stand: 0.5 }, brings: { what: 'rear', at: [2.2, 1.6] }, glue: [-1.1, 1.905] };
    const { wrong, workers } = await watched(line('painted', {}, [front, rear]), 200, (plant, cars, crew) => {
      for (const { id, done } of cars) if (all.every((what) => done.includes(what)) && !whole.has(id)) whole.set(id, plant.time);
      look(plant, cars, crew);
    });
    expect(wrong).toEqual([]);
    expect(workers.map((w) => w.gets)).toEqual([{ all: 3, some: 3 }, { all: 3, some: 3 }]);
    expect(whole.size).toBe(2);
    expect([...whole.values()][0]).toBeLessThan(115);
    expect(off.length).toBeGreaterThan(300);
    expect(Math.max(...off)).toBeLessThan(1e-3);
  });

  it('bolt its wheels on, the front one and the rear one of each side from one stop', async () => {
    const whole = new Map<string, number>(), { off, look } = placed(), said = new Set<string>();
    const feet = ['left', 'right'].map((side): Foot => ({ entry, at: [-0.05, side === 'left' ? 2.4 : -2.4], set: { tool: 'wheel_gripper' }, brings: { what: `wheels-${side}`, at: [-2.2, 1.8] } }));
    const { wrong, workers } = await watched(line('bumper-rear', {}, feet), 200, (plant, cars, crew) => {
      for (const { id, done } of cars) if (upTo(CAR, 'wheel-rear-right').every((what) => done.includes(what) || what === 'painted') && !whole.has(id)) whole.set(id, plant.time);
      for (const { says } of crew) said.add(says.text);
      look(plant, cars, crew);
    });
    expect(wrong).toEqual([]);
    expect(workers.map((w) => w.gets)).toEqual([{ all: 2, some: 2 }, { all: 2, some: 2 }]);
    expect([...said]).toEqual(expect.arrayContaining(['Takes the front left wheel', 'Bolts the rear right wheel on']));
    expect(whole.size).toBe(3);
    expect([...whole.values()][0]).toBeLessThan(70);
    expect(off.length).toBeGreaterThan(1000);
    expect(Math.max(...off)).toBeLessThan(1e-3);
  });
});
