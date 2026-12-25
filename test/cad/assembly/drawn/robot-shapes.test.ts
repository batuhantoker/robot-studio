import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { moduleLabel } from '@/app/robots/contact';
import { sessionFromCatalog } from '@/app/robots/load/from-catalog';
import { sessionFromSpec } from '@/app/robots/load/from-spec';
import { sessionFromTwin } from '@/app/robots/load/from-twin';
import { restTwin } from '@/app/robots/load/twin-rest';
import { type RobotSession, pose } from '@/app/robots/session';
import { bodyShapes } from '@/cad/assembly/drawn';
import { moduleOf } from '@/cad/assembly/types';
import { matrixOf } from '@/cad/common/orient';
import { partOf } from '@/cad/common/part';
import type { BodyShape } from '@/core/collision/shape';
import { rng, uniform } from '@/core/math/random/rng';
import { SKIN } from '@/core/mjcf/writer/team';
import { toStudioDict } from '@/core/robot/io/export';
import { parseRobot } from '@/core/robot/schema/parse';
import type { RobotSpec } from '@/core/robot/schema/types';
import { explodeParts } from '@/scene/teardown/explode';
import { fetchFromPack, pack, robots } from '../../../support/pack';
import { planesOf } from '../../../support/planes';
import { allJointsRobot, withEffector } from '../../../support/robots';

const session = (spec: RobotSpec) => sessionFromSpec(spec.name, spec.name, spec);
const studio = (id: string) => parseRobot(JSON.parse(readFileSync(`presets/studio/${id}.json`, 'utf8')));
const shapesOf = ({ assembly }: RobotSession) => bodyShapes(assembly.drawn!, moduleLabel(assembly));

/** How far (m) what is drawn stands out of the shapes in the pose it has now, part by part, where that is more than they may miss. */
function standsOut(s: RobotSession, shapes: BodyShape[], q: number[]): Record<string, number> {
  const { xpos, xquat } = s.collision!.frames(q), next = rng(7), found: Record<string, number> = {};
  const hulls = shapes.map(({ body: b, on, points: p }) => {
    const at = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(xquat[4 * b + 1], xquat[4 * b + 2], xquat[4 * b + 3], xquat[4 * b])).setPosition(xpos[3 * b], xpos[3 * b + 1], xpos[3 * b + 2]);
    if (on) at.multiply(matrixOf(on()));
    return { inside: at.invert(), planes: planesOf(p) };
  });
  const local = new THREE.Vector3();
  const out = (v: THREE.Vector3) => {
    let least = Infinity;
    for (let h = 0; h < hulls.length && least > 0; h++) {
      const { inside, planes } = hulls[h], { x, y, z } = local.copy(v).applyMatrix4(inside);
      let most = -Infinity;
      for (let i = 0; i < planes.length && most < least; i += 4) most = Math.max(most, planes[i] * x + planes[i + 1] * y + planes[i + 2] * z - planes[i + 3]);
      least = Math.min(least, most);
    }
    return least;
  };
  s.assembly.root.updateMatrixWorld(true);
  s.assembly.root.traverseVisible((o) => {
    const mesh = o as THREE.InstancedMesh, part = partOf(o);
    if (!mesh.isMesh || part?.layer === 'kinematic') return;
    const { index, attributes: { position } } = mesh.geometry, tris = (index?.count ?? position.count) / 3, at = new THREE.Matrix4();
    const corners = [0, 1, 2].map(() => new THREE.Vector3());
    for (let n = 0; n < 60; n++) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(n % mesh.count, at);
      const t = 3 * Math.floor(next() * tris), u = next(), v = next() * (1 - u);
      corners.forEach((c, k) => c.fromBufferAttribute(position, index ? index.getX(t + k) : t + k).applyMatrix4(at).applyMatrix4(mesh.matrixWorld));
      const somewhere = corners[0].clone().multiplyScalar(1 - u - v).addScaledVector(corners[1], u).addScaledVector(corners[2], v);
      const by = Math.max(out(corners[0]), out(somewhere)), name = part?.label ?? 'untagged';
      if (by > SKIN) found[name] = Math.max(by, found[name] ?? 0);
    }
  });
  return found;
}

/** The same at home and in some other poses, with the gripper at any opening. */
function* poses(s: RobotSession, shapes: BodyShape[]) {
  const next = rng(3), grips = s.rigs.flatMap((r) => r?.grip ?? []);
  for (let i = 0; i < 3; i++) {
    const q = i ? s.joints.map(({ limits: [lo, hi] }) => uniform(next, Math.max(lo, -3), Math.min(hi, 3))) : s.home;
    grips.forEach((g) => g.set(uniform(next, g.min, g.max)));
    pose(s, q, 0);
    yield standsOut(s, shapes, q);
  }
}

describe('the shapes of a robot cover all that is drawn of it, in any pose', () => {
  it.each([
    ['an arm with a gripper', () => studio('ur5e')],
    ['one with three fingers', () => withEffector('three_finger')],
    ['one with every kind of joint', allJointsRobot],
    ['a base on mecanum wheels', () => studio('youbot')],
  ])('%s', async (_, spec) => {
    const s = await session(spec()), shapes = shapesOf(s);
    for (const out of poses(s, shapes)) expect(out).toEqual({});
    s.dispose();
  });

  it('but for a cable that re-forms with every pose', async () => {
    const s = await session(studio('scara')), shapes = shapesOf(s);
    for (const out of poses(s, shapes)) expect(Object.keys(out)).toEqual(['Cable conduit']);
    s.dispose();
  });
});

describe('the shapes of an arm with a gripper', () => {
  it('have the names its contacts have', async () => {
    const s = await session(withEffector('parallel')), names = new Set(shapesOf(s).map((x) => x.part));
    expect(names).toContain('Parallel gripper');
    for (const name of names) expect(s.assembly.modules.map((m) => m.label)).toContain(name);
    s.dispose();
  });

  it('are the same however it is shown', async () => {
    const s = await session(withEffector('parallel')), { root, drawn } = s.assembly, before = shapesOf(s), jaws = drawn!.flatMap((p) => p.on ?? []), closed = jaws.map((on) => on());
    pose(s, s.home, 1);
    explodeParts(root, 1, null, moduleOf);
    root.traverse((o) => {
      // Isolating hides parts, and a section swaps their meshes.
      if (partOf(o)) Object.assign(o, { visible: false, geometry: new THREE.BufferGeometry() });
    });
    expect(jaws.length).toBeGreaterThan(0);
    expect(jaws.map((on) => on())).toEqual(closed);
    expect(shapesOf(s).map(({ points }) => points)).toEqual(before.map(({ points }) => points));
    s.dispose();
  });
});

describe.skipIf(!pack)('the shapes of an imported robot cover all that is drawn of it', () => {
  const entry = (id: string) => robots.find((r) => r.id === id)!;
  beforeAll(fetchFromPack);

  it.each([['ur5e', 'parallel'], ['franka_panda', null], ['armor-cassie', null]] as const)('%s, tool: %s', async (id, tool) => {
    const s = await sessionFromCatalog(entry(id), undefined, tool), shapes = shapesOf(s), bodies = new Set(shapes.map((x) => x.body));
    for (const out of poses(s, shapes)) expect(out).toEqual({});
    for (const { part, body } of shapes) expect(part).toBe(part === 'Parallel gripper' ? part : s.assembly.modules.find((m) => m.id === `body:${s.handle.name(1, body)}`)?.label ?? 'base');
    expect(bodies.size).toBeGreaterThan(6);
    s.dispose();
  });

  it('a twin with a longer link, and a tool on it', async () => {
    const bare = await sessionFromCatalog(entry('ur5e'), undefined, null), { spec } = restTwin(bare.limbs[0].chain, 'twin'), raw = toStudioDict(spec) as { links: { offset: number[] }[] };
    raw.links[1].offset = raw.links[1].offset.map((v) => 1.15 * v);
    const s = await sessionFromTwin('twin', parseRobot({ ...raw, effector: 'parallel' }), { catalogId: 'ur5e', chainIndex: 0 }, entry('ur5e')), shapes = shapesOf(s);
    for (const out of poses(s, shapes)) expect(out).toEqual({});
    expect(shapes.map((x) => x.part)).toContain('Parallel gripper');
    [bare, s].forEach((x) => x.dispose());
  });
});
