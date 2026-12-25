/** What is said when robots have stopped the stage, and what the button makes of it. */
import { openStudio } from '../../../support/studio';
import { describe, expect, it } from 'vitest';
import { stopped } from '@/app/controller/site/stopped';
import { Wrong } from '@/app/controller/site/wrong';
import { setBase } from '@/app/controller/stage/scene';
import type { Studio } from '@/app/controller/studio/studio';
import { told } from '../../../support/checks';

/** A flat arm that swings to a UR5e within its reach and back, on a stage that was built. */
async function swinging() {
  const { studio, store, play } = await openStudio('planar_3r', 'ur5e'), { site } = studio, home = studio.session!.home;
  setBase(store, 'r2', { x: 0, y: 0.6, yaw: 0 });
  store.set({ surroundings: { ...store.state.surroundings, environment: 'built' }, mode: 'stage' });
  studio.viewport.setSurroundings(store.state.surroundings);
  const there = home.map((v, k) => (k ? v : v + 1.5));
  store.set({ waypoints: [home, there, home], stopOpts: [{}, {}, {}], duration: 4, doing: 'trajectory' });
  const wrong = new Wrong(site, () => false, (last) => stopped(studio, last)), run = (motion = true) => store.set({ surroundings: { ...store.state.surroundings, motion } });
  const said = () => stopped(studio).map((p) => told(site.plant.layout, p));
  const base = (key: string) => store.state.scene.find((r) => r.key === key)!.base;
  return { studio, store, play, wrong, run, said, base };
}

describe('robots that have stopped the stage', () => {
  it('are named while they stand there, and one of them moves away', async () => {
    const { studio: { site }, store, play, wrong, run, said, base } = await swinging();
    expect(said()).toEqual([]);
    run();
    for (let i = 0; i < 300 && store.state.surroundings.motion; i++) play(1);
    expect([store.state.surroundings.motion, said()]).toEqual([false, ['Stopped: main and r2 would touch. [Move one away]']]);
    play(30);
    expect(said()).toHaveLength(1);
    wrong.look(0);
    const [problem] = wrong.look(400);
    site.change(wrong.mend(problem)!);
    play(1);
    expect([said(), base('main')]).toEqual([[], { x: 0, y: 0, yaw: 0 }]);
    expect(Math.hypot(base('r2').x, base('r2').y)).toBeGreaterThan(0.65);
    run();
    play(300);
    expect([store.state.surroundings.motion, said()]).toEqual([true, []]);
  });

  it('are told by what they would have touched when they are alone', () => {
    const says = (b: string) => stopped({ store: { state: { stopped: { robots: ['main'], contact: { a: 'elbow', b } } } } } as unknown as Studio).map(({ words }) => words);
    expect(says('floor')).toEqual([['Stopped: ', { id: 'main' }, ' would touch the floor.']]);
    expect(says('base')).toEqual([['Stopped: ', { id: 'main' }, ' would touch itself.']]);
  });
});
