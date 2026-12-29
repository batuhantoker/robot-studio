/** Real robots at a line that cars stop at: each car gets all that is to be done to it, and nothing touches it or another robot but at the work itself. */
import { beforeAll, describe, expect, it } from 'vitest';
import { type Vec3, norm, sub } from '@/core/math/linear/vec';
import { PANELS, type PanelId } from '@/core/site/car/panels';
import { RIDES } from '@/core/site/car/places/size';
import { colourOf } from '@/core/site/car/steps';
import { carriedTo } from '@/core/site/robots/moves/held';
import { fetchFromPack, pack } from '../../../support/pack';
import { type Foot, both, line, watched } from '../../../support/site/car/watched';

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

  it('put on its doors, the hood and the tailgate, each from its own conveyor, and every one right where it belongs', async () => {
    const whole = new Map<string, number>(), off: number[] = [], last = new Map<string, Vec3>(), tool = 'panel_gripper', entry = 'armor-abb-irb6640';
    const left: Foot = { entry, at: [2, 2.2], set: { tool, stand: 0.4 }, brings: { what: 'left', at: [-2.2, 1.8] } }, right: Foot = { entry, at: [-2.3, -2], set: { tool, stand: 0.5 }, brings: { what: 'right', at: [2.2, 1.6] } };
    const { wrong, workers } = await watched(line('welded', {}, [left, right]), 230, (plant, cars, crew) => {
      for (const { id, done } of cars) if (done.includes('tailgate') && done.length === 11 && !whole.has(id)) whole.set(id, plant.time);
      // Once it holds one in its place, that is where the car will have it.
      for (const { key, arm, q, held, says } of crew) if (held?.fixed && says.text.startsWith('Puts')) {
        const { p, R } = carriedTo(arm, q, held.fixed), { at } = PANELS[held.good.what as PanelId], far = cars.map((car) => plant.poseOf(car)).map(({ x, y }) => norm(sub(p, [x + at[0], y + at[1], RIDES + at[2]])));
        if (norm(sub(p, last.get(key) ?? [0, 0, 0])) < 1e-9) off.push(Math.min(...far), norm(sub([R[0], R[4], R[8]], [1, 1, 1])));
        last.set(key, p);
      }
    });
    expect(wrong).toEqual([]);
    expect(workers.map((w) => w.gets)).toEqual([{ all: 3, some: 3 }, { all: 3, some: 3 }]);
    expect(whole.size).toBe(3);
    expect([...whole.values()][0]).toBeLessThan(100);
    expect(off.length).toBeGreaterThan(500);
    expect(Math.max(...off)).toBeLessThan(1e-3);
  });
});
