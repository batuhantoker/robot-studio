/** What the panel says of the robots on the stage and of what stopped them, and its Restart. */
import { describe, expect, it, vi } from 'vitest';
import { wear } from '@/app/robots/tools/fitted';
import { sceneControls } from '@/app/stage/controls';
import { Store } from '@/app/state/store';
import type { LibraryEntry, SceneRobot, StudioState } from '@/app/state/types';
import type { Studio } from '@/app/studio/studio';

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
    site: { plant: { team: { says: () => null } } }, analysis: { restartPhysics: vi.fn() }, restartStage: vi.fn(), session: {}, loads: () => false, viewport: { activeKey: 'r2' }, ...parts,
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

  it('says of one that has a job on the stage how it gets on with that, whoever is in control', () => {
    const says = (key: string) => (key === 'r1' ? { state: 'waits', text: 'Waits for Press' } : key === 'r2' ? { state: 'works', text: 'Loads Press' } : null), { controls } = stage({}, { site: { plant: { team: { says } } } });
    expect(['r1', 'r2', 'r3'].map(controls.doing)).toEqual([{ label: 'Waits for Press', plays: true, state: 'waits' }, { label: 'Loads Press', plays: true, state: 'works' }, null]);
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

describe('what a robot can work with', () => {
  /** As the one in control, or as another; `its` is said of it in the library. */
  const skill = (robot: object, its: object = {}, key = 'r2') => stage({ library: library.map((e) => ({ ...e, ...its })) }, { session: { base: 'fixed', rigs: [null], ...robot }, crew: { doing: () => null, session: () => ({ base: 'fixed', rigs: [{ grip: {} }], ...robot }), onChange: () => {} } }).controls.skill(key);
  const ARM = { catalogId: 'armor-ur10e' }, HOLDS = { rigs: [{ grip: {} }] };

  it('hangs on the tool it has, which can be changed where any fits', () => {
    expect(skill({}, ARM)).toEqual({ does: null, tool: null, stands: true });
    wear('armor-ur10e', 'sander');
    expect(skill({ rigs: [{ run: { foot: 0.07 } }] }, ARM)).toEqual({ does: 'covers', tool: 'sander', stands: true });
    expect(skill({ rigs: [{ run: { behind: 0.17, lays: { within: 0.06 } } }] }, ARM)).toMatchObject({ does: 'welds' });
    expect(skill(HOLDS, ARM)).toMatchObject({ does: 'holds' });
    expect(skill({}, {}, 'r1')).toEqual({ does: 'holds', stands: true });
    wear('armor-ur10e', null);
  });

  it('can be changed for an arm of the studio’s own as well, but is a part of a robot built from two', () => {
    expect(skill(HOLDS, { spec: { effector: 'parallel' } })).toEqual({ does: 'holds', tool: 'parallel', stands: true });
    expect(skill({}, { spec: { effector: 'flange' } })).toEqual({ does: null, tool: null, stands: true });
    expect(skill({ recipe: { arm: 'armor-ur10e' }, base: 'mobile' }, { build: {} })).toEqual({ does: null, built: true, stands: false });
  });

  it('is none for a hand, for what has two arms, walks or drives, and for an arm whose tool is a part of it', () => {
    const own = { catalogId: 'x' };
    expect(skill({ prosthesis: {} }, own)).toEqual({ does: null, stands: false });
    for (const base of ['floating', 'mobile']) expect(skill({ base }, own)).toEqual({ does: null, stands: false });
    expect(skill({}, own)).toEqual({ does: null, stands: true });
  });

  it('is that of its place where that has one, and is changed there', () => {
    const [first, ...others] = standing('ur5e', 'ur5e'), scene = [{ ...first, set: { tool: 'sander' } }, ...others], edit = vi.fn();
    const all = { base: 'fixed', rigs: [null] }, { controls } = stage({ scene, library: [{ ...library[1], ...ARM }] }, { session: all, crew: { doing: () => null, session: () => all, onChange: () => {} }, site: { edit } });
    expect(['r1', 'r2'].map((key) => controls.skill(key)!.tool)).toEqual(['sander', null]);
    controls.equip('r2', 'vacuum_pad');
    controls.equip('r1', null);
    expect(edit.mock.calls).toEqual([['r2', { set: { tool: 'vacuum_pad' } }], ['r1', { set: { tool: 'none' } }]]);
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
