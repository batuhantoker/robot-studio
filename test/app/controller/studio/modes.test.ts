/** What every mode does with the robots when it is entered, paused, started over and left, beside one that runs. */
import { describe, expect, it } from 'vitest';
import type { Mode } from '@/app/state/types';
import { enterMode } from '@/ui/shell/modes';
import { FRAME, moved, openStudio } from '../../../support/studio';

const STILL = 1e-9;

/** A flat arm in a pose set by hand, beside another that is on its path. */
async function besideOneThatRuns() {
  const stage = await openStudio('planar_3r', 'stanford_arm'), { studio, store } = stage, q = studio.session!.home.map((v) => v + 0.1);
  studio.take('r2');
  enterMode(store, 'trajectory');
  studio.take('main');
  store.set({ q, motion: { preset: 'circle', speed: 2, size: 1 } });
  return { ...stage, q };
}

describe('the modes outside of the stage builder', () => {
  it('play the robot in control or have it hold its pose, and the others with their play and pause', async () => {
    const { studio, store, play, drawn, q } = await besideOneThatRuns(), { crew } = studio;
    const set = drawn('main');
    /** Whether the robot in control and the other one move in a few frames, and how many frames of its time it makes in one. */
    const seen = () => {
      const was = [drawn('main'), drawn('r2')], { time } = store.state;
      play(8);
      return [moved(was[0], drawn('main')) > STILL, moved(was[1], drawn('r2')) > STILL, (store.state.time - time) / FRAME / 8];
    };
    const does = (mode: Mode) => {
      store.set({ mode: 'pose', playing: true, time: 0.5, q });
      enterMode(store, mode);
      const entered = [store.state.playing, store.state.time], runs = seen();
      store.set({ playing: false });
      play(1);
      const paused = seen();
      studio.restartStage();
      const again = [store.state.playing, store.state.time, crew.clock];
      store.set({ playing: true });
      play(3);
      enterMode(store, 'pose');
      const left = [store.state.playing, moved(set, drawn('main')) < STILL];
      return { entered, runs, paused, again, left };
    };
    const holds = { entered: [true, 0.5], runs: [false, true, 0], paused: [false, false, 0], again: [false, 0, 0], left: [true, true] };
    for (const mode of ['pose', 'workspace', 'ik', 'pilot', 'task'] as const) expect([mode, does(mode)]).toEqual([mode, holds]);
    expect(does('trajectory')).toEqual({ ...holds, runs: [true, true, 1] });
    expect(does('motion')).toEqual({ ...holds, runs: [true, true, 2] });
    // A simulation has a time of its own.
    expect(does('physics')).toEqual({ ...holds, runs: [true, true, 0] });
  });

  it('start playing where there is something to watch, and hold everyone still where nobody plays', async () => {
    const { store } = await openStudio('planar_3r');
    for (const [mode, playing] of [['trajectory', true], ['pose', false], ['motion', true], ['ik', false], ['task', true], ['workspace', false], ['physics', true], ['pilot', false]] as const) {
      enterMode(store, mode);
      expect([mode, store.state.playing]).toEqual([mode, playing]);
    }
  });

  it('film a path frame by frame, the same twice', async () => {
    const { studio, store, play, drawn } = await besideOneThatRuns(), { crew } = studio;
    store.set({ duration: 1 });
    /** As the recorder does it: still at first, then once through the path. */
    const film = () => {
      studio.restartStage();
      store.set({ mode: 'trajectory', rendering: true, playing: false, time: 0, selectedStop: null });
      const frames: number[][] = [];
      const frame = () => {
        play(1);
        frames.push([store.state.time, crew.clock, ...drawn()]);
      };
      for (let i = 0; i < 3; i++) frame();
      store.set({ playing: true });
      for (let i = 0; i < 1 / FRAME; i++) frame();
      store.set({ rendering: false, playing: false, mode: 'pose' });
      return frames;
    };
    const take = film();
    expect([take[2], take.at(-1)!].map(([time, clock]) => [time, clock])).toEqual([[0, 0], [1, 1]]);
    expect(film()).toEqual(take);
  });
});
