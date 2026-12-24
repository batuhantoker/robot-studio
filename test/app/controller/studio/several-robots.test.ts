/** Several robots on one stage: what the others mean to the one in control, starting over together, and leaving. */
import { describe, expect, it } from 'vitest';
import { jog } from '@/app/collision/jog';
import { removeFromScene, setBase } from '@/app/controller/stage/scene';
import { FRAME, openStudio } from '../../../support/studio';

describe('the robot in control, beside another', () => {
  /** A flat arm with a UR5e within its reach. */
  async function besideUr5e() {
    const stage = await openStudio('planar_3r', 'ur5e');
    setBase(stage.store, 'r2', { x: 0, y: 0.6, yaw: 0 });
    stage.play(1);
    return stage;
  }

  it('is stopped by it on the joint sliders', async () => {
    const { studio } = await besideUr5e(), me = studio.session!, to = me.home.map((v, k) => (k ? v : v + 1.5));
    expect(jog({ ...me, neighbours: undefined }, me.home, to)).toEqual({ q: to, contact: null });
    const { q, contact } = jog(me, me.home, to);
    expect(contact).toBe('j3 link ↔ Universal Robots UR5e · shoulder_lift link');
    expect(q[0]).toBeGreaterThan(me.home[0]);
    expect(q[0]).toBeLessThan(to[0]);
  });

  it('is stopped by it in IK', async () => {
    const { studio, store, play } = await besideUr5e();
    store.set({ mode: 'ik', targets: [[0, 0.6, 0.194]] });
    expect(studio.ik.result!.success).toBe(true);
    play(60);
    expect(store.state.contact).toBe('j3 link ↔ Universal Robots UR5e · shoulder_lift link');
    expect(store.state.q).not.toEqual(studio.ik.result!.q);
  });

  it('is the only one that looks out for the others', async () => {
    const { studio } = await openStudio('planar_3r', 'ur5e'), looksOut = (key: string) => !!studio.crew.session(key)!.neighbours;
    expect([!!studio.session!.neighbours, looksOut('r2')]).toEqual([true, false]);
    studio.take('r2');
    expect([!!studio.session!.neighbours, looksOut('main')]).toEqual([true, false]);
  });
});

describe('Restart', () => {
  it('takes everyone to the beginning, playing or not, and lets go of the selected stop', async () => {
    const { studio, store, play, drawn } = await openStudio('ur5e', 'planar_3r');
    for (const key of ['r2', 'main']) {
      studio.take(key);
      store.set({ mode: 'trajectory', playing: true });
    }
    const start = drawn();
    play(20);
    expect(drawn()).not.toEqual(start);
    studio.restartStage();
    expect(drawn()).toEqual(start);
    expect(store.state).toMatchObject({ time: 0, playing: true });
    play(20);
    store.set({ playing: false, selectedStop: 1 });
    expect(store.state.time).toBeGreaterThan(20 * FRAME);
    studio.restartStage();
    expect(store.state).toMatchObject({ time: 0, selectedStop: null });
    expect(drawn()).toEqual(start);
    studio.take('r2');
    expect(store.state.time).toBe(0);
  });
});

describe('a robot taken off the stage', () => {
  it('is let go of, in control or not', async () => {
    const { studio, store, play, freed } = await openStudio('ur5e', 'planar_3r', 'stanford_arm'), { viewport, crew } = studio;
    removeFromScene(store, 'r2');
    expect(viewport.bystanderKeys()).toEqual(['r3']);
    expect(crew.session('r2')).toBeNull();
    removeFromScene(store, 'main');
    expect(studio.session!.id).toBe('preset:stanford_arm');
    expect(viewport.bystanderKeys()).toEqual([]);
    expect(crew.session('main')).toBeNull();
    play(20);
    expect(freed).toEqual(['preset:planar_3r', 'preset:ur5e']);
  });
});
