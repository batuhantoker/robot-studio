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
    store = new Store({ library: [{ id: 'preset:x', title: 'X', group: 'preset' } as LibraryEntry], activeId: 'preset:x' } as StudioState);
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
