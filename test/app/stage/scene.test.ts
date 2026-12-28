/** Robots added, taken, moved and removed, as the store keeps them. */
import { beforeEach, describe, expect, it } from 'vitest';
import { freshRobot } from '@/app/stage/others/parked';
import { addToScene, removeFromScene, setBase, switchTo } from '@/app/stage/scene';
import type { Store } from '@/app/state/store';
import type { StudioState } from '@/app/state/types';
import type { Settings } from '@/core/site/types';
import { enterMode } from '@/ui/shell/modes';
import { library, loaded, memory, studio } from '../../support/scene-store';

const placement = (store: Store<StudioState>, key: string) => store.state.scene.find((r) => r.key === key)!;

describe('scene state', () => {
  beforeEach(() => memory.clear());

  it('parks the outgoing robot and restores it on the way back', () => {
    const store = studio();
    const own = { q: [0.1, 0.2], focus: 1, waypoints: [[0, 0], [1, 1]], duration: 9, task: { pick: [0.3, 0, 0.1], place: null, moving: 'place' } } as const;
    store.set(own as unknown as Partial<StudioState>);
    const key = addToScene(store, 'cad:panda');
    expect(store.state).toMatchObject({ activeKey: key, activeId: 'cad:panda', ...freshRobot() });
    loaded(store, { q: [5, 5, 5] });
    switchTo(store, 'main');
    expect(store.state).toMatchObject({ activeKey: 'main', activeId: 'cad:ur5e', ...own });
    expect(placement(store, key).parked!.q).toEqual([5, 5, 5]);
    expect(placement(store, 'main').parked).toBeNull();
  });

  it('leaves its job to another robot that is picked in its place, with the tool for it, but no tool without a job', () => {
    const store = studio(), put = (set: Settings) => store.set({ activeId: 'cad:ur5e', scene: [{ ...placement(store, 'main'), entryId: 'cad:ur5e', set }] }), next = () => { store.set({ activeId: 'cad:panda' }); return store.state.scene; };
    put({ tool: 'sander', on: 'holder-1', stand: 0.4 });
    expect(next()).toMatchObject([{ entryId: 'cad:panda', set: { tool: 'sander', on: 'holder-1', stand: 0.4 } }]);
    put({ tool: 'sander', stand: 0.4 });
    expect(next()[0].set).toEqual({ stand: 0.4 });
    put({ tool: 'sander' });
    expect('set' in next()[0]).toBe(false);
  });

  it('restores the fields in the same update that changes the active robot', () => {
    const store = studio();
    store.set({ q: [1] });
    addToScene(store, 'cad:panda');
    const seen: number[][] = [];
    store.on(['activeId'], (s) => seen.push(s.q));
    switchTo(store, 'main');
    expect(seen).toEqual([[1]]);
  });

  it('places the same robot twice under different keys', () => {
    const store = studio();
    store.set({ q: [1] });
    const twin = addToScene(store, 'cad:ur5e');
    expect(twin).not.toBe('main');
    expect(store.state.activeId).toBe('cad:ur5e');
    loaded(store, { q: [2] });
    switchTo(store, 'main');
    expect(store.state.q).toEqual([1]);
    expect(placement(store, twin).parked!.q).toEqual([2]);
  });

  it('leaves a robot to its path and finds it there again, without setting others going', () => {
    const store = studio();
    store.set({ q: [0], mode: 'trajectory', playing: true });
    const holds = addToScene(store, 'cad:panda');
    expect(store.state).toMatchObject({ mode: 'trajectory', playing: true });
    expect(placement(store, 'main').parked!.mode).toBe('trajectory');
    store.set({ mode: 'pose' });
    switchTo(store, 'main');
    expect(store.state).toMatchObject({ mode: 'trajectory', playing: true });
    switchTo(store, holds);
    expect(store.state).toMatchObject({ mode: 'pose', playing: true });
  });

  it('keeps the tool in use when it changes hands, but not pick and place', () => {
    const store = studio();
    const other = addToScene(store, 'cad:panda');
    store.set({ mode: 'ik' });
    switchTo(store, 'main');
    expect(store.state.mode).toBe('ik');
    store.set({ mode: 'task' });
    switchTo(store, other);
    expect(store.state.mode).toBe('pose');
  });

  it('leaves a robot in the pose it was drawn in', () => {
    const store = studio();
    store.set({ q: [1], mode: 'task' });
    const key = addToScene(store, 'cad:panda', [2]);
    expect(placement(store, 'main').parked!.q).toEqual([2]);
    loaded(store, { q: [3] });
    switchTo(store, 'main', [4]);
    expect(placement(store, key).parked!.q).toEqual([4]);
    expect(store.state).toMatchObject({ mode: 'pose', q: [2] });
  });

  it('does not set a robot going that was left before it had loaded', () => {
    const store = studio();
    store.set({ q: [0], mode: 'trajectory', playing: true });
    const key = addToScene(store, 'cad:panda');
    switchTo(store, 'main');
    enterMode(store, 'pose');
    expect(store.state.playing).toBe(false);
    enterMode(store, 'motion');
    switchTo(store, key);
    expect(store.state.mode).toBe('pose');
  });

  it('leaves a robot picked and not yet loaded nothing of the one before it', () => {
    const store = studio();
    store.set({ q: [1], mode: 'trajectory', waypoints: [[0], [1]], duration: 9 });
    store.set({ activeId: 'cad:go2' });
    const key = addToScene(store, 'cad:panda');
    expect(placement(store, 'main')).toMatchObject({ entryId: 'cad:go2', parked: freshRobot() });
    loaded(store, { q: [2] });
    switchTo(store, 'main');
    expect(store.state).toMatchObject({ activeId: 'cad:go2', fieldsOf: null, ...freshRobot() });
    switchTo(store, key);
    expect(store.state).toMatchObject({ activeId: 'cad:panda', fieldsOf: 'cad:panda', q: [2] });
  });

  it('keeps what a robot was doing when it is taken and left before it has loaded', () => {
    const store = studio(), own = { ...freshRobot(), q: [7], mode: 'trajectory' as const, waypoints: [[7], [8]] };
    store.set({ q: [1], scene: [...store.state.scene, { key: 'r2', entryId: 'cad:panda', base: { x: 0, y: 1, yaw: 0 }, parked: own }] });
    switchTo(store, 'r2');
    switchTo(store, 'main');
    expect(placement(store, 'r2').parked).toEqual(own);
  });

  it('plays on for the others while one of them is posed', () => {
    const store = studio();
    store.set({ q: [0], mode: 'trajectory', playing: true });
    addToScene(store, 'cad:panda');
    enterMode(store, 'pose');
    expect(store.state).toMatchObject({ mode: 'pose', playing: true });
    enterMode(store, 'ik');
    expect(store.state).toMatchObject({ mode: 'ik', playing: true });
    store.set({ playing: false });
    enterMode(store, 'pose');
    expect(store.state.playing).toBe(false);
  });

  it('stops when the only one that played is posed', () => {
    const store = studio();
    addToScene(store, 'cad:panda');
    enterMode(store, 'trajectory');
    expect(store.state.playing).toBe(true);
    enterMode(store, 'pose');
    expect(store.state.playing).toBe(false);
  });

  it('spaces new robots out and moves them', () => {
    const store = studio();
    const a = addToScene(store, 'cad:panda');
    const b = addToScene(store, 'cad:go2');
    expect(placement(store, a).base).toEqual({ x: 0, y: 1.2, yaw: 0 });
    expect(placement(store, b).base.y).toBeCloseTo(2.4);
    setBase(store, a, { x: -1, y: 0.5, yaw: 1 });
    expect(placement(store, a).base).toEqual({ x: -1, y: 0.5, yaw: 1 });
  });

  it('swaps the robot at the active placement when the library picks another', () => {
    const store = studio();
    addToScene(store, 'cad:panda');
    store.set({ activeId: 'cad:go2' });
    expect(store.state.scene.map((r) => r.entryId)).toEqual(['cad:ur5e', 'cad:go2']);
  });

  it('removes robots, driving the neighbour when the active one goes, and keeps the last', () => {
    const store = studio();
    store.set({ q: [7] });
    const a = addToScene(store, 'cad:panda');
    const b = addToScene(store, 'cad:go2');
    removeFromScene(store, a);
    expect(store.state.scene.map((r) => r.key)).toEqual(['main', b]);
    expect(store.state.activeKey).toBe(b);
    removeFromScene(store, b);
    expect(store.state).toMatchObject({ activeKey: 'main', activeId: 'cad:ur5e', q: [7] });
    removeFromScene(store, 'main');
    expect(store.state.scene).toHaveLength(1);
  });

  it('drops robots whose library entry is gone, but not the active one', () => {
    const store = studio();
    addToScene(store, 'cad:panda');
    addToScene(store, 'cad:go2');
    store.set({ library: library.filter((e) => e.id !== 'cad:panda' && e.id !== 'cad:go2') });
    expect(store.state.scene.map((r) => r.entryId)).toEqual(['cad:ur5e', 'cad:go2']);
  });
});
