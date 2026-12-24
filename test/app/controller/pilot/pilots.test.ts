/** Pilot in the studio: each kind of robot gets the controls that suit it. */
import { expect, it, vi } from 'vitest';
import { openStudio } from '../../../support/studio';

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
