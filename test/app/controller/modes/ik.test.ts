/** An arm that replays its way to an IK target. */
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { IkMode } from '@/app/controller/modes/ik';
import { sessionFromSpec } from '@/app/robots/from-spec';
import type { RobotSession } from '@/app/robots/session';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { parseRobot } from '@/core/robot/schema/parse';

let a: RobotSession;
beforeAll(async () => {
  a = await sessionFromSpec('a', 'UR5e', parseRobot(JSON.parse(readFileSync(resolve('presets/studio/ur5e.json'), 'utf8'))));
}, 60_000);

describe('an arm on its way to an IK target', () => {
  it('stops for a robot that has moved into the way, whatever it touches already', () => {
    const ik = new IkMode(), touch = (robot: string) => ({ a: 'hand', b: `${robot} · arm`, robot });
    const [x, y, z] = chainFrames(a.limbs[0].chain, a.home).tip.p;
    const run = () => {
      const seen: number[][] = [];
      for (let r = ik.next(a); r; r = ik.next(a)) seen.push(r.q);
      return seen;
    };
    ik.solve(a, [[x, y + 0.4, z - 0.2]], a.home);
    const free = run();
    expect(free.length).toBeGreaterThan(3);
    ik.solve(a, [[x, y + 0.4, z - 0.2]], a.home);
    a.neighbours = (q) => [touch('r2'), ...(free.indexOf(free.find((f) => f.every((v, k) => v === q[k]))!) > 1 ? [touch('r3')] : [])];
    expect(run().at(-1)).toEqual(free[1]);
    expect(ik.blocked).toBe('hand ↔ r3 · arm');
    a.neighbours = undefined;
  });
});
