/** The arm of a built robot as a search takes it, against what MuJoCo makes of the same poses. */
import { describe, expect, it } from 'vitest';
import { armOnBase } from '@/app/robots/reach/arm-on-base';
import { type RobotSession, syncModel } from '@/app/robots/session';
import type { Standing } from '@/core/build/search/reach';
import { Pointing } from '@/core/build/search/ways';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { limbQ } from '@/core/chain/limbs/types';
import { rng, uniform } from '@/core/math/random/rng';
import { FLOOR } from '@/physics/collision/checker';
import { type Parts, built } from '../../../support/built';
import { pack } from '../../../support/pack';

const open = async (...parts: Parts) => {
  const s = await built(...parts);
  return { s, on: armOnBase(s, parts[1], 0.9)! };
};
const tipOf = ({ arm: { limb } }: Standing, q: number[]) => chainFrames(limb.chain, limbQ(limb, q)).tip;
/** How far MuJoCo has the tool's end from there (m). */
const off = (s: RobotSession, on: Standing, q: number[]) => {
  syncModel(s, q);
  return Math.hypot(...s.mujocoTips()[s.defaultFocus].map((v, k) => v - tipOf(on, q).p[k]));
};
const anyhow = (s: RobotSession, on: Standing, n: number, seed = 4) => {
  const next = rng(seed);
  return Array.from({ length: n }, () => s.home.map((v, k) => (on.arm.limb.index.includes(k) ? uniform(next, ...s.joints[k].limits) : v)));
};
/** What touches at a pose, by name. */
const touching = (s: RobotSession, q: number[]) => {
  const pairs: string[][] = [];
  s.collision!.eachTouch(q, (...pair) => (pairs.push(pair.map((g) => (g === FLOOR ? 'floor' : s.collision!.opts.label(g)))), false));
  return pairs;
};
const ofArm = (part: string) => part.startsWith('arm_') || part === 'Parallel gripper';

describe.skipIf(!pack)('the arm of a built robot', () => {
  it('ends where its tool does', async () => {
    const { s, on } = await open('armor-husky', 'ur5e', 'parallel');
    expect(Math.max(...anyhow(s, on, 10).map((q) => off(s, on, q)))).toBeLessThan(1e-4);
    expect(on.floor).toBe(s.assembly.floorZ);
  });

  // The KR 16's last link is turned another way than its flange looks.
  it.each(['armor-kuka-kr16', 'armor-kinova-gen3', 'ur5e'])('looks out of the flange where %s has no tool', async (arm) => {
    const bare = await open('armor-tadeo-ecar', arm, null), tooled = await open('armor-tadeo-ecar', arm, 'parallel');
    const q = tooled.s.home, a = tipOf(bare.on, q), out = tipOf(tooled.on, q).p.map((v, k) => v - a.p[k]), length = Math.hypot(...out);
    expect(length).toBeGreaterThan(0.05);
    expect(out.map((v) => v / length)).toEqual([2, 5, 8].map((k) => expect.closeTo(a.R[k], 3)));
  });

  it('moves a linkage with the joint that drives it', async () => {
    const { s, on } = await open('armor-husky', 'armor-mr3-mini', 'parallel'), names = s.joints.map((j) => j.name);
    const bend: Record<string, number> = { arm_joint_1: 0.4, arm_joint_2: 0.3, arm_link_4_aux_joint: -0.3, arm_joint_3: 0.5, arm_link_4_joint: -0.5 };
    expect(off(s, on, names.map((name, i) => bend[name] ?? s.home[i]))).toBeLessThan(1e-4);
    expect(on.arm.limb.index).not.toContain(names.indexOf('arm_link_4_joint'));
    // Left behind in the pose, the rods follow all the same.
    const q = names.map((name, i) => (name.includes('link_4') ? s.home[i] : bend[name] ?? s.home[i])), z = tipOf(on, q).p[2];
    expect(on.stops(q)).toBeNull();
    expect(z).toBeGreaterThan(0.4);
  });

  it('tells its base from its own foot, and both from itself and the floor', async () => {
    const { s, on } = await open('armor-tadeo-ecar', 'armor-kuka-kr6', 'parallel'), seen = new Set<string>();
    for (const q of anyhow(s, on, 400)) {
      const by = on.stops(q), pairs = touching(s, q);
      seen.add(String(by));
      expect(by === null).toBe(pairs.length === 0);
      if (by === 'base') expect(pairs.every((p) => p.some((x) => !ofArm(x) && x !== 'floor'))).toBe(true);
      if (by === 'foot') expect(pairs.some((p) => p.includes('arm_base_link'))).toBe(true);
      if (by === 'arm') expect(pairs.some((p) => !p.includes('arm_base_link') && p.every((x) => ofArm(x) || x === 'floor'))).toBe(true);
    }
    expect([...seen].sort()).toEqual(['arm', 'base', 'foot', 'null']);
  });

  it('lets a bare wrist down on the floor, but not a tool', async () => {
    const low = async (tool: Parts[2]) => {
      const { s, on } = await open('armor-husky', 'armor-abb-crb15000', tool), { q } = new Pointing(on.arm, on.floor + 0.01).at(0.7, s.home)!;
      return { by: on.stops(q.map((v, i) => (i === on.arm.limb.index[1] ? v + 0.05 : v))), floor: touching(s, q.map((v, i) => (i === on.arm.limb.index[1] ? v + 0.05 : v))).some((p) => p.includes('floor')) };
    };
    expect(await low(null)).toEqual({ by: null, floor: true });
    expect(await low('parallel')).toEqual({ by: 'arm', floor: true });
  });

  it('knows how far the jaws of its own gripper go past its tool point', async () => {
    const dip = async (...parts: Parts) => {
      const { s, on } = await open(...parts);
      return on.dip(new Pointing(on.arm, on.floor + 0.3).at(0.4, s.home)!.q);
    };
    expect(await dip('armor-husky', 'unitree_z1', null)).toBeCloseTo(0.018, 2);
    expect(await dip('armor-husky', 'ur5e', 'parallel')).toBeLessThan(0.001);
    expect(await dip('armor-husky', 'ur5e', null)).toBe(0);
  });
});
