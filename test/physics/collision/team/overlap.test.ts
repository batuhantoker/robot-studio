/** Robots standing in each other: each pair is found once, and MuJoCo outlives running out of room for contacts. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { LIMITS } from '@/core/site/saved';
import { TeamChecker } from '@/physics/collision/team';
import { ModelHandle } from '@/physics/model/handle';
import { arrays } from '@/physics/runtime/arrays';
import { type Robot, pairs, robot, spot, studio } from './robots';

describe('a team of spec robots', () => {
  let arm: Robot;
  beforeAll(async () => {
    arm = await robot(studio('panda'));
  });
  afterAll(() => arm.checker.dispose());
  // A checker only lends its pose while `place` runs, so one can stand in for several robots of a kind.
  const team = (n: number, m = arm) => new TeamChecker(Array.from({ length: n }, () => m));

  describe('standing in each other', () => {
    const everyone = ['01', '02', '03', '12', '13', '23'];

    it('is found for every pair, once, however often it is asked and wherever they go next', () => {
      const t = team(4), room = t['handle'].model.narena;
      const line = (gap: number[]) => gap.forEach((x, r) => t.place(r, arm.home, spot(x)));
      for (let i = 0; i < 60; i++) {
        line([0, 0.001 * i, 0, 0]);
        expect(pairs(t)).toEqual(everyone);
      }
      line([0, 3, 0, 3]);
      expect(pairs(t)).toEqual(['02', '13']);
      line([0, 3, 6, 9]);
      expect(pairs(t)).toEqual([]);
      line([0, 0, 0, 9]);
      expect(pairs(t)).toEqual(['01', '02', '12']);
      // MuJoCo never ran out: each time it does, it throws.
      expect(t['handle'].model.narena).toBe(room);
      t.dispose();
    });

    it('is found for a stage full of robots, all in one spot or two by two', () => {
      const t = team(LIMITS.robots), all = (at: (r: number) => number) => Array.from({ length: LIMITS.robots }, (_, r) => t.place(r, arm.home, spot(at(r))));
      all(() => 0);
      expect(pairs(t)).toHaveLength((LIMITS.robots * (LIMITS.robots - 1)) / 2);
      all((r) => 3 * (r % 8));
      expect(t.touching().map(({ a, b }) => b - a)).toEqual(Array(8).fill(8));
      all((r) => 3 * r);
      expect(pairs(t)).toEqual([]);
      t.dispose();
    });

    it('is counted once, and then only checked, even in exactly the same place', async () => {
      const rig = await robot(studio('double_pendulum'));
      for (const m of [arm, rig]) {
        const t = team(4, m), collide = vi.spyOn(t['handle'].mj, 'mj_collision');
        for (let r = 0; r < 4; r++) t.place(r, m.home, spot(0));
        expect(pairs(t)).toEqual(everyone);
        const passes = collide.mock.calls.length;
        for (let i = 0; i < 5; i++) expect(pairs(t)).toEqual(everyone);
        expect(collide.mock.calls.length).toBe(passes);
        collide.mockRestore();
        t.dispose();
      }
      rig.checker.dispose();
    });

    it('does not hide how close two others are that only touch', () => {
      const t = team(4), put = (gap: number) => [0, 0, 5, 5 + gap].forEach((x, r) => t.place(r, arm.home, spot(x)));
      const [deep, light] = [0, 1].map((i) => () => t.touching()[i]);
      // Up against each other, and then a millimetre nearer at a time.
      let [gap, clear] = [0, 2];
      while (clear - gap > 1e-6) {
        const mid = (gap + clear) / 2;
        put(mid);
        if (t.touching().length > 1) gap = mid;
        else clear = mid;
      }
      put(gap);
      expect(deep()).toMatchObject({ a: 0, b: 1, dist: -Infinity });
      expect(light()).toMatchObject({ a: 2, b: 3 });
      const near = light().dist;
      expect(near).toBeGreaterThan(0.0019);
      expect(near).toBeLessThan(0.002);
      for (const mm of [1, 2, 3]) {
        put(gap - 0.001 * mm);
        const { dist } = light();
        expect(dist).toBeLessThan(near - 0.0004 * mm);
        expect(dist).toBeGreaterThan(near - 0.00101 * mm);
      }
      t.dispose();
    });

    /** A team whose MuJoCo has next to no memory for contacts. */
    const cramped = (n: number) => {
      const t = team(n), { mj, model, data } = t['handle'];
      model.narena = 2 ** 16;
      data.delete();
      t['handle'] = new ModelHandle(mj, model, new mj.MjData(model));
      return t;
    };

    it('is found when memory runs out, and everyone stays where they were put', () => {
      const t = cramped(3);
      [0, 0, 9].forEach((x, r) => t.place(r, arm.home, spot(x)));
      expect(pairs(t)).toEqual(['01']);
      expect(t['handle'].model.narena).toBeGreaterThan(2 ** 16);
      t.place(2, arm.home, spot(0));
      expect(pairs(t)).toEqual(['01', '02', '12']);
      t.dispose();
    });

    it('ends its search even if the pairs it leaves out keep coming back', () => {
      const t = cramped(4);
      t['leaveOut'] = () => {};
      for (let r = 0; r < 4; r++) t.place(r, arm.home, spot(0));
      const found = pairs(t);
      expect(found.length).toBeGreaterThan(0);
      expect(found).toEqual([...new Set(found)]);
      t.dispose();
    });

    it('passes on the error of a MuJoCo that is out of memory for good, after a few tries', () => {
      const t = team(2), { mj } = t['handle'];
      [0, 0].forEach((x, r) => t.place(r, arm.home, spot(x)));
      const collide = vi.spyOn(mj, 'mj_collision').mockImplementation(() => { throw new Error('out of memory'); });
      expect(() => t.touching()).toThrow('out of memory');
      expect(collide.mock.calls.length).toBeLessThan(5);
      collide.mockRestore();
      expect(pairs(t)).toEqual(['01']);
      t.dispose();
    });
  });

  it('leaves MuJoCo in one piece after hundreds of looks', async () => {
    const t = team(2);
    for (let i = 0; i < 400; i++) {
      t.place(0, arm.home, spot(0));
      t.place(1, arm.home, spot(i % 2 ? 5 : 0.01 * (i % 7)));
      expect(pairs(t)).toEqual(i % 2 ? [] : ['01']);
    }
    t.dispose();
    const h = await ModelHandle.fromXml('<mujoco><worldbody><geom size="1"/></worldbody></mujoco>');
    expect(arrays(h.model).ngeom).toBe(1);
    h.dispose();
  });
});
