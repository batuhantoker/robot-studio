/** Where the viewport draws the robots, and where it says they stand. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { stageBase } from '@/app/scene/frame';
import type { RobotBase } from '@/app/state/types';
import type { Assembly } from '@/cad/assembly/types';
import { lowestZ, solids } from '@/cad/common/lowest';
import { part } from '@/cad/common/part';
import { MaterialSet } from '@/cad/materials/library';
import { rodrigues } from '@/core/math/linear/mat3';
import { type Transform, applyTransform, compose, identityTransform } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import type { Grounding } from '@/scene/viewport/floor-lift';
import { Viewport } from '@/scene/viewport/viewport';

const loop = vi.hoisted(() => ({ frame: () => {} }));
vi.mock('@/scene/viewport/render-frame', () => ({ renderFrame: () => {} }));
vi.mock('@/scene/stage/post', () => ({ createPost: () => ({ ao: {}, setClipping() {} }) }));
vi.mock('@/scene/stage/renderer', async () => {
  const { Group, PerspectiveCamera, Scene, Vector3 } = await import('three');
  return {
    createStage: () => {
      const scene = new Scene(), root = new Group(), camera = new PerspectiveCamera(32, 1, 0.01, 50);
      camera.up.set(0, 0, 1);
      scene.add(root);
      const domElement = { style: {}, clientWidth: 400, clientHeight: 400, getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) };
      return {
        scene, root, camera, controls: { target: new Vector3(), update() {} }, resize() {}, frame() {},
        renderer: { domElement, setAnimationLoop: (fn: () => void) => (loop.frame = fn) },
      };
    },
  };
});

const mats = new MaterialSet();
const POINT: Vec3 = [0.13, -0.08, 0.41];
const FLAT: RobotBase = { x: 0, y: 0, yaw: 0 };

/** Two legs of different length under a frame that stands `tall` above its floor. */
function robot(tall = 0.5): Assembly {
  const root = new THREE.Group();
  for (const [x, length] of [[0, 0.5], [0.3, 0.4]]) {
    const leg = new THREE.CylinderGeometry(0.05, 0.05, length, 24).rotateX(Math.PI / 2).translate(x, 0, 0.5 - tall - length / 2);
    root.add(part(leg, mats, 'shell', { label: 'leg', layer: 'housing' }));
  }
  return { kind: 'procedural', root, mats, modules: [], indicators: [], floorZ: -tall, update() {}, dispose() {} };
}

const turned = (axis: Vec3, angle: number, p: Vec3): Transform => ({ R: rodrigues(axis, angle), p });
const SQUAT = turned([0, 1, 0], 0.3, [0.02, 0.01, -0.12]);

function stage(grounding: Grounding = 'settle', tall = 0.5) {
  const view = new Viewport({} as HTMLElement), lead = robot(tall), other = robot();
  view.setAssembly(lead, grounding);
  view.addBystander('r2', other, grounding, FLAT);
  view.refitStage();
  /** `place` is where the robot in control has got to, which the stage is drawn from. */
  const drawn = (a: Assembly, place: RobotBase): Vec3 => {
    a.root.updateWorldMatrix(true, true);
    const w = a.root.localToWorld(new THREE.Vector3(...POINT)), at = stageBase(place, { x: w.x, y: w.y, yaw: 0 });
    return [at.x, at.y, w.z - lead.floorZ];
  };
  const told = (key: string, body = identityTransform()) => applyTransform(compose(view.placeOf(key)!, body), POINT);
  return { view, lead, other, drawn, told };
}

/** Lowest point as a render would draw it. */
const low = ({ root }: Assembly) => {
  root.updateWorldMatrix(true, true);
  return lowestZ(solids(root));
};
const close = (a: Vec3, b: Vec3) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 9));

describe('where a robot stands', () => {
  for (const grounding of ['settle', 'bolted'] as const) {
    it(`is where the robot in control is drawn: placed, driven, turned and dragged (${grounding})`, () => {
      const { view, lead, drawn, told } = stage(grounding);
      const at = { x: 1.2, y: -0.7, yaw: 0.8 }, drive = { x: 0.6, y: 0.25, yaw: -1.9 };
      view.setAnchor(at);
      loop.frame();
      close(told('main'), drawn(lead, at));
      close(view.placeOf('main')!.p, [1.2, -0.7, 0.5]);
      view.setWorldShift(drive.x, drive.y, drive.yaw);
      loop.frame();
      close(told('main'), drawn(lead, stageBase(at, drive)));
      view.previewActive({ x: -0.3, y: 0.9, yaw: 0.4 });
      loop.frame();
      close(told('main'), drawn(lead, stageBase(at, drive)));
    });

    it(`is where another robot is drawn, whoever drives and wherever to (${grounding})`, () => {
      const { view, other, drawn, told } = stage(grounding);
      const at = { x: -0.4, y: 2, yaw: 2.6 }, drive = { x: 0.6, y: 0.25, yaw: -1.9 };
      view.setAnchor(at);
      view.setWorldShift(drive.x, drive.y, drive.yaw);
      view.placeBystander('r2', { x: 1.5, y: 0.3, yaw: -2.2 });
      close(told('r2'), drawn(other, stageBase(at, drive)));
      close(view.placeOf('r2')!.p, [1.5, 0.3, 0.5]);
      view.settleBystander('r2', SQUAT);
      close(told('r2', SQUAT), drawn(other, stageBase(at, drive)));
    });
  }

  it('leaves a body pose to the caller', () => {
    const { view, lead, drawn, told } = stage();
    loop.frame();
    const before = view.placeOf('main');
    view.setBodyPose(SQUAT);
    loop.frame();
    expect(view.placeOf('main')).toEqual(before);
    close(told('main', SQUAT), drawn(lead, FLAT));
  });

  it('follows a hand that is laid down by its root', () => {
    const { lead, drawn, told } = stage('bolted');
    lead.root.position.set(0.1, 0, 0.3);
    lead.root.rotation.set(1.1, 0.2, 0);
    close(told('main'), drawn(lead, FLAT));
  });

  it('is nowhere in flight, or for a robot that is not there', () => {
    const { view } = stage();
    expect(view.placeOf('r9')).toBeNull();
    view.setFlight(new THREE.Group());
    expect([view.placeOf('main'), view.placeOf('r2')]).toEqual([null, null]);
    view.setFlight(null);
    expect(view.placeOf('r2')).not.toBeNull();
    view.removeBystander('r2');
    expect(view.placeOf('r2')).toBeNull();
  });
});

describe('a robot that moves while another is in control', () => {
  it('is held by a body pose at the height it has in control', () => {
    // The stage's floor is the one of the robot in control; this robot's own floor lies elsewhere in its frame.
    const { view, other, drawn } = stage('settle', 0.35);
    view.settleBystander('r2', SQUAT);
    const beside = drawn(other, FLAT);
    view.removeBystander('r2');
    view.setAssembly(other, 'settle');
    view.setBodyPose(SQUAT);
    view.refitStage();
    loop.frame();
    other.root.updateWorldMatrix(true, false);
    const w = other.root.localToWorld(new THREE.Vector3(...POINT));
    close(beside, [w.x, w.y, w.z - other.floorZ]);
  });

  it('settles on its lowest point again once the clip lets go of its body', () => {
    const { view, other } = stage();
    view.settleBystander('r2', SQUAT);
    expect(low(other)).not.toBeCloseTo(-0.5, 3);
    // It lifts the long leg, so it stands on the short one.
    other.root.children[0].position.z += 0.3;
    view.settleBystander('r2', null);
    expect(low(other)).toBeCloseTo(-0.5, 9);
    expect(view.placeOf('r2')!.p[2]).toBeCloseTo(0.4, 6);
  });

  it('keeps its body pose through a drag and a refit', () => {
    const { view, other, drawn, told } = stage();
    view.settleBystander('r2', SQUAT);
    view.placeBystander('r2', { x: 0.7, y: -1.1, yaw: 0.5 });
    view.refitStage();
    close(told('r2', SQUAT), drawn(other, FLAT));
    expect(view.placeOf('r2')!.p[2]).toBeCloseTo(0.5, 9);
  });

  it('hands its model over clean, and the gizmo stays on its placement', () => {
    const { view, other } = stage();
    view.placeBystander('r2', { x: 1, y: 2, yaw: 0.3 });
    view.settleBystander('r2', SQUAT);
    const root = view.robotRoot('r2')!;
    expect([root.position.x, root.position.y, root.rotation.y, root.rotation.z]).toEqual([1, 2, 0, 0.3]);
    view.removeBystander('r2');
    expect(other.root.parent).toBeNull();
    expect(view.bystanders.children).toHaveLength(0);
    view.setBodyPose(SQUAT);
    view.setAssembly(other, 'settle');
    view.refitStage();
    expect(low(other)).toBeCloseTo(-0.5, 9);
  });

  it('is picked where it is drawn', () => {
    const { view } = stage();
    const { camera, scene } = view.stage;
    view.placeBystander('r2', { x: 3, y: 0, yaw: 0 });
    view.settleBystander('r2', turned([0, 1, 0], 0, [0, 0, 1]));
    scene.updateMatrixWorld();
    const aim = (z: number) => {
      camera.position.set(3, -4, z);
      camera.lookAt(3, 0, z);
      camera.updateMatrixWorld();
      return view.robotAt(200, 200);
    };
    expect(aim(0.75)).toBe('r2');
    expect(aim(-0.25)).toBeNull();
  });

  it('costs nothing to stand when it is bolted down or held', () => {
    const { view, other } = stage('bolted');
    const search = vi.spyOn(other.root, 'traverseVisible'), move = vi.spyOn(other.root, 'updateMatrixWorld');
    view.settleBystander('r2', null);
    view.settleBystander('r2', SQUAT);
    expect(search).not.toHaveBeenCalled();
    expect(move).not.toHaveBeenCalled();
  });
});

describe('the view, when control passes between robots whose floors differ', () => {
  const BASES: Record<string, RobotBase> = { main: { x: 0.2, y: -0.4, yaw: 0.5 }, r2: { x: 1.5, y: 0.3, yaw: -2.2 }, r3: { x: -0.6, y: 1.9, yaw: 1.4 } };

  function trio(grounding: Grounding = 'settle') {
    const view = new Viewport({} as HTMLElement), { camera, controls } = view.stage;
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
