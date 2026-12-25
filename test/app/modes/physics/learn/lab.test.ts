/** What the control lab says of a robot built from parts: whose motor limits are guessed, which fader is which joint, whose best gains are kept. */
import { expect, it, vi } from 'vitest';
import type { Scope } from '@/app/modes/physics/learn/groups';
import { ControlLab } from '@/app/modes/physics/learn/lab';
import type { LabHooks } from '@/app/modes/physics/learn/practice';
import type { RunStats } from '@/core/control/score';
import { standRig } from '@/physics/control/rig';
import { built } from '../../../../support/built';
import { pack } from '../../../../support/pack';

const kept = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });

it.skipIf(!pack)('tells an arm that states its motor limits from wheels that don’t, and names its joints as the arm does', async () => {
  const s = await built('armor-husky', 'ur5e', 'parallel'), rig = standRig(s);
  const labOf = (focus: number, scope: Scope = 'limb') => Object.assign(new ControlLab(s, rig, () => focus, {} as LabHooks), { scope });
  const arm = labOf(s.defaultFocus), wheel = labOf(0), robot = labOf(s.defaultFocus, 'robot');
  expect([arm, wheel, robot].map((lab) => lab.estimatedLimits)).toEqual([null, 'all', 'some']);
  const joints = ['shoulder_pan', 'shoulder_lift', 'elbow', 'wrist_1', 'wrist_2', 'wrist_3'];
  expect(arm.groups().map((g) => g.label)).toEqual(joints);
  expect(robot.groups().map((g) => g.label)).toEqual(['wheel', ...joints]);
  s.dispose();
});

it.skipIf(!pack)('does not offer the gains of one arm to another that took its place', async () => {
  const labOf = async (arm: string) => {
    const s = await built('armor-husky', arm, 'parallel');
    return new ControlLab(s, standRig(s), () => s.defaultFocus, { onGains() {} } as unknown as LabHooks);
  };
  // Both name their joints joint_a1 to joint_a6.
  const small = await labOf('armor-kuka-kr3'), big = await labOf('armor-kuka-kr16');
  small.record({ score: 97 } as RunStats);
  expect(big.attempts.saved()).toBeNull();
  big.record({ score: 60 } as RunStats);
  expect([small, big].map((lab) => lab.attempts.saved()?.score)).toEqual([97, 60]);
});
