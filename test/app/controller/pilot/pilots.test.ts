/** Pilot in the studio: each kind of robot gets the controls that suit it. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { setBase } from '@/app/controller/stage/scene';
import { buildEntries } from '@/app/library/entries';
import type { Catalog } from '@/app/robots/catalog';
import { type Parts, stageBuilt } from '../../../support/built';
import { fetchFromPack, pack, robots } from '../../../support/pack';
import { moved, openStudio } from '../../../support/studio';

it('leaves the camera alone on an arm, which has nowhere to look out from', async () => {
  const { studio, store } = await openStudio('ur5e');
  store.set({ mode: 'pilot' });
  expect(studio.pilot.kind()).toBe('arm');
  studio.pilot.toggleCamera();
  expect(studio.pilot.camera).toBe('chase');
});

it('looks out from no arm, even after a robot that did', async () => {
  const { studio, store } = await openStudio('ur5e');
  studio.pilot['pilots'].camera.mode = 'pov';
  store.set({ mode: 'pilot' });
  expect(studio.pilot.lookingOut).toBe(false);
});

it('leaves the stage as far a view as it had', async () => {
  const { studio, store } = await openStudio('ur5e'), { stage } = studio.viewport, { camera } = stage, { near, far } = camera;
  vi.spyOn(stage, 'frame').mockImplementation(() => void Object.assign(camera, { near: 0.2, far: 7 }));
  store.set({ mode: 'pilot' });
  expect(camera.far).toBe(7);
  store.set({ mode: 'pose' });
  expect([camera.near, camera.far]).toEqual([near, far]);
});

it.skipIf(!robots.some((r) => r.id === 'armor-jaka-pi'))('sets down what a hand holds when a humanoid gets off its legs', async () => {
  const { studio, store, settle, play } = await openStudio('ur5e'), { pilot, viewport } = studio;
  fetchFromPack();
  store.set({ library: buildEntries({ robots } as Catalog, []) });
  store.set({ activeId: 'cad:armor-jaka-pi' });
  while (studio.session?.id !== 'armor-jaka-pi') await new Promise((done) => setImmediate(done));
  await settle();
  viewport.setSurroundings({ ...store.state.surroundings, environment: 'cell' });
  store.set({ mode: 'pilot' });
  pilot.setDrive('legs');
  play(1);
  const { ground } = pilot['pilots'], hand = ground.hands['handCtl']!, shelf = viewport.props(), { object, label } = shelf.all()[0];
  object.position.copy(object.parent!.worldToLocal(viewport.overlay.localToWorld(new THREE.Vector3(...hand.tip(ground['train'].q, hand.side)))));
  pilot.toggleGrip();
  expect(pilot.handState()!.holding).toBe(label);
  pilot.setDrive('wheels');
  expect(shelf.all().map((p) => p.object)).toContain(object);
});

/** A robot built from parts in Pilot, its arm moved away from home and at rest. */
async function reaching(...parts: Parts) {
  const stage = await stageBuilt(...parts), { studio, store, play, arm, s } = stage, { pilot } = studio;
  store.set({ mode: 'pilot' });
  const { steering } = pilot['pilots'].ground.rider, pose = () => arm.map((i) => steering.q[i]);
  pilot.nudge([0, 1, 1]);
  play(32);
  pilot.nudge(null);
  play(32);
  expect(moved(arm.map((i) => s.home[i]), pose())).toBeGreaterThan(0.1);
  return { ...stage, pilot, steering, pose };
}

describe.skipIf(!pack)('an arm on a robot that drives', () => {
  it('is followed from behind when it is opened meanwhile, and in view on leaving', async () => {
    const { studio, store, settle, play } = await openStudio('ur5e'), { stage } = studio.viewport, { position } = stage.camera;
    store.set({ mode: 'pilot' });
    vi.spyOn(stage, 'frame').mockImplementation(() => void position.set(9, 9, 9));
    fetchFromPack();
    const id = studio.builds.add({ base: 'armor-husky', arm: 'ur5e', tool: null, at: { x: 0, y: 0, yaw: 0 }, load: 1 });
    while (studio.session?.id !== id) await new Promise((done) => setImmediate(done));
    await settle();
    play(1);
    expect(studio.pilot.kind()).toBe('wheels');
    expect(position.x).toBeLessThan(-1);
    store.set({ mode: 'pose' });
    expect(position.toArray()).toEqual([9, 9, 9]);
  });

  it('stays as it is, with what it holds, when the robot gets off its wheels and onto its legs', async () => {
    const { pilot, studio, store, steering, play, pose } = await reaching('armor-unitree-go2w', 'armor-agilex-piper', 'parallel');
    studio.viewport.setSurroundings({ ...store.state.surroundings, environment: 'cell' });
    const { object, label } = studio.viewport.props().all()[0], hand = () => steering.tool.toWorld(steering.tool.at(steering.q).p);
    object.position.copy(object.parent!.worldToLocal(hand()));
    pilot.armGrip();
    play(32);
    const held = pose();
    pilot.setDrive('legs');
    play(32);
    expect(pilot.kind()).toBe('legs');
    expect(pilot.armState()!.holding).toBe(label);
    expect(object.getWorldPosition(new THREE.Vector3()).distanceTo(hand())).toBeLessThan(0.01);
    expect(moved(held, pose())).toBeLessThan(1e-9);
  });

  it('is as it was left when another robot has been in control after a drive', async () => {
    const { pilot, studio, store, settle, play, pose } = await reaching('armor-husky', 'ur5e', 'parallel');
    pilot.steer(0, 1);
    play(32);
    const held = pose();
    studio.addRobot('preset:ur5e');
    await settle();
    setBase(store, 'r2', { x: 4, y: 0, yaw: 0 });
    studio.take('main');
    await settle();
    expect(moved(held, pose())).toBeLessThan(1e-9);
  });

  it('is as it was left when the robot is built anew with another tool', async () => {
    const { studio, settle, play, pose, s } = await reaching('armor-husky', 'ur5e', 'parallel'), held = pose();
    studio.builds.change({ tool: 'suction' });
    play(10);
    while (studio.session === s) await new Promise((done) => setImmediate(done));
    await settle();
    expect(moved(held, pose())).toBeLessThan(1e-9);
  });
});
