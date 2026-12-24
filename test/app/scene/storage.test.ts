/** A stage of several robots, saved and brought back. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initialState } from '@/app/bootstrap/initial-state';
import { addToScene, removeFromScene } from '@/app/controller/stage/scene';
import { ORIGIN } from '@/app/scene/frame';
import { freshRobot } from '@/app/scene/parked';
import { restoreScene, saveScene } from '@/app/scene/storage';
import { Store } from '@/app/state/store';
import type { LibraryEntry, StudioState } from '@/app/state/types';
import { library, loaded, memory, studio } from '../../support/scene-store';

describe('scene storage', () => {
  beforeEach(() => memory.clear());

  it('saves a stage of several robots and brings it back', () => {
    const store = studio();
    store.set({ q: [3] });
    const key = addToScene(store, 'cad:panda');
    const back = restoreScene(library)!;
    expect(back.activeKey).toBe(key);
    expect(back.robots.map((r) => r.entryId)).toEqual(['cad:ur5e', 'cad:panda']);
    expect(back.robots[0].parked!.q).toEqual([3]);
    expect(back.robots[1].parked).toBeNull();
  });

  it('brings the robot in control back with what it was doing', () => {
    vi.stubGlobal('location', { search: '' });
    const store = studio(), path = { q: [1, 2], mode: 'trajectory', waypoints: [[0, 0], [1, 1]], stopOpts: [{}, {}], duration: 9 } as unknown as Partial<StudioState>;
    store.set({ library: initialState(null).library, activeId: 'preset:ur5e' });
    addToScene(store, 'preset:puma560');
    loaded(store, path);
    saveScene(store.state);
    expect(initialState(null)).toMatchObject({ activeId: 'preset:puma560', activeKey: store.state.activeKey, playing: false, ...path });
    store.set({ mode: 'ik', targets: [[0, 0, 1]] });
    saveScene(store.state);
    expect(initialState(null)).toMatchObject({ mode: 'pose', q: [1, 2], targets: [] });
    vi.stubGlobal('location', { search: '?robot=ur5e' });
    expect(initialState(null)).toMatchObject({ activeId: 'preset:ur5e', activeKey: 'main', ...freshRobot() });
  });

  it('brings back a stage saved before robots kept their mode', () => {
    const store = studio();
    addToScene(store, 'cad:panda');
    const saved = JSON.parse(memory.get('robot-studio.scene.v1')!);
    delete saved.robots[0].parked.mode;
    memory.set('robot-studio.scene.v1', JSON.stringify(saved));
    expect(restoreScene(library)!.robots[0].parked).toEqual(freshRobot());
  });

  it('leaves the stage another tab saved alone while it has one robot itself', async () => {
    addToScene(studio(), 'cad:panda');
    const saved = memory.get('robot-studio.scene.v1');
    vi.resetModules();
    const tab = await import('@/app/scene/storage'), one = studio().state;
    tab.saveScene(one);
    expect(memory.get('robot-studio.scene.v1')).toBe(saved);
    tab.saveScene({ ...one, scene: [...one.scene, { key: 'r2', entryId: 'cad:go2', base: { ...ORIGIN }, parked: null }] });
    expect(memory.get('robot-studio.scene.v1')).not.toBe(saved);
    tab.saveScene(one);
    expect(memory.size).toBe(0);
  });

  it('keeps a stage that needs the catalog for the next visit when that cannot be read', async () => {
    addToScene(studio(), 'cad:panda');
    const saved = memory.get('robot-studio.scene.v1');
    vi.stubGlobal('location', { search: '' });
    vi.resetModules();
    const visit = await import('@/app/bootstrap/initial-state'), stage = await import('@/app/controller/stage/scene');
    const store = new Store(visit.initialState(null));
    stage.bindScene(store);
    expect(store.state.scene.map((r) => r.entryId)).toEqual(['preset:puma560']);
    stage.addToScene(store, 'preset:ur5e');
    stage.removeFromScene(store, 'r2');
    expect(memory.get('robot-studio.scene.v1')).toBe(saved);
    // The catalog is back, and a stage put together with it is one to keep.
    store.set({ library: [...store.state.library, ...library] });
    stage.addToScene(store, 'cad:go2');
    expect(restoreScene([...store.state.library])!.robots.map((r) => r.entryId)).toEqual(['preset:puma560', 'cad:go2']);
  });

  it('waits for the catalog with a robot built from its parts too', () => {
    const built = { id: 'mine:1', title: 'Husky + UR5e', group: 'mine', build: { base: 'armor-husky', arm: 'ur5e' } } as LibraryEntry, preset = { ...library[0], id: 'preset:x' };
    memory.set('robot-studio.scene.v1', JSON.stringify({ activeKey: 'main', robots: [{ key: 'main', entryId: 'mine:1', base: ORIGIN }, { key: 'r2', entryId: 'preset:x', base: ORIGIN }] }));
    expect(restoreScene([built, preset])).toBeNull();
    expect(restoreScene([built, preset, ...library])!.robots.map((r) => r.entryId)).toEqual(['mine:1', 'preset:x']);
  });

  it('starts a lone robot fresh, as before', () => {
    const store = studio();
    const key = addToScene(store, 'cad:panda');
    removeFromScene(store, key);
    expect(restoreScene(library)).toBeNull();
  });

  it('skips robots no longer in the library and bad records', () => {
    saveScene({ ...studio().state, activeKey: 'r2', scene: [
      { key: 'main', entryId: 'cad:ur5e', base: { ...ORIGIN }, parked: null },
      { key: 'r2', entryId: 'cad:gone', base: { ...ORIGIN }, parked: null },
      { key: 'r3', entryId: 'cad:go2', base: { x: 1, y: 2, yaw: 0 }, parked: { q: 'broken' } as never },
    ] });
    const back = restoreScene(library)!;
    expect(back.robots.map((r) => r.key)).toEqual(['main', 'r3']);
    expect(back.activeKey).toBe('main');
    expect(back.robots[1].parked).toBeNull();
    memory.set('robot-studio.scene.v1', '{not json');
    expect(restoreScene(library)).toBeNull();
  });
});
