/** What follows from a change in the store: stops, modes, the robot picked and the tool fitted. */
import { describe, expect, it, vi } from 'vitest';
import { fitTool } from '@/app/library/edit/tools';
import { fittedTool, wear } from '@/app/robots/tools/fitted';
import { Store } from '@/app/state/store';
import type { LibraryEntry, StudioState } from '@/app/state/types';
import type { Studio } from '@/app/studio/studio';
import { wireStore } from '@/app/studio/wiring';
import type { Settings } from '@/core/site/types';
import { rawOf } from '@/ui/builder/edit';
import { openStudio } from '../../support/studio';

describe('the selected stop', () => {
  it('has the time on it, follows the path, and goes when the path plays or is left', async () => {
    const { store } = await openStudio('planar_3r'), path = store.state.waypoints;
    store.set({ mode: 'trajectory', playing: false, selectedStop: 2 });
    expect(store.state.time).toBe(4);
    store.set({ duration: 3 });
    expect(store.state.time).toBe(2);
    store.set({ waypoints: path.slice(0, 2) });
    expect(store.state).toMatchObject({ selectedStop: 1, time: 3 });
    store.set({ playing: true });
    expect(store.state.selectedStop).toBeNull();
    store.set({ playing: false, selectedStop: 1 });
    store.set({ mode: 'pose' });
    expect(store.state.selectedStop).toBeNull();
  });
});

describe('entering a mode', () => {
  it('pins every limb where it is in IK, and lets go after it', async () => {
    const { studio, store } = await openStudio('planar_3r');
    store.set({ mode: 'ik' });
    expect(store.state.targets).toHaveLength(1);
    expect(store.state.targets[0]).toEqual(studio.analysis.stopTips()[0]);
    store.set({ mode: 'pose' });
    expect(store.state.targets).toEqual([]);
  });

  it('opens the analysis beside Physics, unless the tour is on, and beside Workspace with its cloud', async () => {
    const { store } = await openStudio('planar_3r');
    store.set({ tab: 'live', touring: true, mode: 'physics' });
    expect(store.state.tab).toBe('live');
    store.set({ touring: false, mode: 'pose' });
    store.set({ mode: 'physics' });
    expect(store.state.tab).toBe('analysis');
    store.set({ tab: 'live', mode: 'pose' });
    store.set({ mode: 'workspace' });
    expect(store.state).toMatchObject({ tab: 'analysis', overlays: { workspace: true } });
  });
});

describe('the robot in control', () => {
  it('is replaced by the one picked in the library, from its defaults', async () => {
    const { studio, store, play, settle, freed } = await openStudio('planar_3r');
    store.set({ mode: 'trajectory', playing: true });
    play(5);
    store.set({ activeId: 'preset:cylindrical_robot' });
    await settle();
    expect(studio.session!.id).toBe('preset:cylindrical_robot');
    expect(store.state.scene.map((r) => r.entryId)).toEqual(['preset:cylindrical_robot']);
    expect(store.state).toMatchObject({ time: 0, q: studio.session!.home });
    play(20);
    expect(freed).toEqual(['preset:planar_3r']);
  });

  it('becomes one of my own robots with its first edit, unless that makes no sense', async () => {
    const { studio, store, settle } = await openStudio('planar_3r'), raw = rawOf(studio.session!.spec!), { library } = store.state;
    studio.commitDraft({ ...raw, links: [] });
    expect(store.state).toMatchObject({ draftError: 'links must be a nonempty array', activeId: 'preset:planar_3r', library });
    studio.commitDraft({ ...raw, name: 'Mine' });
    await settle();
    expect(store.state.library).toHaveLength(library.length + 1);
    expect(store.state.library.find((e) => e.id === store.state.activeId)).toMatchObject({ group: 'mine', title: 'Mine' });
    expect(studio.session!.title).toBe('Mine');
    expect(store.state.draftError).toBeNull();
  });
});

describe('a tool fitted on an arm', () => {
  const ur5e = { id: 'cad:ur5e', catalogId: 'ur5e' } as LibraryEntry;

  /** A UR5e, loading as soon as its tool changes; `arm` is the one in control so far, at a place with these settings. */
  function bench(arm: object | null, set?: Settings) {
    const store = new Store({ library: [ur5e], activeId: ur5e.id, activeKey: 'main', scene: [{ key: 'main', entryId: ur5e.id, ...(set && { set }) }], q: [] } as unknown as StudioState);
    let loaded!: (arm: object | null) => void;
    const activate = vi.fn(() => new Promise<object | null>((done) => (loaded = done))), studio = { store, session: arm, activate, goOn: () => false, syncBystanders() {}, bus: { on() {} } };
    wireStore(studio as unknown as Studio);
    wear('ur5e', null);
    /** Then `arm` is what was loaded, and `now` who is in control. */
    const arrive = async (arm: object | null, now = arm) => (Object.assign(studio, { session: now }), loaded(arm), await new Promise((done) => queueMicrotask(() => done(null))));
    return { store, activate, arrive, fit: () => fitTool(store, 'parallel') };
  }

  it('stays its own when another robot is taken before it has loaded', async () => {
    const { activate, arrive, fit } = bench({ id: 'ur5e', fitted: null });
    fit();
    expect(activate).toHaveBeenCalledTimes(1);
    await arrive(null, { id: 'panda', fitted: 'suction' });
    expect(fittedTool('ur5e')).toBe('parallel');
  });

  it('is given up when the arm came back without it', async () => {
    const { arrive, fit } = bench({ id: 'ur5e', fitted: null });
    fit();
    await arrive({ id: 'ur5e', fitted: null });
    expect(fittedTool('ur5e')).toBeNull();
  });

  it('goes on the arm of its place alone where that has a job, and is given up there', async () => {
    const { store, activate, arrive, fit } = bench({ id: 'ur5e', fitted: null }, { from: 'belt-1' }), its = () => store.state.scene[0].set;
    fit();
    expect([activate.mock.calls.length, its(), fittedTool('ur5e')]).toEqual([1, { tool: 'parallel', from: 'belt-1' }, null]);
    await arrive({ id: 'ur5e', fitted: null });
    expect([activate.mock.calls.length, its()]).toEqual([1, { tool: 'none', from: 'belt-1' }]);
  });

  it('is put on once the arm has arrived, when that was still loading', async () => {
    const { store, activate, arrive, fit } = bench(null);
    store.set({ activeKey: 'r2' });
    fit();
    expect(activate).toHaveBeenCalledTimes(1);
    await arrive({ id: 'ur5e', fitted: null });
    expect(activate).toHaveBeenCalledTimes(2);
  });
});
