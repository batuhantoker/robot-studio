/** Jaws that open and close beside another robot, and on a part. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Gripper } from '@/app/modes/pilot/arm/grip/gripper';
import type { ArmTool } from '@/app/modes/pilot/arm/tool';
import { drawnJaws } from '@/app/robots/tools/drawn-jaws';
import { matVec } from '@/core/math/linear/mat3';
import { type Vec3, add } from '@/core/math/linear/vec';
import type { Viewport } from '@/scene/viewport/viewport';
import { stageFromLibrary } from '../../../../../support/built';
import { pack } from '../../../../../support/pack';

const FRAME = 1 / 60;

/** Jaws from 0 to 100 mm, 20 mm open at rest, and how much air another robot has beside them at an opening. */
function jaws(air: (gap: number) => number) {
  let gap = 0.02;
  const tool = {
    rig: { grip: { min: 0, max: 0.1, rest: 0.02, set: (g: number) => void (gap = g) } },
    s: { neighbours: () => (air(gap) < 0.002 ? [{ a: 'finger', b: 'G1 · hand', robot: 'r2', dist: air(gap) }] : []) },
  };
  const g = new Gripper({ props: () => ({}) } as unknown as Viewport, tool as unknown as ArmTool);
  g.seat([]);
  const run = (closed: boolean, seconds = 1) => {
    g.closed = closed;
    let held = null;
    for (let t = 0; t < seconds; t += FRAME) held = g.jaws([], FRAME);
    return held;
  };
  return { run, leave: () => g.exit(), gap: () => gap };
}

describe('the jaws of an arm being steered', () => {
  it('shut and open all the way with nobody near', () => {
    const { run, gap } = jaws(() => 1);
    for (let k = 0; k < 3; k++) {
      expect(run(true)).toBeNull();
      expect(gap()).toBeCloseTo(0, 9);
      expect(run(false)).toBeNull();
      expect(gap()).toBeCloseTo(0.1, 9);
    }
  });

  it('open as far as they go while they are steered, and are back at rest after', () => {
    const { run, leave, gap } = jaws(() => 1);
    run(false);
    expect(gap()).toBeCloseTo(0.1, 9);
    leave();
    expect(gap()).toBe(0.02);
  });

  it('stop at what another robot has between them, say so, and open again', () => {
    // Its hand is 50 mm thick, in the middle.
    const { run, gap } = jaws((g) => (g - 0.05) / 2);
    run(false);
    expect(run(true, 2)).toMatchObject({ a: 'finger', b: 'G1 · hand' });
    expect(gap()).toBeGreaterThanOrEqual(0.054);
    expect(gap()).toBeLessThan(0.057);
    expect(run(false)).toBeNull();
    expect(gap()).toBeCloseTo(0.1, 9);
  });

  it('open no further than another robot beside them leaves room for', () => {
    let near = false;
    const { run, gap } = jaws((g) => (near ? 0.08 - g : 1));
    run(true);
    near = true;
    expect(run(false)).toMatchObject({ b: 'G1 · hand' });
    expect(gap()).toBeLessThanOrEqual(0.078);
    expect(gap()).toBeGreaterThan(0.075);
  });
});

describe.skipIf(!pack)('jaws that swing', () => {
  // The part stands a little out of the jaws: they meet it further shut than one as deep as Pick & place has it.
  it.each(['google_robot', 'unitree_z1'])('of %s lie on both sides of what they hold, as drawn', async (id) => {
    const { studio, store, s, play } = await stageFromLibrary(id), { pilot, viewport } = studio;
    viewport.setSurroundings({ ...store.state.surroundings, environment: 'cell' });
    store.set({ mode: 'pilot' });
    play(50);
    const { steering } = pilot['pilots'].arm, { tool, q } = steering, { p, R } = tool.at(q), { grip, tool: { side, approach } } = tool.rig!, point = tool.toWorld(p);
    const [x, z] = [side, approach].map((v: Vec3) => tool.toWorld(add(p, matVec(R, v))).sub(point)), y = z.clone().cross(x);
    const { object, label, size } = viewport.props().all().find((part) => part.label === 'Block')!, half = size[0] / 2;
    object.position.copy(object.parent!.worldToLocal(point.clone().addScaledVector(x, grip!.still === undefined ? 0 : grip!.still + half).addScaledVector(z, 0.3 * half)));
    object.quaternion.copy(object.parent!.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)));
    pilot.armGrip();
    play(60);
    expect(pilot.armState()!.holding).toBe(label);
    const to = new THREE.Matrix4().makeBasis(x, y, z).setPosition(point).invert();
    object.updateWorldMatrix(true, false);
    const box = (object as THREE.Mesh).geometry.boundingBox!.clone().applyMatrix4(to.multiply(object.matrixWorld));
    const [left, right] = drawnJaws(s, tool.limb, steering.q).room(steering['gripper']['gap'], { z: [box.min.z, box.max.z], strips: [{ y: [box.min.y, box.max.y], half: 0 }] });
    expect(Math.abs(left - box.min.x)).toBeLessThan(2e-4);
    expect(Math.abs(right - box.max.x)).toBeLessThan(2e-4);
  });
});
