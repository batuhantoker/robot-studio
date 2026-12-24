/** An arm that replays its way to an IK target. */
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { IkMode } from '@/app/controller/modes/ik';
import { sessionFromSpec } from '@/app/robots/from-spec';
import type { RobotSession } from '@/app/robots/session';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { limbQ } from '@/core/chain/limbs/types';
import { parseRobot } from '@/core/robot/schema/parse';
import { type Parts, built, halves } from '../../../support/built';
import { pack } from '../../../support/pack';

let a: RobotSession;
beforeAll(async () => {
  a = await sessionFromSpec('a', 'UR5e', parseRobot(JSON.parse(readFileSync(resolve('presets/studio/ur5e.json'), 'utf8'))));
}, 60_000);

describe('an arm on its way to an IK target', () => {
  const ik = new IkMode(), touch = (robot: string, dist?: number) => ({ a: 'hand', b: `${robot} · arm`, robot, dist });
  const solve = () => {
    const [x, y, z] = chainFrames(a.limbs[0].chain, a.home).tip.p;
    ik.solve(a, [[x, y + 0.4, z - 0.2]], a.home);
  };
  const run = () => {
    const seen: number[][] = [];
    for (let r = ik.next(a); r; r = ik.next(a)) seen.push(r.q);
    return seen;
  };
  /** The way with nobody in it, and how far along it a pose is. */
  const way = () => {
    a.neighbours = undefined;
    solve();
    const free = run();
    expect(free.length).toBeGreaterThan(3);
    return { free, step: (q: number[]) => free.findIndex((f) => f.every((v, k) => v === q[k])) };
  };

  it('stops for a robot that has moved into the way, whatever it touches already', () => {
    const { free, step } = way();
    solve();
    a.neighbours = (q) => [touch('r2'), ...(step(q) > 1 ? [touch('r3')] : [])];
    expect(run().at(-1)).toEqual(free[1]);
    expect(ik.blocked).toBe('hand ↔ r3 · arm');
  });

  it('goes no further into a robot that has moved up against it', () => {
    const { free, step } = way();
    solve();
    a.neighbours = (q) => [touch('r2', 0.0015 - 0.0004 * step(q))];
    expect(run().at(-1)).toEqual(free[2]);
    expect(ik.blocked).toBe('hand ↔ r2 · arm');
  });
});

describe.skipIf(!pack)('an IK target for the arm of a robot built from parts', () => {
  it.each<Parts>([['armor-husky', 'ur5e', 'parallel'], ['armor-unitree-b2', 'armor-unitree-z1', 'parallel']])('on %s, moves %s and leaves the base as it is, within reach or not', async (...parts) => {
    const s = await built(...parts), { base, arm } = halves(s), ik = new IkMode();
    // As in the page: every limb has a target, and only the arm's is dragged.
    const tips = s.limbs.map((l) => chainFrames(l.chain, limbQ(l, s.home)).tip.p);
    for (const [by, reached] of [[0.12, true], [3, false]] as const) {
      ik.solve(s, tips.map(([x, y, z], i) => (s.limbs[i].role === 'arm' ? [x, y, z + by] : [x, y, z])), s.home);
      expect(ik.result!.success).toBe(reached);
      expect(base.map((i) => ik.result!.q[i])).toEqual(base.map((i) => s.home[i]));
      expect(arm.some((i) => Math.abs(ik.result!.q[i] - s.home[i]) > 0.01)).toBe(true);
    }
    s.dispose();
  });
});
