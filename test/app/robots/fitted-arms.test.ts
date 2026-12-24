/** Catalog arms wearing a tool: where it sits, what it replaces, and that its fingers stay in range. */
import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { CatalogRobot } from '@/app/robots/catalog';
import { sessionFromCatalog } from '@/app/robots/from-catalog';
import { type RobotSession, pose } from '@/app/robots/session';
import { armFit } from '@/cad/assembly/mjcf/mounts';
import { fixedTool, ownTool } from '@/cad/assembly/mjcf/own-tools';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { limbQ } from '@/core/chain/limbs/types';
import { type Quat, applyTransform, quatToMat } from '@/core/math/linear/transform';
import { type Vec3, cross, dot, norm, sub } from '@/core/math/linear/vec';
import type { EffectorKind } from '@/core/robot/schema/types';
import { readGeoms, visibleGeom } from '@/physics/extract/geoms';
import { OBJ, arrays, state } from '@/physics/runtime/arrays';

// public/robots is fetched locally, never committed, so these only run where the pack is.
const ROOT = 'public/robots/';
const pack = existsSync(`${ROOT}index.json`);

describe.skipIf(!pack)('catalog arms and their tools', () => {
  const robots: CatalogRobot[] = pack ? JSON.parse(readFileSync(`${ROOT}index.json`, 'utf8')).robots : [];
  const open = (id: string, kind: EffectorKind | null) => sessionFromCatalog(robots.find((r) => r.id === id)!, undefined, kind);

  beforeAll(() => {
    globalThis.fetch = (async (u: string) => new Response(readFileSync(ROOT + String(u).replace(/^.*?robots\//, '')))) as typeof fetch;
  });

  it('knows every arm: a mount, its own gripper, or a tool that stays', () => {
    const arms = robots.filter((r) => !r.prosthesis && (r.category ?? 'arm') === 'arm');
    expect(arms.filter((r) => !armFit(r.id) && !ownTool(r.id) && !fixedTool(r.id)).map((r) => r.id)).toEqual([]);
  });

  it.each(['ur5e', 'armor-abb-irb6640', 'armor-fanuc-crx10ia', 'armor-kuka-kr16', 'armor-mitsubishi-rh6frh5520', 'armor-dobot-cr5'])('%s: the tool runs along the last joint, on its axis, leaving the wrist', async (id) => {
    const s = await open(id, 'spindle');
    const { limb } = armFit(id)!.mounts[0];
    const l = s.limbs[limb], f = chainFrames(l.chain, limbQ(l, s.home));
    const last = f.axes.length - 1, a = f.axes[last], R = f.tip.R, z = [R[2], R[5], R[8]] as Vec3;
    expect(Math.abs(dot(a, z))).toBeCloseTo(1, 6);
    const rel = sub(f.tip.p, f.origins[last]);
    expect(norm(cross(a, rel))).toBeLessThan(1e-5);
    expect(dot(rel, z)).toBeGreaterThan(0);
    s.dispose();
  });

  it.each(['armor-doosan-m1013', 'armor-epson-gx8-c452s', 'armor-jaka-c', 'armor-kawasaki-rs007l', 'armor-unitree-z1'])('%s: without a tool its point is the flange, where a tool would start', async (id) => {
    const s = await open(id, null), { body, pos } = armFit(id)!.mounts[0], b = s.handle.id(OBJ.body, body);
    expect(pose(s, s.home, 0).agreement).toBeLessThan(1e-9);
    const d = state(s.handle.data), R = quatToMat([0, 1, 2, 3].map((k) => d.xquat[4 * b + k]) as Quat);
    const flange = applyTransform({ R, p: [d.xpos[3 * b], d.xpos[3 * b + 1], d.xpos[3 * b + 2]] }, pos);
    expect(norm(sub(s.mujocoTips()[0], flange))).toBeLessThan(1e-9);
    s.dispose();
  });

  it('gives each arm of a pair its own tool', async () => {
    const s = await open('armor-abb-yumi', 'parallel');
    expect(s.rigs.filter(Boolean)).toHaveLength(2);
    s.dispose();
  });

  it('opens every own gripper inside its joints’ ranges, on each arm', async () => {
    for (const id of ['franka_panda', 'armor-franka', 'trossen_vx300s', 'aloha', 'armor-agilex-piper', 'armor-openarm', 'google_robot', 'unitree_z1', 'so101',
      'armor-hello-robot-stretch-3', 'armor-nori-a3', 'armor-reachy2', 'armor-unitree-r1d', 'armor-star1', 'armor-unitree-h2-plus']) {
      const s = await open(id, null);
      const a = arrays(s.handle.model);
      const own = ownTool(id)!;
      for (const m of own.mounts) {
        for (const f of m.fingers) {
          const j = s.handle.id(OBJ.joint, f.joint);
          // An unlimited joint reads as an empty range.
          const [lo, hi] = a.jnt_limited[j] ? [a.jnt_range[2 * j], a.jnt_range[2 * j + 1]] : [-Infinity, Infinity];
          const hold = f.shut + f.per * 0.75 * own.size;
          expect(hold, `${id} ${f.joint}`).toBeGreaterThanOrEqual(lo - 1e-9);
          expect(hold, `${id} ${f.joint}`).toBeLessThanOrEqual(hi + 1e-9);
        }
      }
      s.dispose();
    }
  });

  it('a fitted tool replaces the hand: not drawn, no longer colliding, back when the tool comes off', async () => {
    const drawn = (x: RobotSession) => readGeoms(x.handle).filter((g) => visibleGeom(g) && /hand_link/.test(x.handle.name(OBJ.body, g.body)));
    const solid = (x: RobotSession) => readGeoms(x.handle).filter((g) => /hand_link/.test(x.handle.name(OBJ.body, g.body)) && arrays(x.handle.model).geom_contype[g.id]);
    const bare = await open('armor-deeprobotics-dr02', null);
    expect(drawn(bare).length).toBeGreaterThan(0);
    expect(solid(bare).length).toBeGreaterThan(0);
    bare.dispose();
    const s = await open('armor-deeprobotics-dr02', 'parallel');
    expect(drawn(s)).toHaveLength(0);
    expect(solid(s)).toHaveLength(0);
    s.dispose();
  });

  it('opens on the limb with the tool, so the readout sits on the working end', async () => {
    const s = await open('armor-mr3-mini', 'parallel');
    expect(s.rigs[s.defaultFocus]).not.toBeNull();
    s.dispose();
  });

  it('a tool leaves the floor where the bare arm stood', async () => {
    const [bare, fitted] = [await open('armor-ur5e', null), await open('armor-ur5e', 'spindle')];
    expect(fitted.assembly.floorZ).toBeCloseTo(bare.assembly.floorZ, 9);
    bare.dispose();
    fitted.dispose();
  });
});
