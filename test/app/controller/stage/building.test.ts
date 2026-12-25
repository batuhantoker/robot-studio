/** Robots while the stage is built: who goes on, who holds the pose it has, and the one clock they are on. */
import { describe, expect, it } from 'vitest';
import { identityTransform } from '@/core/math/linear/transform';
import type { Mode } from '@/app/state/types';
import { enterMode } from '@/ui/shell/modes';
import { FRAME, moved, openStudio } from '../../../support/studio';

/** Less than this is rounding: the stage is drawn from where the robot in control stands. */
const STILL = 1e-9;

/** One arm in its motion, twice as fast as it comes, the other on its path and in control. */
async function twoThatRun() {
  const stage = await openStudio('planar_3r', 'stanford_arm'), { studio, store, play } = stage;
  store.set({ motion: { preset: 'circle', speed: 2, size: 1 } });
  enterMode(store, 'motion');
  play(5);
  studio.take('r2');
  enterMode(store, 'trajectory');
  play(5);
  const run = (motion: boolean) => store.set({ surroundings: { ...store.state.surroundings, motion } });
  return { ...stage, run };
}

describe('robots that run, while the stage is built', () => {
  it('go on from where they are, and clicking one after the other changes nothing about it', async () => {
    const { studio, store, play, drawn } = await twoThatRun(), { crew } = studio;
    let was = drawn();
    enterMode(store, 'stage');
    expect(moved(was, drawn())).toBeLessThan(STILL);
    expect(store.state).toMatchObject({ mode: 'stage', doing: 'trajectory', playing: true, time: 5 * FRAME });
    studio.restartStage();
    play(40);
    const alone = drawn();
    studio.restartStage();
    for (const [key, doing] of [['main', 'motion'], ['r2', 'trajectory'], ['main', 'motion'], ['r2', 'trajectory']] as const) {
      play(10);
      was = drawn();
      studio.take(key);
      expect(moved(was, drawn())).toBeLessThan(STILL);
      expect(store.state).toMatchObject({ mode: 'stage', doing });
    }
    expect([crew.clock, moved(alone, drawn()) < STILL]).toEqual([40 * FRAME, true]);
  });

  it('stand with Pause, start over with everyone, and make 1, 2, 5 or 10 seconds in one', async () => {
    const { studio, store, play, drawn, run } = await twoThatRun(), { crew } = studio;
    enterMode(store, 'stage');
    run(false);
    play(1);
    const was = drawn();
    play(9);
    expect([moved(was, drawn()) < STILL, store.state.playing]).toEqual([true, false]);
    studio.restartStage();
    play(1);
    expect([crew.clock, store.state.time, store.state.playing, moved(was, drawn('main')) > STILL]).toEqual([0, 0, false, true]);
    run(true);
    for (const pace of [1, 2, 5, 10]) {
      studio.restartStage();
      store.set({ sitePace: pace });
      play(32);
      // A path starts over at its end; a motion counts on, at its own speed.
      expect([crew.clock, store.state.time]).toEqual([pace / 2, pace / 2]);
      studio.take('main');
      expect(store.state.time).toBeCloseTo(pace, 9);
      studio.take('r2');
    }
  });

  it('go on in the mode the stage is left for: the one in control does what it always did there', async () => {
    const { studio, store, play, drawn, run } = await twoThatRun(), { q } = store.state;
    enterMode(store, 'stage');
    store.set({ sitePace: 10 });
    play(8);
    let was = drawn('r2');
    enterMode(store, 'trajectory');
    expect([moved(was, drawn('r2')) < STILL, store.state.doing]).toEqual([true, undefined]);
    const { time } = store.state;
    play(8);
    expect(store.state.time - time).toBeCloseTo(8 * FRAME, 9);
    enterMode(store, 'stage');
    play(3);
    was = drawn('main');
    enterMode(store, 'pose');
    play(3);
    expect([store.state.q, studio.bus.latest!.q]).toEqual([q, q]);
    expect([store.state.playing, moved(was, drawn('main')) > STILL]).toEqual([true, true]);
    enterMode(store, 'stage');
    expect(store.state.doing).toBeNull();
    run(false);
    play(1);
    enterMode(store, 'pose');
    expect(store.state.playing).toBe(false);
  });

  it('stop where their joints are set by hand, only the one that was meant', async () => {
    const { studio, store, play, drawn } = await twoThatRun(), q = store.state.q.map((v) => v + 0.05);
    enterMode(store, 'stage');
    play(3);
    store.set({ q, contact: null });
    const was = [drawn('r2'), drawn('main')];
    play(5);
    expect([store.state.doing, studio.bus.latest!.q]).toEqual([null, q]);
    expect([moved(was[0], drawn('r2')) < STILL, moved(was[1], drawn('main')) > STILL]).toEqual([true, true]);
    studio.take('main');
    play(3);
    studio.take('r2');
    expect([store.state.doing, moved(was[0], drawn('r2')) < STILL]).toEqual([null, true]);
  });

  it('wait for one that loads, and the clock with them', async () => {
    const { studio, store, play, drawn, hold } = await twoThatRun(), { crew } = studio, late = hold('cylindrical_robot');
    enterMode(store, 'stage');
    play(2);
    studio.addRobot('preset:cylindrical_robot');
    const { clock } = crew;
    play(5);
    expect(crew.clock).toBe(clock);
    await late.arrive();
    const was = drawn('main', 'r2');
    play(4);
    expect([crew.clock - clock, store.state.doing, moved(was, drawn('main', 'r2')) > STILL]).toEqual([4 * FRAME, null, true]);
  });
});

describe('a robot in its motion', () => {
  const moving = async () => {
    const stage = await openStudio('planar_3r'), { store, play } = stage;
    store.set({ motion: { preset: 'circle', speed: 1, size: 1 } });
    enterMode(store, 'motion');
    play(5);
    return stage;
  };

  it('goes on with it when it comes back as another build of itself', async () => {
    const { studio, store, play } = await moving(), { library, activeId } = store.state, { session } = studio;
    enterMode(store, 'stage');
    store.set({ library: library.map((e) => (e.id === activeId ? { ...e } : e)) });
    await studio.activate(false);
    expect(studio.session).not.toBe(session);
    play(3);
    expect([store.state.doing, store.state.time]).toEqual(['motion', 3 * FRAME]);
  });

  it('holds still when it handles an object, which is there only in Motion', async () => {
    const { studio, store, play } = await moving(), was = studio.bus.latest!.q;
    Object.assign(studio.motion.presets.find((p) => p.id === 'circle')!, { prop: true });
    enterMode(store, 'stage');
    play(5);
    expect([store.state.doing, moved(was, studio.bus.latest!.q)]).toEqual([null, 0]);
  });
});

describe('a robot that does anything else', () => {
  it('holds the pose it has from the moment the stage is entered', async () => {
    const { studio, store, play } = await openStudio('stanford_arm'), { home } = studio.session!;
    /** Its joints as drawn in the next frame. */
    const next = () => (play(1), studio.bus.latest!.q);
    const holds = (mode: Mode, moves: () => void) => {
      store.set({ mode: 'pose', q: home, time: 0 });
      enterMode(store, mode);
      moves();
      const was = studio.bus.latest!.q;
      enterMode(store, 'stage');
      expect([mode, moved(was, next())]).toEqual([mode, 0]);
      play(5);
      expect([mode, moved(was, next()), store.state.doing]).toEqual([mode, 0, null]);
      return moved(home, was);
    };
    expect(holds('pose', () => play(1))).toBe(0);
    expect(holds('physics', () => play(40))).toBeGreaterThan(0.001);
    expect(holds('ik', () => (store.set({ targets: [[0.3, 0.5, 0.1]] }), play(3)))).toBeGreaterThan(0.001);
    expect(holds('pilot', () => (studio.pilot.sideStep(-1), play(20)))).toBeGreaterThan(0.001);
    expect(holds('task', () => {
      play(4);
      // Made up once the planner has looked, whatever it has found.
      studio.task.clip = { period: 2, at: (t) => ({ q: home.map((v) => v + t / 10), gap: 0 }), object: () => ({ held: true, offset: identityTransform() }) };
      play(20);
    })).toBeGreaterThan(0.01);
  });
});
