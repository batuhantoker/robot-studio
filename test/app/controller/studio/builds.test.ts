/** Changing a robot built from parts: what is kept, and when it is compiled again. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CatalogRobot } from '@/app/robots/catalog';
import { Store } from '@/app/state/store';
import type { LibraryEntry, StudioState } from '@/app/state/types';
import type { RobotBuild } from '@/core/build/recipe';

const saved = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: () => null, setItem: (k: string, v: string) => void saved.set(k, v) });
vi.stubGlobal('window', globalThis);
const robots = ['Husky', 'UR5e', 'Panda'].map((title) => ({ id: title.toLowerCase(), title, maker: 'x', dof: 6, license: { spdx: 'MIT' } })) as CatalogRobot[];
vi.mock('@/app/robots/catalog', () => ({ catalog: () => ({ robots }), loadCatalog: async () => null }));
const { Builds } = await import('@/app/controller/studio/builds');

const build: RobotBuild = { base: 'husky', arm: 'ur5e', tool: null, at: { x: 0, y: 0, yaw: 0 }, load: 1 };

describe('building a robot from parts', () => {
  const rebuild = vi.fn();
  let store: Store<StudioState>, builds: InstanceType<typeof Builds>;
  const now = () => store.state.library.find((e) => e.id === store.state.activeId)!;

  beforeEach(() => {
    vi.useFakeTimers();
    rebuild.mockClear();
    store = new Store({ library: [{ id: 'preset:x', title: 'X', group: 'preset' } as LibraryEntry], activeId: 'preset:x', scene: [], sessionVersion: 0 } as unknown as StudioState);
    builds = new Builds(store, rebuild);
  });
  afterEach(() => vi.useRealTimers());

  it('puts it in the library and picks it, which is what loads it', () => {
    builds.add(build);
    expect(now()).toMatchObject({ title: 'Husky + UR5e', group: 'mine', build });
    expect(JSON.parse(saved.get('robot-studio.mine.v1')!)).toMatchObject([{ title: 'Husky + UR5e', build }]);
    vi.runAllTimers();
    expect(rebuild).not.toHaveBeenCalled();
  });

  it('compiles once for a burst of changes, afresh when a part was among them', () => {
    builds.add(build);
    builds.change({ arm: 'panda' });
    builds.change({ at: { x: 0.1, y: 0, yaw: 0 } });
    expect(rebuild).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(rebuild.mock.calls).toEqual([[true]]);
    // Moved before the new arm has loaded, and after.
    builds.change({ at: { x: 0.15, y: 0, yaw: 0 } });
    vi.runAllTimers();
    store.set({ sessionVersion: 1 });
    builds.change({ at: { x: 0.2, y: 0, yaw: 0 } });
    vi.runAllTimers();
    expect(rebuild.mock.calls).toEqual([[true], [true], [false]]);
    expect(now().build).toEqual({ ...build, arm: 'panda', at: { x: 0.2, y: 0, yaw: 0 } });
  });

  it('compiles nothing for what it is meant to lift', () => {
    builds.add(build);
    builds.change({ load: 4 });
    vi.runAllTimers();
    expect(rebuild).not.toHaveBeenCalled();
    expect(now().build!.load).toBe(4);
  });

  it('keeps what it is for without compiling anything, also across a new part', () => {
    builds.add(build);
    builds.change({ purpose: 'pick' });
    vi.runAllTimers();
    expect(rebuild).not.toHaveBeenCalled();
    expect(JSON.parse(saved.get('robot-studio.mine.v1')!)[0].build.purpose).toBe('pick');
    builds.change({ arm: 'panda' });
    expect(now().build).toMatchObject({ arm: 'panda', purpose: 'pick' });
    builds.change({ purpose: undefined });
    expect(JSON.parse(saved.get('robot-studio.mine.v1')!)[0].build).not.toHaveProperty('purpose');
  });

  it('names it after its parts until it is given a name', () => {
    builds.add(build);
    builds.change({ arm: 'panda' });
    expect(now().title).toBe('Husky + Panda');
    builds.rename('  Porter ');
    builds.rename('   ');
    builds.change({ arm: 'ur5e' });
    expect(now().title).toBe('Porter');
  });

  it('leaves a robot alone that wasn’t built from parts', () => {
    builds.change({ arm: 'panda' });
    builds.rename('Y');
    expect(now().title).toBe('X');
  });
});
