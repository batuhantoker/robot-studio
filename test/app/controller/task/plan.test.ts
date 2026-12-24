/** Pick and place with an arm on a base: spots beside it, a path clear of it, and a base that keeps still. */
import { describe, expect, it } from 'vitest';
import { covers, meets } from '@/app/controller/task/mount';
import { planBetween } from '@/app/controller/task/plan';
import { type TaskSetup, arrange, taskSetup, wholeBody } from '@/app/controller/task/setup';
import type { RobotSession } from '@/app/robots/session';
import { compose } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import { isClip } from '@/core/task/plan/check';
import { toolPose } from '@/core/task/plan/poses';
import type { TaskClip } from '@/core/task/types';
import { type Parts, built, halves } from '../../../support/built';
import { pack } from '../../../support/pack';

/** What goes wrong along a whole cycle, if anything. */
function faults(s: RobotSession, t: TaskSetup, clip: TaskClip): string[] {
  const { base } = halves(s), whole = wholeBody(clip, t.expand!), out = new Set<string>();
  for (let at = 0; at < clip.period; at += 0.05) {
    const { q } = whole.at(at), o = clip.object(at);
    if (base.some((i) => q[i] !== s.home[i])) out.add('the base moved');
    if (s.collision!.hit(q)) out.add('it touches');
    if (o.held && meets(t.mount!, compose(toolPose(t.ctx, clip.at(at).q), o.offset).p, t.object)) out.add('the object went through the base');
  }
  return [...out];
}

const HUSKY: Parts = ['armor-husky', 'ur5e', 'parallel'];

describe.skipIf(!pack)('pick and place with a robot built from parts', () => {
  it.each<Parts>([
    HUSKY, ['armor-husky', 'franka_panda', null, Math.PI], ['armor-husky', 'armor-kinova-gen3', 'suction', Math.PI / 2],
    ['armor-unitree-b2', 'armor-unitree-z1', 'parallel'], ['armor-spot', 'armor-unitree-z1', 'parallel', Math.PI],
  ])('%s with %s and %s, turned by %s, finds spots beside its base and a cycle between them', async (...parts) => {
    const s = await built(...parts), { setup: t, spots } = arrange(taskSetup(s, s.defaultFocus)!), [pick, place] = spots!;
    for (const p of [pick, place]) expect(covers(t.mount, p, t.object)).toBe(false);
    const clip = planBetween(t, pick, place);
    expect(isClip(clip) && faults(s, t, clip)).toEqual([]);
    s.dispose();
  });

  it('works ahead of the base, whichever way the arm is turned on it', async () => {
    for (const yaw of [0, Math.PI / 2]) {
      const s = await built('armor-husky', 'ur5e', 'parallel', yaw), { setup, spots } = arrange(taskSetup(s, s.defaultFocus)!);
      expect(setup.surfaceZ).toBe(setup.floorZ);
      for (const [x] of spots!) expect(x).toBeGreaterThan(0.5);
      s.dispose();
    }
  });

  it('refuses a spot under the robot, and carries over the base what cannot go round it', async () => {
    const s = await built(...HUSKY), t = taskSetup(s, s.defaultFocus)!, z = t.floorZ, [right, left]: Vec3[] = [[0.3, -0.55, z], [0.3, 0.55, z]];
    expect(planBetween(t, [0, 0, z], left)).toEqual({ where: 'pick', message: 'The pick spot is under the robot' });
    expect(planBetween(t, right, [-0.2, 0.1, z])).toEqual({ where: 'place', message: 'The place spot is under the robot' });
    const clip = planBetween(t, right, left);
    expect(isClip(clip) && faults(s, t, clip)).toEqual([]);
    s.dispose();
  });
});
