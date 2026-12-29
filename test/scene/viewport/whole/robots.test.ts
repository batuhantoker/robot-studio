/** Robots as they come, with every tool: what is drawn of one as a whole is all there is of it, in any pose. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PRESETS } from '@/app/library/presets/load';
import { type RobotSession, pose } from '@/app/robots/session';
import { buildSpecAssembly } from '@/cad/assembly/spec/build';
import type { Assembly } from '@/cad/assembly/types';
import type { Effector } from '@/cad/parts/effectors/types';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { chainFromSpec } from '@/core/chain/model/from-spec';
import { rng, uniform } from '@/core/math/random/rng';
import { EFFECTOR_LIST } from '@/core/robot/effectors/kinds';
import type { EffectorKind, RobotSpec } from '@/core/robot/schema/types';
import { Cutaway } from '@/scene/teardown/cutaway';
import { Whole } from '@/scene/viewport/whole/whole';
import { fromLibrary } from '../../../support/built';
import { pack } from '../../../support/pack';
import { withEffector } from '../../../support/robots';
import { eachCorner } from './corners';

const some = (joints: readonly { limits: readonly number[] }[], next: () => number): number[] => joints.map(({ limits: [a, b] }) => uniform(next, Math.max(a, -3), Math.min(b, 3)));

/** Its tool somewhere between open and shut, and running. */
function use(tool: Pick<Effector, 'grip' | 'run'> | null | undefined, at: number): void {
  tool?.grip?.set(tool.grip.min + at * (tool.grip.max - tool.grip.min));
  tool?.run?.set(at, 3 * at, 0.1 * at);
}

/** How many corners there are, the box round them and their middle, of the sides and of the lines. */
function sumOf(root: THREE.Object3D) {
  const [sides, lines] = [0, 1].map(() => ({ count: 0, box: new THREE.Box3(), sum: new THREE.Vector3() }));
  eachCorner(root, (at, isLine) => {
    const s = isLine ? lines : sides;
    s.count++;
    s.box.expandByPoint(at);
    s.sum.add(at);
  });
  return [sides, lines].map(({ count, box, sum }) => ({ count, at: count ? [...box.min, ...box.max, ...sum.divideScalar(count)] : [] }));
}

/** What the graphics card has been told of the shape of everything drawn. */
const shapesOf = (whole: Whole, root: THREE.Object3D) => {
  const alone = new Set(whole.children.map((o) => (o as THREE.Mesh).geometry)), out: [string, ...number[]][] = [];
  const told = (a: unknown) => (a as THREE.BufferAttribute | undefined)?.version ?? 0;
  root.traverse((o) => {
    const { isMesh, geometry, instanceMatrix } = o as THREE.InstancedMesh;
    if (isMesh && !alone.has(geometry)) out.push([geometry.uuid, told(geometry.attributes.position), told(geometry.attributes.normal), told(instanceMatrix)]);
  });
  return out;
};

/** `move` puts it into one pose after another. */
function check({ root, kind }: Assembly, move: () => void): void {
  move();
  const cutaway = new Cutaway(root, kind);
  cutaway.apply('solid', null);
  const whole = new Whole(root), was = shapesOf(whole, root);
  expect(whole.children.length).toBeLessThan(12);
  for (let i = 0; i < 5; i++) {
    move();
    expect(shapesOf(whole, root), 'nothing that has become a part re-forms').toEqual(was);
  }
  root.updateMatrixWorld(true);
  whole.updateMatrixWorld(true);
  const its = sumOf(root);
  sumOf(whole).forEach(({ count, at }, i) => {
    expect(count).toBe(its[i].count);
    at.forEach((x, k) => expect(x).toBeCloseTo(its[i].at[k], 4));
  });
}

// The other presets are made of the same parts as these.
const DRAWN: [string, RobotSpec][] = [
  ...PRESETS.filter((p) => ['double_pendulum', 'cartesian_gantry', 'cylindrical_robot', 'scara', 'stanford_arm', 'youbot'].includes(p.id)).map((p): [string, RobotSpec] => [p.id, p.spec]),
  ...EFFECTOR_LIST.map((e): [string, RobotSpec] => [`an arm with ${e.kind}`, withEffector(e.kind)]),
];

it.each(DRAWN)('%s is all there', (_, spec) => {
  const assembly = buildSpecAssembly(spec), chain = chainFromSpec(spec), next = rng(7);
  check(assembly, () => {
    assembly.update([chainFrames(chain, some(chain.joints, next))], 0);
    use(assembly.effector, next());
  });
});

const KEPT: [string, EffectorKind | null][] = [['armor-ur10e', 'soft_gripper'], ['armor-staubli-rx160', 'three_finger'], ['pisa_iit_softhand_right', null], ['shadow_hand_right', null]];

describe.skipIf(!pack)('a robot of the library', () => {
  it.each(KEPT)('%s with %s is all there', async (id, tool) => {
    const s: RobotSession = await fromLibrary(id, tool), next = rng(7);
    check(s.assembly, () => {
      pose(s, some(s.joints, next), 0);
      s.rigs.forEach((rig) => use(rig, next()));
    });
    s.dispose();
  });
});
