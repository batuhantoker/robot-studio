/** The view while control of the stage passes from one robot to another. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { RobotBase } from '@/app/state/types';
import type { Assembly } from '@/cad/assembly/types';
import type { Grounding } from '@/scene/viewport/floor-lift';
import { POINT, loop, low, robot, viewport } from './fake-stage';

describe('the view, when control passes between robots whose floors differ', () => {
  const BASES: Record<string, RobotBase> = { main: { x: 0.2, y: -0.4, yaw: 0.5 }, r2: { x: 1.5, y: 0.3, yaw: -2.2 }, r3: { x: -0.6, y: 1.9, yaw: 1.4 } };

  function trio(grounding: Grounding = 'settle') {
    const view = viewport(), { camera, controls } = view.stage;
    const robots: Record<string, Assembly> = { main: robot(0.5), r2: robot(0.43), r3: robot(1.1) };
    view.setAssembly(robots.main, grounding);
    view.setAnchor(BASES.main);
    for (const key of ['r2', 'r3']) view.addBystander(key, robots[key], grounding, BASES[key]);
    view.refitStage();
    camera.position.set(3, -4, 1.5);
    controls.target.set(0.3, 0.2, 0.1);
    /** Where a point of each robot lands on the screen, from -1 to 1. */
    const seen = () => {
      camera.lookAt(controls.target);
      camera.updateMatrixWorld();
      return Object.values(robots).flatMap(({ root }) => {
        root.updateWorldMatrix(true, false);
        return root.localToWorld(new THREE.Vector3(...POINT)).project(camera).toArray().slice(0, 2);
      });
    };
    /** Hand control to `key` in the studio's order, up to where it refits the stage. */
    const take = (key: string, base = BASES[key]) => {
      const from = view.activeKey;
      view.removeBystander(key);
      view.setAssembly(robots[key], grounding);
      view.activeKey = key;
      if (from !== key) view.addBystander(from, robots[from], grounding, BASES[from]);
      view.setAnchor(base);
    };
    return { view, robots, seen, take };
  }
  const still = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6));

  for (const grounding of ['settle', 'bolted'] as const) {
    it(`holds still, at once and once the stage is refitted (${grounding})`, () => {
      const { view, seen, take } = trio(grounding), was = seen();
      for (const key of ['r2', 'r3', 'main', 'r3', 'r2']) {
        take(key);
        still(seen(), was);
        view.refitStage();
        loop.frame();
        still(seen(), was);
      }
    });
  }

  it('stays with the floor and the others when the robot in control is rebuilt taller', () => {
    const { view, robots, seen, take } = trio(), was = seen();
    robots.main = robot(0.8);
    take('main');
    view.refitStage();
    still(seen().slice(2), was.slice(2));
    expect(low(robots.main)).toBeCloseTo(-0.8, 6);
  });

  it('comes back as the stage had it, though another robot took over from a driven one meanwhile', () => {
    const { view, seen, take } = trio(), was = seen(), back = view.keepView();
    view.setWorldShift(0.6, 0.25, -1.9);
    view.stage.camera.position.set(-1, 0.2, 0.7);
    take('r3');
    back();
    still(seen(), was);
    view.refitStage();
    still(seen(), was);
  });
});
