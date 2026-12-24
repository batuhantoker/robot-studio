/** Control handed from one robot to another: nobody jumps, stops or starts over. */
import { Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { identityTransform } from '@/core/math/linear/transform';
import { FRAME, moved, openStudio } from '../../../support/studio';

/** Less than this is rounding: the stage is drawn from where the robot in control stands. */
const STILL = 1e-9;

describe('another robot taken, and the first one again', () => {
  it('has both where they were, at the time and in the clip they were in', async () => {
    const { studio, store, play, drawn } = await openStudio('ur5e', 'planar_3r');
    store.set({ mode: 'motion', playing: true, motion: { preset: 'circle', speed: 1, size: 1 } });
    const { clip } = studio.motion;
    play(10);
    let was = drawn();
    studio.take('r2');
    expect(moved(was, drawn())).toBeLessThan(STILL);
    expect(store.state).toMatchObject({ mode: 'pose', time: 0, playing: true });

    store.set({ mode: 'trajectory' });
    play(20);
    expect(store.state.time).toBe(20 * FRAME);
    was = drawn();
    studio.take('main');
    expect(moved(was, drawn())).toBeLessThan(STILL);
    expect(store.state).toMatchObject({ mode: 'motion', time: 30 * FRAME, playing: true, stopped: null });
    expect(studio.motion.clip).toBe(clip);

    play(5);
    was = drawn();
    studio.take('r2');
    expect(moved(was, drawn())).toBeLessThan(STILL);
    expect(store.state).toMatchObject({ mode: 'trajectory', time: 25 * FRAME, playing: true, stopped: null });
  });
});

describe('a robot left for another', () => {
  it('stays as the simulation had it, in Physics', async () => {
    const { studio, store, play, drawn } = await openStudio('ur5e', 'planar_3r'), home = drawn('main');
    store.set({ mode: 'physics', playing: true });
    play(40);
    const was = drawn('main');
    expect(moved(home, was)).toBeGreaterThan(0.05);
    studio.take('r2');
    play(3);
    expect(moved(was, drawn('main'))).toBeLessThan(STILL);
    studio.take('main');
    play(3);
    expect(moved(was, drawn('main'))).toBeLessThan(STILL);
  });

  it('stays in the middle of its move, in Pick & place', async () => {
    const { studio, store, play, drawn } = await openStudio('planar_3r', 'ur5e'), home = drawn('main'), q = studio.session!.home;
    store.set({ mode: 'task', playing: true });
    // The planner finds nothing for an arm without a gripper; the plan is made up once it has looked.
    play(4);
    studio.task.clip = { period: 2, at: (t) => ({ q: q.map((v) => v + t), gap: 0 }), object: () => ({ held: true, offset: identityTransform() }) };
    play(20);
    const was = drawn('main');
    expect(moved(home, was)).toBeGreaterThan(0.05);
    studio.take('r2');
    play(3);
    expect(moved(was, drawn('main'))).toBeLessThan(STILL);
  });

  it('opens its jaws after Pick & place, and puts its test load away after Physics', async () => {
    const { studio, store } = await openStudio('ur5e', 'planar_3r'), rig = studio.session!.rigs.find((r) => r?.grip)!, jaws = vi.spyOn(rig.grip!, 'set');
    const load = (rig.payload = new Object3D());
    store.set({ mode: 'physics' });
    expect(load.visible).toBe(true);
    studio.take('r2');
    expect(load.visible).toBe(false);
    studio.take('main');
    store.set({ mode: 'task' });
    jaws.mockClear();
    studio.take('r2');
    expect(jaws).toHaveBeenLastCalledWith(rig.grip!.rest);
    // Later tests are given the same arm.
    rig.payload = null;
    jaws.mockRestore();
  });

  /** Posed by hand, then steered 0.1 rad off that in Pilot. */
  async function inPilot() {
    const stage = await openStudio('ur5e', 'planar_3r'), { studio, store, play, drawn } = stage, main = studio.session!, q = main.home.map((v) => v + 0.05);
    store.set({ q });
    const set = drawn('main');
    store.set({ mode: 'pilot' });
    vi.spyOn(studio.pilot, 'step').mockImplementation((s) => (s === main ? q.map((v) => v + 0.1) : null));
    play(3);
    return { ...stage, set };
  }

  it('stays where Pilot steered it', async () => {
    const { studio, play, drawn, set } = await inPilot(), was = drawn('main');
    studio.take('r2');
    play(3);
    expect(moved(was, drawn('main'))).toBeLessThan(STILL);
    expect(moved(set, drawn('main'))).toBeGreaterThan(0.05);
  });

  it('does not hand its pose in Pilot to the robot taken', async () => {
    const { studio, store, play } = await openStudio('ur5e', 'puma560');
    studio.take('r2');
    const own = studio.session!.home.map((v) => v + 0.1);
    store.set({ q: own });
    store.set({ mode: 'trajectory' });
    studio.take('main');
    store.set({ mode: 'pilot' });
    play(3);
    studio.take('r2');
    expect(store.state).toMatchObject({ mode: 'trajectory', q: own });
  });

  it('goes back to its place in the pose set by hand, once Pilot has driven it away', async () => {
    const { studio, play, drawn, set } = await inPilot();
    studio.pilot.pose = { x: 0.5, y: 0.2, yaw: 0.4 };
    studio.viewport.setWorldShift(0.5, 0.2, 0.4);
    studio.take('r2');
    play(3);
    expect(moved(set, drawn('main'))).toBeLessThan(STILL);
  });
});
