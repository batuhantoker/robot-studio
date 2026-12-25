/** Where the viewport draws the robots, and where it says they stand. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { stageBase } from '@/app/scene/frame';
import { FLAT, POINT, SQUAT, close, loop, low, stage, turned } from './fake-stage';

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
      return view.robotHit(200, 200);
    };
    expect(aim(0.75)?.key).toBe('r2');
    expect(aim(0.75)!.d).toBeGreaterThan(3);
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
