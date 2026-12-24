/** Built robots in quick hands: copies, changes that change nothing, and one left while it is being changed. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CatalogRobot } from '@/app/robots/catalog';
import { Store } from '@/app/state/store';
import type { LibraryEntry, StudioState } from '@/app/state/types';
import type { RobotBuild } from '@/core/build/recipe';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
vi.stubGlobal('window', globalThis);
const robots = ['Husky', 'UR5e', 'Panda'].map((title) => ({ id: title.toLowerCase(), title, maker: 'x', dof: 6, license: { spdx: 'MIT' } })) as CatalogRobot[];
vi.mock('@/app/robots/catalog', () => ({ catalog: () => ({ robots }), loadCatalog: async () => null }));
const { Builds } = await import('@/app/controller/studio/builds');

const build: RobotBuild = { base: 'husky', arm: 'ur5e', tool: null, at: { x: 0, y: 0, yaw: 0 }, load: 1 };

describe('built robots in quick hands', () => {
  const rebuild = vi.fn();
  let store: Store<StudioState>, builds: InstanceType<typeof Builds>;
  const now = () => store.state.library.find((e) => e.id === store.state.activeId)!;
  const titles = () => store.state.library.filter((e) => e.build).map((e) => e.title);

  beforeEach(() => {
    vi.useFakeTimers();
    rebuild.mockClear();
    store = new Store({ library: [{ id: 'preset:x', title: 'X', group: 'preset' } as LibraryEntry], activeId: 'preset:x', scene: [], sessionVersion: 0, draftError: null as string | null } as unknown as StudioState);
    builds = new Builds(store, rebuild);
    builds.add(build);
  });
  afterEach(() => vi.useRealTimers());

  it('numbers those with the same parts', () => {
    builds.add(build);
    builds.duplicate();
    expect(titles()).toEqual(['Husky + UR5e 3', 'Husky + UR5e 2', 'Husky + UR5e']);
    builds.change({ arm: 'panda' });
    expect(now().title).toBe('Husky + Panda');
    builds.change({ arm: 'ur5e' });
    expect(now().title).toBe('Husky + UR5e 3');
  });

  it('names a copy after the one it was made of', () => {
    builds.rename('Porter');
    builds.duplicate();
    builds.duplicate();
    expect(titles()).toEqual(['Porter copy 2', 'Porter copy', 'Porter']);
    expect(now().build).toEqual(build);
  });

  it('does nothing when the same part is picked again', () => {
    const { library } = store.state;
    builds.change({ arm: 'ur5e' });
    vi.runAllTimers();
    expect(store.state.library).toBe(library);
    expect(rebuild).not.toHaveBeenCalled();
  });

  it('keeps the entry for a change of load, since a new one would load the robot again', () => {
    const before = now();
    builds.change({ load: 4 });
    expect(now()).toBe(before);
    builds.change({ arm: 'panda' });
    expect(now()).not.toBe(before);
  });

  it('starts afresh as long as the robot from before the new part still stands there', () => {
    builds.change({ arm: 'panda' });
    vi.runAllTimers();
    builds.change({ at: { x: 0.1, y: 0, yaw: 0 } });
    vi.runAllTimers();
    store.set({ sessionVersion: 1 });
    builds.change({ at: { x: 0.2, y: 0, yaw: 0 } });
    vi.runAllTimers();
    expect(rebuild.mock.calls).toEqual([[true], [true], [false]]);
  });

  it('starts afresh when nothing has come to the stage yet, whatever is changed', () => {
    builds.change({ at: { x: 0.1, y: 0, yaw: 0 } });
    vi.runAllTimers();
    expect(rebuild.mock.calls).toEqual([[true]]);
  });

  it('tries a part again that couldn’t be loaded, and forgets why it couldn’t', () => {
    builds.change({ arm: 'panda' });
    vi.runAllTimers();
    store.set({ draftError: 'a file is missing' });
    builds.change({ load: 2 });
    expect(store.state.draftError).toBe('a file is missing');
    builds.change({ arm: 'panda' });
    expect(store.state.draftError).toBeNull();
    vi.runAllTimers();
    expect(rebuild.mock.calls).toEqual([[true], [true]]);
  });

  it('compiles nothing over a robot picked, or added, right after the change', () => {
    const { id } = now();
    builds.change({ arm: 'panda' });
    store.set({ activeId: 'preset:x' });
    vi.runAllTimers();
    store.set({ activeId: id });
    builds.change({ arm: 'ur5e' });
    builds.add({ ...build, arm: 'panda' });
    vi.runAllTimers();
    expect(rebuild).not.toHaveBeenCalled();
    expect(titles()).toEqual(['Husky + Panda', 'Husky + UR5e']);
  });
});
