/** Where the camera stands: a robot is in view above what covers the foot of the stage. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { solidBox } from '@/cad/common/lowest';
import { robot, viewport } from './fake-stage';

/** The robot's lowest and highest corner on screen, from 0 at the foot of the canvas to 1 at its top. */
function seen(view: ReturnType<typeof viewport>, root: THREE.Object3D) {
  const { camera, controls } = view.stage, { min, max } = solidBox(root);
  camera.lookAt(controls.target);
  camera.updateMatrixWorld();
  const heights = [min, max].flatMap((a) => [min, max].flatMap((b) => [min, max].map((c) => (new THREE.Vector3(a.x, b.y, c.z).project(camera).y + 1) / 2)));
  return { low: Math.min(...heights), high: Math.max(...heights) };
}

describe('keeping points in view', () => {
  it('frames anew for one that is off-screen or behind the bar, and only then', () => {
    const view = viewport(), { camera, controls } = view.stage, framed = vi.spyOn(view.stage, 'frame');
    view.setAssembly(robot(), 'settle');
    controls.target.set(0, 0, 0);
    camera.position.set(-3, 0, 0);
    camera.lookAt(controls.target);
    camera.updateMatrixWorld();
    // Seen from 3 m the canvas shows 0.86 m either way, and the bar covers the lowest 0.34 m.
    const at = (z: number) => {
      framed.mockClear();
      view.keepInView([new THREE.Vector3(0, 0, z)]);
      return framed.mock.calls.length;
    };
    expect([-0.6, 0.6, 0.8].map(at)).toEqual([0, 0, 1]);
    view.setInsets(80, 0);
    expect([-0.6, -0.4, 0.6].map(at)).toEqual([1, 0, 0]);
  });
});

describe('backing off', () => {
  it('goes straight back until the robot fits above the bar, and stays put when it does', () => {
    const view = viewport(), lead = robot(), { camera, controls } = view.stage;
    view.setAssembly(lead, 'settle');
    controls.target.set(0, 0, 0.2);
    camera.position.set(-1.2, 0, 0.7);
    const aim = camera.position.clone().sub(controls.target).normalize();
    view.setInsets(160, 0);
    view.backOff();
    // The view is moved up by half of what the bar covers, so half of that is lost at either end.
    const lost = 160 / 400 / 2, at = camera.position.clone(), { low, high } = seen(view, lead.root);
    expect(low).toBeGreaterThan(lost);
    expect(high).toBeLessThan(1 - lost);
    expect(at.clone().sub(controls.target).normalize().distanceTo(aim)).toBeLessThan(1e-9);
    view.setInsets(0, 0);
    view.backOff();
    expect(camera.position.distanceTo(at)).toBe(0);
  });
});
