/** An arm that somebody steers by hand in the middle of its work, and lets go again. */
import { describe, expect, it, vi } from 'vitest';
import { applyTransform } from '@/core/math/linear/transform';
import { endOf } from '@/core/site/robots/arm/upright';
import { Planner } from '@/core/site/robots/work/planner';
import type { Worker } from '@/core/site/robots/work/worker';
import type { Plant } from '@/core/site/run/plant';
import { armAt, away, feed, runs, staffed } from '../../../../support/site/arms';

const JOB = { from: 'belt-1', to: 'belt-2' };
const shop = () => staffed([...feed(), ...away(2, 0.35, 0)], { at: { x: 0, y: 0, yaw: 0 }, set: JOB });
const robot = (plant: Plant) => plant.team.worker('main') as Worker;
const far = (a: readonly number[], b: readonly number[]) => Math.max(...a.map((v, k) => Math.abs(v - b[k])));

/** Until it has something in its hand. */
function holding(plant: Plant) {
  for (let i = 0; i < 60 * 60 && !robot(plant).held; i++) plant.advance(1 / 60);
  return robot(plant).held!.good;
}

/** By hand from where it is to `to`, a little every picture. */
function leads(plant: Plant, to: readonly number[], n = 40) {
  const from = [...robot(plant).q];
  for (let i = 1; i <= n; i++) {
    plant.team.leads('main', from.map((v, k) => v + ((to[k] - v) * i) / n));
    plant.advance(1 / 60);
  }
}

/** How far a joint gets at the most from one picture to the next. */
function jumps(plant: Plant, seconds: number) {
  let most = 0, was = [...robot(plant).q];
  runs(plant, seconds, () => { most = Math.max(most, far(robot(plant).q, was)); was = [...robot(plant).q]; });
  return most;
}

describe('as it comes', () => {
  const comes = (isNew: boolean) => {
    const plant = shop(), { arm } = robot(plant), stood = arm.ready.map((v, k) => v + (k === 0 ? 1 : 0));
    plant.team.dismiss('main');
    plant.team.seat('main', arm, stood, isNew);
    return { plant, arm, stood };
  };

  it('simply is where it begins its work', () => {
    const { plant, arm } = comes(true), aside = arm.ready.map((v, k) => v + (k === 0 ? 0.7 : 0)), begin = vi.spyOn(Planner.prototype, 'begin').mockReturnValue({ out: [aside], lean: 0 });
    plant.advance(1 / 60);
    begin.mockRestore();
    expect(robot(plant).q).toEqual(aside);
    expect(jumps(plant, 20)).toBeLessThan(0.12);
    expect(plant.tally.of('main').parts).toBeGreaterThan(1);
  });

  it('is there before the stage goes on, for whoever looks, and gets to work no sooner for that', () => {
    const [seen, other] = [comes(true), comes(true)], aside = seen.arm.ready.map((v, k) => v + (k === 0 ? 0.7 : 0)), begin = vi.spyOn(Planner.prototype, 'begin').mockReturnValue({ out: [aside], lean: 0 });
    seen.plant.team.appear();
    expect([robot(seen.plant).q, robot(other.plant).q]).toEqual([aside, other.arm.ready]);
    for (const { plant } of [seen, other]) runs(plant, 1 / 60);
    begin.mockRestore();
    for (const { plant } of [seen, other]) runs(plant, 8);
    expect(robot(seen.plant).q).toEqual(robot(other.plant).q);
    expect(far(robot(seen.plant).q, aside)).toBeGreaterThan(0.1);
  });

  it('goes there from where it has stood before, however long it thinks about the way', () => {
    const { plant, stood } = comes(false), { trip } = Planner.prototype;
    let n = 0;
    const thinks = vi.spyOn(Planner.prototype, 'trip').mockImplementation(function (this: Planner, ...asked) { return n++ < 20 ? undefined : trip.apply(this, asked); });
    try {
      runs(plant, 0.2, () => expect(robot(plant).q).toEqual(stood));
      expect(jumps(plant, 20)).toBeLessThan(0.12);
    } finally {
      thinks.mockRestore();
    }
    expect(plant.tally.of('main').parts).toBeGreaterThan(1);
  });
});

describe('as it is put somewhere else in the middle of its work', () => {
  /** A little further along and turned, with a block in its hand. */
  const put = (isNew: boolean) => {
    const plant = shop(), good = holding(plant), was = [...robot(plant).q];
    plant.team.seat('main', armAt({ x: -0.1, y: 0, yaw: 0.5 }, { up: 0.5 }), undefined, isNew);
    plant.team.appear();
    const { arm, q } = robot(plant), [x, y] = applyTransform(arm.base, endOf(arm, q).p);
    return { plant, good, was, arm, q: [...q], off: Math.hypot(good.at.x - x, good.at.y - y) };
  };

  it('begins there at once as it begins anywhere, with what it has in its hand', () => {
    const { plant, good, was, arm, q, off } = put(true), { parts } = plant.tally.of('main');
    expect([far(q.slice(1), arm.ready.slice(1)) < 1e-9, far(q, was) > 0.3]).toEqual([true, true]);
    expect([robot(plant).held?.good, good.by, off < 0.05]).toEqual([good, 'main', true]);
    expect(jumps(plant, 20)).toBeLessThan(0.12);
    expect(plant.tally.of('main').parts).toBeGreaterThan(parts);
  });

  it('works on from the pose it is in where it was carried there', () => {
    const { plant, was, q } = put(false), { parts } = plant.tally.of('main');
    expect(q).toEqual(was);
    expect(jumps(plant, 25)).toBeLessThan(0.12);
    expect(plant.tally.of('main').parts).toBeGreaterThan(parts);
  });
});

describe('while it is steered', () => {
  it('does nothing by itself, and has its good where the tool goes', () => {
    const plant = shop(), good = holding(plant), { arm, q } = robot(plant), at = () => applyTransform(arm.base, endOf(arm, robot(plant).q).p), off = () => { const p = at(); return Math.hypot(good.at.x - p[0], good.at.y - p[1], good.at.z - p[2]); };
    const was = off();
    leads(plant, q.map((v, k) => v + (k === 0 ? 0.6 : k === 5 ? 0.5 : 0)));
    const still = [...robot(plant).q];
    runs(plant, 3);
    expect(robot(plant).q).toEqual(still);
    expect(plant.team.says('main')).toEqual({ state: 'waits', text: 'Steered by hand' });
    expect(off()).toBeCloseTo(was, 6);
    // It leans with the tool.
    expect(Math.abs(good.at.tilt ?? 0) + Math.abs(good.at.roll ?? 0)).toBeGreaterThan(0.1);
    expect(good.by).toBe('main');
  });

  it('no longer has what whoever steers it lets go of', () => {
    const plant = shop(), good = holding(plant);
    leads(plant, robot(plant).q, 2);
    good.by = null;
    leads(plant, robot(plant).q, 1);
    expect(robot(plant).held).toBeNull();
  });
});

describe('once it is let go', () => {
  it('goes back to its work with what it has, from any pose, without a jump', () => {
    const plant = shop();
    for (const turn of [0.9, -0.8, 0.5]) {
      const good = holding(plant);
      leads(plant, robot(plant).q.map((v, k) => v + turn * (k % 2 ? 0.5 : 1)));
      plant.team.leads('main', null);
      expect(plant.team.says('main')!.text).toBe('Goes back to its work');
      const { parts } = plant.tally.of('main');
      expect(jumps(plant, 25)).toBeLessThan(0.12);
      expect(plant.tally.of('main').parts).toBeGreaterThan(parts);
      expect([good.by === 'main', good.at.tilt ?? 0]).toEqual([false, 0]);
    }
  });

  it('goes back the way it was led where there is no other', () => {
    const plant = shop();
    holding(plant);
    const { q } = robot(plant), { trip } = Planner.prototype;
    leads(plant, q.map((v) => v + 0.7));
    const led = [...robot(plant).q];
    // From there on nothing leads anywhere, except from near where it was taken over.
    const shut = vi.spyOn(Planner.prototype, 'trip').mockImplementation(function (this: Planner, from, ...rest) {
      return far(from.out[0], q) > 0.15 && far(from.out[0], led) < 0.75 ? null : trip.call(this, from, ...rest);
    });
    plant.team.leads('main', null);
    let near = Infinity;
    const { parts } = plant.tally.of('main');
    let most = 0, was = [...led];
    runs(plant, 25, () => { const now = robot(plant).q; near = Math.min(near, far(now, q)); most = Math.max(most, far(now, was)); was = [...now]; });
    shut.mockRestore();
    expect(near).toBeLessThan(0.16);
    expect(most).toBeLessThan(0.12);
    expect(plant.tally.of('main').parts).toBeGreaterThan(parts);
  });
});
