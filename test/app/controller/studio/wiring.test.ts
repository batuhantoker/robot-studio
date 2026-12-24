/** What follows from a change in the store: stops, modes and the robot picked. */
import { describe, expect, it } from 'vitest';
import { rawOf } from '@/ui/builder/edit';
import { openStudio } from '../../../support/studio';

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
