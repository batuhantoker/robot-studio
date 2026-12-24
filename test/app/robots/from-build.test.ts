/** A base and an arm from the library as one robot: how it stands, its colours, its tool, and what it may touch. */
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { bodyFor } from '@/app/robots/body';
import type { Catalog } from '@/app/robots/catalog';
import { sessionFromBuild } from '@/app/robots/from-build';
import { sessionFromCatalog } from '@/app/robots/from-catalog';
import { type RobotSession, pose, syncModel } from '@/app/robots/session';
import { ARM } from '@/cad/assembly/mjcf/attach';
import decks from '@/core/build/parts/decks.json';
import type { RobotBuild } from '@/core/build/recipe';
import { eachContact } from '@/physics/collision/contacts';
import { OBJ, arrays, state } from '@/physics/runtime/arrays';
import { fetchFromPack, pack, robots } from '../../support/pack';

const catalog = { robots } as Catalog;
const HERE = { x: 0, y: 0, yaw: 0 };
const open = (base: string, arm: string, tool: RobotBuild['tool'] = null, at = HERE) => sessionFromBuild('mine:x', 'Test', { base, arm, tool, at, load: 1 }, catalog);
const alone = (id: string) => sessionFromCatalog(robots.find((r) => r.id === id)!, undefined, null);

/** Poses spread over the joints' ranges, the same every time. */
const poses = (s: RobotSession, count: number) => Array.from({ length: count }, (_, n) =>
  s.joints.map(({ limits: [lo, hi] }, k) => lo + (hi - lo) * (((n + 1) * (k + 2) * 0.6180339887) % 1)));

const looks = (s: RobotSession, own: (name: string) => string | null) => {
  const out: string[] = [];
  for (const body of s.assembly.root.children) {
    for (const o of body.children as THREE.Mesh[]) {
      const name = own(String(body.userData.module).replace('body:', ''));
      if (o.isMesh && name) out.push(`${name} ${o.name} ${(o.material as THREE.MeshPhysicalMaterial).color.getHexString()} ${o.geometry.attributes.normal.count}`);
    }
  }
  return out.sort();
};

describe.skipIf(!pack)('a robot built from the library', () => {
  beforeAll(fetchFromPack);

  it.each([
    ['armor-husky', 'ur5e', 'parallel'], ['armor-husky', 'franka_panda', null], ['armor-husky', 'armor-kinova-gen3', 'suction'], ['armor-unitree-b2', 'armor-unitree-z1', 'parallel'],
  ] as const)('%s with %s is one robot that opens on its arm', async (base, arm, tool) => {
    const s = await open(base, arm, tool), { parts } = bodyFor(s);
    for (const q of [s.home, ...poses(s, 5)]) expect(pose(s, q, 0).agreement).toBeLessThan(1e-9);
    expect(parts.filter((p) => p.kind === 'arm').map((p) => p.label)).toEqual(['Arm']);
    expect(s.limbs[s.defaultFocus].role).toBe('arm');
    expect(s.rigs[s.defaultFocus]?.grip).toBeTruthy();
    expect([s.fitted, s.grips]).toEqual([tool, true]);
    s.dispose();
  });

  it('stands where its base stands, and keeps the colours, ranges and motors of both', async () => {
    const [s, base, arm] = [await open('armor-husky', 'ur5e'), await alone('armor-husky'), await alone('ur5e')];
    const joints = (x: RobotSession) => x.joints.map((j, k) => [j.name.replace(ARM, ''), j.limits, x.torqueLimits[k], x.home[k]]);
    expect(s.assembly.floorZ).toBeCloseTo(base.assembly.floorZ, 9);
    expect(joints(s)).toEqual([...joints(base), ...joints(arm)]);
    expect(looks(s, (n) => (n.startsWith(ARM) ? n.slice(ARM.length) : null))).toEqual(looks(arm, (n) => n));
    expect(looks(s, (n) => (n.startsWith(ARM) ? null : n))).toEqual(looks(base, (n) => n));
    [s, base, arm].forEach((x) => x.dispose());
  });

  it.each(Object.keys(decks))('%s stands on its wheels or legs with an arm as it does without', async (id) => {
    const [s, base, arm] = [await open(id, 'ur5e'), await alone(id), await alone('ur5e')];
    const stand = (x: RobotSession) => Object.fromEntries(x.joints.map((j, k) => [j.name.replace(ARM, ''), x.home[k]]));
    expect(stand(s)).toEqual({ ...stand(base), ...stand(arm) });
    expect(s.assembly.floorZ).toBeCloseTo(base.assembly.floorZ, 9);
    [s, base, arm].forEach((x) => x.dispose());
  });

  it('stands on a plate of its own colour where the base has only rails', async () => {
    const [s, base] = [await open('armor-yuhesen-fr-mini', 'armor-kinova-gen3'), await alone('armor-yuhesen-fr-mini')];
    const coats = (x: RobotSession) => looks(x, (n) => (n.startsWith(ARM) ? null : n));
    const own = coats(base), extra = coats(s).filter((c) => !own.includes(c)), paint = new Set(own.map((c) => c.split(' ').at(-2)));
    expect(extra.length).toBeGreaterThan(0);
    for (const c of extra) expect(c).toMatch(/^mount_plate /);
    expect(extra.some((c) => !paint.has(c.split(' ').at(-2)))).toBe(true);
    expect(s.assembly.floorZ).toBeCloseTo(base.assembly.floorZ, 9);
    [s, base].forEach((x) => x.dispose());
  });

  it('starts clear of its base, and is stopped by it and by the floor', async () => {
    const s = await open('armor-husky', 'ur5e', 'parallel'), said = new Set<string>();
    syncModel(s, s.home);
    const body = (g: number) => s.handle.name(OBJ.body, arrays(s.handle.model).geom_bodyid[g]);
    eachContact(s.handle.data, (a, b) => expect([body(a), body(b)].filter((n) => n.startsWith(ARM))).not.toHaveLength(1));
    for (const q of poses(s, 200)) {
      const hit = s.collision!.hit(q);
      if (hit) said.add([hit.a, hit.b].sort().join(' and '));
    }
    expect([...said]).toContain('Parallel gripper and top_plate_link');
    // The arm can dig into the floor; the wheels stand on it.
    expect([...said].filter((t) => t.endsWith('floor')).map((t) => t.startsWith(ARM) || t.startsWith('Parallel'))).toContain(true);
    expect([...said].filter((t) => /wheel.*floor/.test(t))).toEqual([]);
    s.dispose();
  });

  it.each([
    ['armor-unitree-b2', 'armor-kawasaki-bxp135x', 'parallel', 'lidar_link'], ['armor-anymal', 'unitree_z1', null, 'inspection_payload_pan'],
  ] as const)('on %s, %s starts turned away from what its own home would touch', async (base, id, tool, part) => {
    const [s, arm] = [await open(base, id, tool), await alone(id)], own = (x: RobotSession) => x.joints.flatMap((j, k) => (j.name.replace(ARM, '') === 'joint1' ? [x.home[k]] : []))[0];
    expect(own(s)).not.toBeCloseTo(own(arm), 3);
    syncModel(s, s.home);
    const body = (g: number) => s.handle.name(OBJ.body, arrays(s.handle.model).geom_bodyid[g]);
    eachContact(s.handle.data, (a, b) => expect([body(a), body(b)].filter((n) => n.startsWith(ARM))).not.toHaveLength(1));
    const said = poses(s, 200).map((q) => s.collision!.hit(q)).flatMap((c) => (c ? [c.a, c.b] : []));
    expect(said).toContain(part);
    [s, arm].forEach((x) => x.dispose());
  });

  it('turns with the way it is mounted', async () => {
    const [ahead, turned] = [await open('armor-husky', 'ur5e'), await open('armor-husky', 'ur5e', null, { x: 0.1, y: 0.05, yaw: Math.PI / 2 })];
    const tip = (s: RobotSession) => pose(s, s.home, 0).frames && s.mujocoTips()[s.defaultFocus];
    const foot = (s: RobotSession) => { const b = s.handle.id(OBJ.body, `${ARM}base`), d = state(s.handle.data); return [d.xpos[3 * b], d.xpos[3 * b + 1]]; };
    const [t0, t1] = [tip(ahead), tip(turned)], [f0, f1] = [foot(ahead), foot(turned)];
    expect(f1[0] - f0[0]).toBeCloseTo(0.1, 9);
    expect(f1[1] - f0[1]).toBeCloseTo(0.05, 9);
    expect(t1[0] - f1[0]).toBeCloseTo(-(t0[1] - f0[1]), 9);
    expect(t1[1] - f1[1]).toBeCloseTo(t0[0] - f0[0], 9);
    [ahead, turned].forEach((s) => s.dispose());
  });

  it('comes off its base in the exploded view', async () => {
    const s = await open('armor-husky', 'ur5e'), at = (name: string) => s.assembly.root.children.find((g) => g.userData.module === `body:${name}`)!.position.z;
    pose(s, s.home, 0);
    const [foot, deck] = [at(`${ARM}base`), at('top_plate_link')];
    pose(s, s.home, 1);
    expect(at(`${ARM}base`) - foot).toBeGreaterThan(0.05);
    expect(at('top_plate_link')).toBeCloseTo(deck, 9);
    s.dispose();
  });

  it('drives a gripper that came with the arm', async () => {
    const s = await open('armor-husky', 'franka_panda'), { grip, fingers } = s.rigs[s.defaultFocus]!;
    grip!.set(0.05);
    expect(fingers!.map((f) => s.rest[f.adr])).toEqual([0.025, 0.025]);
    expect(fingers![0].adr).toBe(arrays(s.handle.model).jnt_qposadr[s.handle.id(OBJ.joint, `${ARM}finger_joint1`)]);
    s.dispose();
  });

  it('says which part is missing', async () => {
    await expect(open('armor-husky', 'nope')).rejects.toThrow(/^its arm isn’t in the library any more\.$/);
    await expect(open('nope', 'ur5e')).rejects.toThrow(/^its base isn’t in the library any more\.$/);
  });

  it('blames no part when the whole list is missing', async () => {
    await expect(sessionFromBuild('mine:x', 'Test', { base: 'armor-husky', arm: 'ur5e', tool: null, at: HERE, load: 1 }, null)).rejects.toThrow('the list of robots didn’t load');
  });
});
