/** What the panel says of the robots on the stage and of what stopped them, and its Restart. */
import { describe, expect, it, vi } from 'vitest';
import { sceneControls } from '@/app/controller/stage/scene-controls';
import type { Studio } from '@/app/controller/studio/studio';
import { Store } from '@/app/state/store';
import type { LibraryEntry, SceneRobot, StudioState } from '@/app/state/types';

const library = [{ id: 'puma', title: 'PUMA 560' }, { id: 'ur5e', title: 'Universal Robots UR5e' }] as LibraryEntry[];
const standing = (...ids: string[]) => ids.map((entryId, i): SceneRobot => ({ key: `r${i + 1}`, entryId, base: { x: 0, y: 0, yaw: 0 }, parked: null }));

/** A PUMA and two UR5e, the first of them in control. */
function stage(patch: Partial<StudioState> = {}, parts: object = {}) {
  const store = new Store({
    scene: standing('puma', 'ur5e', 'ur5e'), library, activeKey: 'r2', mode: 'pose', playing: false, contact: null, stopped: null, touching: null,
    waypoints: [], motion: { preset: null, speed: 1, size: 1 }, q: [0], ...patch,
  } as unknown as StudioState);
  const studio = {
    store, crew: { doing: () => null, session: () => ({}), onChange: () => {} }, take: vi.fn(), task: { clip: null, onChange: () => {} },
    motion: { presets: [{ id: 'eight', label: 'Figure 8' }], clip: null }, physics: null,
    analysis: { restartPhysics: vi.fn() }, restartStage: vi.fn(), session: {}, loads: () => false, viewport: { activeKey: 'r2' }, ...parts,
  };
  return { store, studio, controls: sceneControls(studio as unknown as Studio) };
}

describe('the robots in the panel', () => {
  it('numbers a robot that stands there again, and falls back to the id', () => {
    const { store, controls } = stage();
    expect(controls.robots().map((r) => [r.name, r.active])).toEqual([['PUMA 560', false], ['Universal Robots UR5e', true], ['Universal Robots UR5e (2)', false]]);
    store.set({ scene: standing('ur5e', 'gone') });
    expect(controls.robots().map((r) => r.name)).toEqual(['Universal Robots UR5e', 'gone']);
  });

  it('tells who goes on and who holds still', () => {
    const crew = { doing: (key: string) => (key === 'r1' ? 'Trajectory' : null), session: (key: string) => (key === 'r4' ? null : {}), onChange: () => {} };
    const { controls } = stage({}, { crew });
    expect(controls.doing('r1')).toEqual({ label: 'Trajectory', plays: true });
    expect(controls.doing('r3')).toBeNull();
    expect(controls.doing('r4')).toEqual({ label: 'Not loaded', plays: false });
    expect(stage({}, { crew, loads: () => true }).controls.doing('r4')).toEqual({ label: 'Loading…', plays: false });
  });

  it('says of a robot added that it is the one to load, while the one before it still stands', () => {
    const crew = { doing: () => null, session: (key: string) => (key === 'r1' ? {} : null), onChange: () => {} };
    const { controls } = stage({}, { crew, session: null, viewport: { activeKey: 'r3' } });
    expect(controls.doing('r3')).toBeNull();
    expect(controls.doing('r2')).toEqual({ label: 'Not loaded', plays: false });
  });

  it('says of the robot in control whether its mode has anything to play', () => {
    const { store, controls } = stage();
    expect(controls.doing('r2')).toEqual({ label: 'Pose', plays: false });
    store.set({ mode: 'trajectory', waypoints: [[0]] });
    expect(controls.doing('r2')).toEqual({ label: 'Trajectory', plays: false });
    store.set({ waypoints: [[0], [1]] });
    expect(controls.doing('r2')).toEqual({ label: 'Trajectory', plays: true });
    const moving = stage({ mode: 'motion', motion: { preset: 'eight', speed: 1, size: 1 } }, { motion: { presets: [{ id: 'eight', label: 'Figure 8' }], clip: {} } });
    expect(moving.controls.doing('r2')).toEqual({ label: 'Figure 8', plays: true });
  });

  it('says of it what it goes on with while the stage is built', () => {
    const { store, controls } = stage({ mode: 'stage', doing: null, waypoints: [[0], [1]] });
    expect(controls.doing('r2')).toEqual({ label: 'Stage', plays: false });
    store.set({ doing: 'trajectory' });
    expect(controls.doing('r2')).toEqual({ label: 'Trajectory', plays: true });
    const moving = stage({ mode: 'stage', doing: 'motion', motion: { preset: 'eight', speed: 1, size: 1 } }, { motion: { presets: [{ id: 'eight', label: 'Figure 8' }], clip: {} } });
    expect(moving.controls.doing('r2')).toEqual({ label: 'Figure 8', plays: true });
  });
});

describe('a robot under the pointer', () => {
  it('is not taken by a click that is for the camera looking out', () => {
    const pilot = { lookingOut: true }, { controls } = stage({}, { pilot, viewport: { robotHit: () => ({ key: 'r3', d: 2 }) } });
    expect(controls.robotAt(1, 2)).toBeNull();
    pilot.lookingOut = false;
    expect(controls.robotAt(1, 2)).toBe('r3');
  });
});

describe('what stopped the stage', () => {
  it('is a meeting of two robots', () => {
    const { controls } = stage({ stopped: { robots: ['r3', 'r1'], contact: { a: 'Parallel gripper', b: 'elbow' } } });
    expect(controls.stopped()).toEqual({ contact: 'Universal Robots UR5e (2) · Parallel gripper ↔ PUMA 560 · elbow', pair: true });
  });

  it('is what one robot did by itself, under its own name whoever is in control', () => {
    const { store, controls } = stage({ stopped: { robots: ['r2'], contact: { a: 'elbow', b: 'floor' } } });
    const said = { contact: 'Universal Robots UR5e · elbow ↔ floor', pair: false };
    expect(controls.stopped()).toEqual(said);
    store.set({ activeKey: 'r1' });
    expect(controls.stopped()).toEqual(said);
  });

  it('is not what a slider ran into', () => {
    expect(stage({ contact: 'elbow ↔ floor' }).controls.stopped()).toBeNull();
  });
});

describe('restart', () => {
  it('takes everyone back, and a running simulation with them', () => {
    const { store, studio, controls } = stage();
    controls.restart();
    expect(studio.restartStage).toHaveBeenCalledTimes(1);
    expect(studio.analysis.restartPhysics).not.toHaveBeenCalled();
    store.set({ mode: 'physics' });
    controls.restart();
    expect(studio.analysis.restartPhysics).toHaveBeenCalledTimes(1);
  });
});
