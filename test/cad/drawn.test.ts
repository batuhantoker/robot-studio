import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';
import { beforeAll, describe, expect, it } from 'vitest';
import type { CatalogRobot } from '@/app/robots/catalog';
import { moduleLabel } from '@/app/robots/contact';
import { sessionFromCatalog } from '@/app/robots/from-catalog';
import { sessionFromSpec } from '@/app/robots/from-spec';
import { sessionFromTwin } from '@/app/robots/from-twin';
import { type RobotSession, pose } from '@/app/robots/session';
import { restTwin } from '@/app/robots/twin-rest';
import { bodyShapes, drawnParts } from '@/cad/assembly/drawn';
import { moduleOf } from '@/cad/assembly/types';
import { matrixOf } from '@/cad/common/orient';
import { type Layer, partOf, tag } from '@/cad/common/part';
import { swept } from '@/cad/parts/wheels/swept';
import type { BodyShape } from '@/core/collision/shape';
import { rng, uniform } from '@/core/math/random/rng';
import { SKIN } from '@/core/mjcf/writer/team';
import { toStudioDict } from '@/core/robot/io/export';
import { parseRobot } from '@/core/robot/schema/parse';
import type { RobotSpec } from '@/core/robot/schema/types';
import { explodeParts } from '@/scene/teardown/explode';
import { allJointsRobot, withEffector } from '../support/robots';

const session = (spec: RobotSpec) => sessionFromSpec(spec.name, spec.name, spec);
const studio = (id: string) => parseRobot(JSON.parse(readFileSync(`presets/studio/${id}.json`, 'utf8')));
const shapesOf = ({ assembly }: RobotSession) => bodyShapes(assembly.drawn!, moduleLabel(assembly));

const box = (size: number, layer: Layer = 'structure') => tag(new THREE.Mesh(new THREE.BoxGeometry(size, size, size)), { label: 'Box', layer }) as THREE.Mesh;
/** Lowest and highest corner of some shapes. */
const extent = (shapes: BodyShape[]) => new THREE.Box3().setFromPoints(shapes.flatMap(({ points: p }) => Array.from({ length: p.length / 3 }, (_, i) => new THREE.Vector3(p[3 * i], p[3 * i + 1], p[3 * i + 2]))));

/** Normal and offset of each side of a hull. */
const planesOf = (p: ArrayLike<number>) => {
  const corners = Array.from({ length: p.length / 3 }, (_, i) => new THREE.Vector3(p[3 * i], p[3 * i + 1], p[3 * i + 2]));
  return Float64Array.from(new ConvexHull().setFromPoints(corners).faces.flatMap(({ normal: { x, y, z }, constant }) => [x, y, z, constant]));
};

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

describe('the parts that count as drawn on a body', () => {
  const only = (...parts: THREE.Object3D[]) => drawnParts([{ group: new THREE.Group().add(...parts), body: 3 }]);

  it('are all solids, not what helps to explain them or is hidden', () => {
    const hidden = box(1), holder = new THREE.Group().add(box(4));
    hidden.visible = holder.visible = false;
    const [structure, bolt, cable] = [box(1), box(2, 'fastener'), box(3, 'cable')];
    const found = only(structure, bolt, cable, box(1, 'kinematic'), hidden, holder, new THREE.Mesh(new THREE.BoxGeometry()));
    expect(found.map((p) => p.mesh().vertices)).toEqual([structure, bolt, cable].map((m) => m.geometry.attributes.position.array));
    expect(found.every((p) => p.body === 3)).toBe(true);
  });

  it('are where nested groups put them, and where a carrier stands on its body', () => {
    const inner = new THREE.Group().add(box(0.2)), group = new THREE.Group().add(inner);
    inner.position.set(0, 0, 1);
    // Where the carrier itself is drawn is a matter of the pose.
    group.position.set(9, 9, 9);
    const parts = drawnParts([{ group, body: 1, place: new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(5, 0, 0) }]);
    const { min, max } = extent(bodyShapes(parts, (m) => m));
    for (const [found, want] of [[min, [4.9, -1.1, -0.1]], [max, [5.1, -0.9, 0.1]]] as const) found.toArray().forEach((v, k) => expect(v).toBeCloseTo(want[k], 5));
  });

  it('include every copy of a bolt', () => {
    const bolts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), undefined, 3);
    tag(bolts, { label: 'Bolts', layer: 'fastener' });
    [0, 1, 2].forEach((x) => bolts.setMatrixAt(x, new THREE.Matrix4().makeTranslation(x, 0, 0)));
    expect(extent(bodyShapes(only(bolts), (m) => m)).getSize(new THREE.Vector3()).x).toBeCloseTo(2.1, 5);
  });

  it('are read from a leaner copy of their mesh where there is one', () => {
    const drawn = box(1), vertices = [0, 0, 0, 1, 0, 0, 0, 1, 0];
    const [part] = drawnParts([{ group: new THREE.Group().add(drawn), body: 1 }], new Map([[drawn.geometry, () => ({ vertices })]]));
    expect(part.mesh().vertices).toBe(vertices);
  });

  it('go along with a jaw, each on its own', () => {
    const jaws = [0, 1].map(() => new THREE.Group().add(box(0.01), box(0.02)));
    jaws.forEach((j) => (j.userData.moves = true));
    const parts = drawnParts([{ group: new THREE.Group().add(...jaws, box(0.01)), body: 1, place: new THREE.Matrix4().makeTranslation(0, 0, 2) }]);
    jaws[1].position.x = 0.3;
    expect(parts.map((p) => p.on?.().p)).toEqual([[0, 0, 2], [0, 0, 2], [0.3, 0, 2], [0.3, 0, 2], undefined]);
    // Two parts of one jaw are one shape on it.
    expect(bodyShapes(parts, (m) => m).map((s) => s.on)).toEqual([parts[0].on, parts[2].on, undefined]);
  });
});

describe('a wheel that turns', () => {
  it('takes a round room about its axle, a little larger than its furthest points reach', () => {
    const wheel = [0.1, -0.02, 0, 0.1, 0.02, 0, 0, 0.03, 0.05, 0.04, 0, 0], { position } = swept(wheel).attributes, all = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i));
    const planes = planesOf(position.array);
    for (let a = 0; a < 7; a += 0.1) for (let i = 0; i < wheel.length; i += 3) {
      const p = new THREE.Vector3(wheel[i], wheel[i + 1], wheel[i + 2]).applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
      for (let k = 0; k < planes.length; k += 4) expect(planes[k] * p.x + planes[k + 1] * p.y + planes[k + 2] * p.z - planes[k + 3]).toBeLessThan(1e-6);
    }
    expect(Math.max(...all.map((v) => Math.hypot(v.x, v.z)))).toBeLessThan(0.101);
  });

  it('is one round shape, beside those of the body it is on', () => {
    const body = new THREE.Group(), chassis = box(0.2), wheels = [-1, 1].map((side) => {
      const wheel = new THREE.Group().add(box(0.06));
      wheel.userData.spin = {};
      wheel.position.y = 0.15 * side;
      return wheel;
    });
    const shapes = bodyShapes(drawnParts([{ group: body.add(chassis, ...wheels), body: 1 }]), () => 'Base');
    expect(shapes).toHaveLength(3);
    // As far out in every direction as the corners of a square one, and as wide as before.
    const { min, max } = extent(shapes.slice(1, 2));
    expect([max.x, -min.x, max.z, -min.z].every((v) => v > 0.0424 && v < 0.0434)).toBe(true);
    expect([min.y, max.y].map((v) => v.toFixed(3))).toEqual(['-0.180', '-0.120']);
  });
});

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

// public/robots is fetched locally, never committed, so these only run where the pack is.
const ROOT = 'public/robots/';
const pack = existsSync(`${ROOT}index.json`);

describe.skipIf(!pack)('the shapes of an imported robot cover all that is drawn of it', () => {
  const robots: CatalogRobot[] = pack ? JSON.parse(readFileSync(`${ROOT}index.json`, 'utf8')).robots : [];
  const entry = (id: string) => robots.find((r) => r.id === id)!;
  beforeAll(() => {
    globalThis.fetch = (async (u: string) => new Response(readFileSync(ROOT + String(u).replace(/^.*?robots\//, '')))) as typeof fetch;
  });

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
