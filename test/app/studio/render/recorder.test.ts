/** The video of a path, and the view of the stage it gives back. */
import { expect, it, vi } from 'vitest';
import { stageBase } from '@/app/stage/frame';
import { stageBuilt } from '../../../support/built';
import { pack } from '../../../support/pack';
import { openStudio } from '../../../support/studio';

const film = vi.hoisted(() => ({ frame: (): void | Promise<void> => {} }));
vi.mock('mediabunny', () => {
  class Plain {}
  class CanvasSource {
    add = async () => film.frame();
  }
  class Output {
    target = { buffer: null };
    addVideoTrack() {}
    start = async () => {};
    cancel = async () => {};
    finalize = async () => {};
  }
  return { getFirstEncodableVideoCodec: async () => 'vp9', Output, CanvasSource, WebMOutputFormat: Plain, BufferTarget: Plain, Quality: Plain };
});

it('gives back the view it had, also with another robot in control by then', async () => {
  const { studio, store } = await openStudio('ur5e', 'puma560'), { viewport, recorder } = studio, { camera, controls } = viewport.stage;
  vi.stubGlobal('VideoEncoder', () => {});
  Object.assign(viewport, { beginOffline() {}, endOffline() {}, stepOffline: (_: number, prepare?: () => void) => prepare?.() });
  /** Where the camera is and where it looks, on the stage. */
  const view = () => [camera.position, controls.target].flatMap((v) => {
    const { x, y } = stageBase(viewport.placement, { x: v.x, y: v.y, yaw: 0 });
    return [x, y, v.z - studio.session!.assembly.floorZ];
  });
  store.set({ mode: 'trajectory' });
  const was = view();
  let frames = 0;
  film.frame = () => void (++frames === 5 && studio.take('r2'));
  expect(await recorder.start({ height: 720, fps: 30, orbit: true, path: false, timecode: false })).toBeNull();
  expect([frames, viewport.activeKey]).toEqual([5, 'r2']);
  view().forEach((v, i) => expect(v).toBeCloseTo(was[i], 9));
});

it.skipIf(!pack)('leaves a robot that got another base in the middle framed as it came', async () => {
  const { studio, store } = await stageBuilt('armor-irobot-create3', 'so101', null), { viewport, recorder } = studio, { camera } = viewport.stage;
  vi.stubGlobal('VideoEncoder', () => {});
  Object.assign(viewport, { beginOffline() {}, endOffline() {}, stepOffline: (_: number, prepare?: () => void) => prepare?.() });
  store.set({ mode: 'trajectory' });
  camera.position.set(1, 1, 1);
  let frames = 0, filming = true;
  viewport.stage.frame = () => void (camera.position.set(9, 9, 9), (filming = store.state.rendering));
  film.frame = async () => {
    if (++frames !== 5) return;
    const { sessionVersion } = store.state;
    studio.builds.change({ base: 'armor-husky' });
    await vi.advanceTimersByTimeAsync(200);
    while (store.state.sessionVersion === sessionVersion) await new Promise((done) => setImmediate(done));
  };
  expect(await recorder.start({ height: 720, fps: 30, orbit: true, path: false, timecode: false })).toBeNull();
  expect([frames, store.state.mode]).toEqual([5, 'trajectory']);
  // Only when the bar is back does the camera leave room for it.
  expect([camera.position.toArray(), filming]).toEqual([[9, 9, 9], false]);
});
