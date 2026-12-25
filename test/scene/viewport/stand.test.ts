/** The stand under an arm: found by its foot, drawn from the floor up, and hit as a part of the robot. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { raise } from '@/app/robots/stand';
import type { RobotSession } from '@/app/robots/session';
import type { Assembly } from '@/cad/assembly/types';
import { part } from '@/cad/common/part';
import { MaterialSet } from '@/cad/materials/library';
import { boltedAt } from '@/scene/viewport/stand';
import { FLAT, viewport } from './fake-stage';

const mats = new MaterialSet();
/** A foot 0.3 m wide, 5 cm behind its own middle, and an arm that reaches far ahead over it. */
function arm(): Assembly {
  const root = new THREE.Group(), box = (l: number, w: number, h: number, x: number, z: number) => root.add(part(new THREE.BoxGeometry(l, w, h).translate(x, 0, z), mats, 'shell', { label: 'x', layer: 'housing' }));
  box(0.3, 0.2, 0.1, -0.05, 0.05);
  box(0.12, 0.12, 0.6, -0.05, 0.4);
  box(0.8, 0.1, 0.1, 0.3, 0.7);
  return { kind: 'procedural', root, mats, modules: [], indicators: [], drawn: [], floorZ: 0, update() {}, dispose() {} };
}
const raised = (assembly: Assembly, high: number) => raise({ base: 'fixed', assembly, collision: null } as unknown as RobotSession, high);
const span = (o: THREE.Object3D) => { o.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(o); };

it('is bolted on where the arm’s foot is, not under what reaches out over it', () => {
  const foot = boltedAt(arm());
  expect([foot.x, foot.y, foot.wide]).toEqual([expect.closeTo(-0.05, 6), expect.closeTo(0, 6), expect.closeTo(0.3, 6)]);
});

it('is drawn from the floor up to the foot, for the robot in control and for another, and goes with its height', () => {
  const view = viewport(), main = arm(), other = arm();
  for (const a of [main, other]) raised(a, 0.5);
  view.setAssembly(main, 'bolted');
  view.addBystander('r2', other, 'bolted', { ...FLAT, x: 3 });
  view.refitStage();
  const bodies = view.robotBodies();
  expect(bodies).toHaveLength(4);
  for (const [root, stand] of [[bodies[0], bodies[1]], [bodies[2], bodies[3]]]) {
    const above = span(root), below = span(stand);
    expect(below.max.z - below.min.z).toBeCloseTo(0.5, 3);
    expect(below.max.z).toBeCloseTo(above.min.z, 3);
    // Its foot is well on it.
    expect(below.max.x - below.min.x).toBeGreaterThan(0.3);
    expect((below.max.x + below.min.x) / 2).toBeCloseTo(above.min.x + 0.15, 3);
  }
  expect(view.placeOf('main')!.p[2]).toBeCloseTo(0.5, 6);
  expect(view.placeOf('r2')!.p).toEqual([3, 0, 0.5].map((v) => expect.closeTo(v, 6)));
  raised(main, 0);
  view.restand();
  expect(view.robotBodies()).toHaveLength(3);
  // The stage's floor is the robot's in control: the others stay on it.
  expect([view.placeOf('main')!.p[2], view.placeOf('r2')!.p[2]]).toEqual([expect.closeTo(0, 6), expect.closeTo(0.5, 6)]);
});
