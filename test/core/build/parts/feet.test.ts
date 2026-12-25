/** How the arms stand and how far they get: the table makes sense, and arms of three kinds really get where it says. */
import { beforeAll, describe, expect, it } from 'vitest';
import { sessionFromCatalog } from '@/app/robots/load/from-catalog';
import { type RobotSession, pose, syncModel } from '@/app/robots/session';
import { armFit } from '@/cad/assembly/mjcf/mounts';
import { ownTool } from '@/cad/assembly/mjcf/own-tools';
import { lowestSolidZ } from '@/cad/common/lowest';
import feet from '@/core/build/parts/feet.json';
import type { Foot } from '@/core/build/parts/types';
import { type Quat, type Transform, applyTransform, compose, invert, quatToMat } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import { OBJ, state } from '@/physics/runtime/arrays';
import { fetchFromPack, pack, robots } from '../../../support/pack';

const FEET = feet as unknown as Record<string, Foot>;
/** Pairs of arms, one that hangs in a frame of its own, and one with wheels of its own. */
const NO_PART = ['aloha', 'armor-abb-yumi', 'armor-epson-rs4-c351s', 'armor-jaka-k1', 'armor-kawasaki-duaro2', 'armor-openarm', 'google_robot'];
/** Joint values the search found: stretched out level, stretched up, and pointing down at one height of the table. */
const REACHED: [id: string, level: number[], up: number[], height: number, down: number[]][] = [
  ['ur5e', [-1.733, 0, 0, -2.337, -1.339, 0], [0, -1.571, 0, -2.351, -1.571, 0], -0.75, [-2.193, 1.463, 0.001, -3.026, -1.57, 0]],
  ['franka_panda', [0.023, 1.316, -0.092, -0.467, 0, 2.972, -1.241], [0, -0.255, 0, -0.467, 0, 2.972, -1.241], -0.4, [0, 1.763, 0, -1.26, 0, 3.021, 2.37]],
  ['armor-epson-gx8-c452s', [1.571, 0, 0, 0], [0, 0, 0, 0], 0.1, [1.571, 0, -0.199, 0]],
];
/** The maker's reach, and how far the flange is from the wrist's centre if it measures to that (mm). */
const STATED: [id: string, reach: number, flange: number][] = [
  ['armor-fanuc-crx20ia-l', 1418, 0],
  ['armor-fanuc-crx30ia', 1889, 0],
  ['armor-fanuc-p350ia', 2606, 175],
  ['armor-kuka-kr8-arc', 1441, 80],
];

/** Where the arm balances, ahead of its foot and to the left. */
function balance(s: RobotSession, foot: Foot, q: number[]): number[] {
  syncModel(s, q);
  const [x, y, z] = state(s.handle.data).subtree_com;
  return applyTransform(invert({ R: quatToMat(foot.quat), p: foot.pos }), [x, y, z]).slice(0, 2);
}

/** The flange, or the point between an arm's own jaws, from its foot: as MuJoCo has it. */
function flange(s: RobotSession, foot: Foot, q: number[]): Transform {
  const mount = (ownTool(s.id) ?? armFit(s.id))!.mounts[0], b = s.handle.id(OBJ.body, mount.body);
  syncModel(s, q);
  const { xpos, xquat } = state(s.handle.data), from = (a: ArrayLike<number>, n: number) => Array.from({ length: n }, (_, k) => a[n * b + k]);
  const body: Transform = { R: quatToMat(from(xquat, 4) as Quat), p: from(xpos, 3) as Vec3 };
  return compose(invert({ R: quatToMat(foot.quat), p: foot.pos }), compose(body, { R: quatToMat(mount.quat), p: mount.pos }));
}

/** Poses spread over the joints' ranges, the same every time. */
const poses = (s: RobotSession, count: number) => Array.from({ length: count }, (_, n) =>
  s.joints.map(({ limits: [lo, hi] }, k) => lo + (hi - lo) * (((n + 1) * Math.sqrt([2, 3, 5, 7, 11, 13, 17][k])) % 1)));

describe('how the arms stand and reach', () => {
  it('stands every arm upright on a foot of some width', () => {
    for (const [id, f] of Object.entries(FEET)) {
      const [w, x, y, z] = f.quat;
      expect(Math.hypot(w, z), id).toBeCloseTo(1, 4);
      expect([Math.abs(x), Math.abs(y)], id).toEqual([0, 0]);
      expect(Math.min(f.radius, f.shoulder), id).toBeGreaterThan(0.03);
    }
  });

  it.each(STATED)('%s reaches what its maker states, from a foot at zero', (id, reach, flange) => {
    expect(Math.abs(1000 * FEET[id].reach - reach - flange)).toBeLessThan(10);
    expect(FEET[id].pos).toEqual([0, 0, 0]);
  });

  it('has the casting pull less than the whole arm, and the arm face ahead within its turn', () => {
    for (const [id, { lean, cast, turns }] of Object.entries(FEET)) {
      expect(Math.hypot(...cast), id).toBeLessThan(0.25 * lean);
      if (turns) expect(turns[0] < -1 && turns[1] > 1 && turns[1] - turns[0] < 2 * Math.PI, id).toBe(true);
    }
  });

  it('keeps the balance point, and the tool pointing down, within reach', () => {
    for (const [id, { reach, lean, top, down }] of Object.entries(FEET)) {
      const heights = down.map(([h]) => h), steps = heights.slice(1).map((h, i) => h - heights[i]), step = steps[1];
      expect(lean, id).toBeGreaterThan(0);
      expect(lean, id).toBeLessThan(reach);
      expect(down.length, id).toBeGreaterThanOrEqual(8);
      expect(down.length, id).toBeLessThanOrEqual(18);
      // The first and last are where the arm stops, between two steps.
      steps.forEach((d, i) => (i && i < steps.length - 1 ? expect(d, id).toBeCloseTo(step, 6) : expect(d > 0 && d < step + 1e-6, id).toBe(true)));
      expect(Math.max(...heights), id).toBeLessThanOrEqual(top);
      for (const [h, out] of down) expect(out > 0 && out < reach + 2e-3, `${id} at ${h}`).toBe(true);
    }
  });
});

describe.skipIf(!pack)('the arms themselves', () => {
  beforeAll(fetchFromPack);

  it('leaves out no single arm of the library', () => {
    expect(robots.filter((r) => (r.category ?? 'arm') === 'arm' && !FEET[r.id] && !NO_PART.includes(r.id)).map((r) => r.id)).toEqual([]);
  });

  it.each(REACHED)('%s stands on its lowest point, faces ahead, and gets as far as the table says', async (id, level, up, height, down) => {
    const s = await sessionFromCatalog(robots.find((r) => r.id === id)!, undefined, null), foot = FEET[id];
    pose(s, s.home, 0);
    expect(lowestSolidZ(s.assembly.root.children[s.handle.id(OBJ.body, foot.body)])).toBeCloseTo(foot.pos[2], 3);
    expect(flange(s, foot, s.joints.map((j, k) => foot.home?.[j.name] ?? s.home[k])).p[0]).toBeGreaterThan(0.3 * foot.reach);

    const [far, high, low] = [level, up, down].map((q) => flange(s, foot, q)), row = foot.down.find(([h]) => h === height)!;
    expect(Math.hypot(far.p[0], far.p[1])).toBeCloseTo(foot.reach, 2);
    expect(high.p[2]).toBeCloseTo(foot.top, 2);
    expect([Math.abs(low.p[0] - row[1]), Math.abs(low.p[2] - height)].map((off) => off < 2e-3)).toEqual([true, true]);
    expect(low.R[8]).toBeLessThan(-Math.cos(Math.PI / 60));

    // It never points up, or it does; and joint 1 at its stops turns it as far as the table says.
    expect(high.R[8] < 0).toBe(!!foot.hangs);
    const [least, most] = s.joints[0].limits, ends = [least, most].map((v) => flange(s, foot, [v, ...level.slice(1)]).p).map(([x, y]) => Math.atan2(y, x));
    if (most - least < 2 * Math.PI) ends.forEach((v, k) => expect(foot.turns![k]).toBeCloseTo(v, 2));
    else expect(foot.turns).toBeUndefined();
    // Half a turn apart, all but the casting cancels out.
    const [there, back] = [0, Math.PI].map((turn) => balance(s, foot, [level[0] + turn, ...level.slice(1)]));
    foot.cast.forEach((v, k) => expect(Math.abs((there[k] + back[k]) / 2 - v)).toBeLessThan(1e-3));

    const anywhere = poses(s, 2000).map((q) => flange(s, foot, q).p);
    expect(Math.max(...anywhere.map(([x, y]) => Math.hypot(x, y)))).toBeLessThan(foot.reach + 1e-3);
    expect(Math.max(...anywhere.map(([, , z]) => z))).toBeLessThan(foot.top + 1e-3);
    s.dispose();
  });
});
