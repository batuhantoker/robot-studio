/** Robots that load late, not at all, or again after an edit: the one in control goes on, and each finds its place. */
import { describe, expect, it, vi } from 'vitest';
import { rawOf } from '@/ui/builder/edit';
import { FRAME, moved, openStudio } from '../../../support/studio';

type Stage = Awaited<ReturnType<typeof openStudio>>;

/** Ten frames into a motion. */
const circling = ({ studio, store, play }: Stage) => {
  store.set({ mode: 'motion', playing: true, motion: { preset: 'circle', speed: 1, size: 1 } });
  play(10);
  return studio.motion.clip!;
};
const places = ({ store }: Stage) => store.state.scene.map((r) => r.base.y);

describe('a robot that never left its place', () => {
  it('goes on where it was, taken back while another still loads, and when that one arrives', async () => {
    const stage = await openStudio('ur5e'), { studio, store, play, drawn, hold } = stage, clip = circling(stage), was = drawn();
    const late = hold('stanford_arm');
    studio.addRobot('preset:stanford_arm');
    play(3);
    studio.take('main');
    expect(moved(was, drawn('main'))).toBe(0);
    play(5);
    await late.arrive();
    expect(studio.viewport.bystanderKeys()).toEqual(['r2']);
    play(5);
    expect(store.state).toMatchObject({ time: 20 * FRAME, playing: true, stopped: null });
    expect(studio.motion.clip).toBe(clip);
  });

  it('goes on past the timer of an edit made to another', async () => {
    const stage = await openStudio('ur5e', 'planar_3r'), { studio, store, play, settle, loads } = stage, clip = circling(stage);
    const edit = (name: string) => (studio.commitDraft({ ...rawOf(studio.session!.spec!), name }), settle());
    studio.take('r2');
    await edit('A robot of my own');
    store.set({ mode: 'trajectory' });
    play(10);
    void edit('The same, edited');
    studio.take('main');
    play(7);
    await settle();
    const { sessionVersion } = store.state;
    expect(studio.crew.session('r2')!.title).toBe('The same, edited');
    expect(loads).toHaveLength(4);
    play(1);
    await settle();
    expect(store.state.sessionVersion).toBe(sessionVersion + 1);
    expect(store.state.time).toBe(28 * FRAME);
    expect(studio.motion.clip).toBe(clip);
    expect(loads).toHaveLength(4);
    // The robot edited has gone on from where it was as well.
    studio.take('r2');
    expect(store.state).toMatchObject({ mode: 'trajectory', time: 18 * FRAME });
  });
});

describe('a robot that cannot be loaded', () => {
  it('gives control back, is left alone after that, and tried again when it is taken', async () => {
    const stage = await openStudio('ur5e'), { studio, store, play, hold, settle, loads } = stage, clip = circling(stage);
    const broken = hold('stanford_arm');
    studio.addRobot('preset:stanford_arm');
    await broken.fail('no such mesh');
    expect(store.state).toMatchObject({ activeKey: 'main', activeId: 'preset:ur5e', draftError: 'no such mesh', playing: true });
    play(5);
    expect(store.state.time).toBe(15 * FRAME);
    expect(studio.motion.clip).toBe(clip);
    // Any change to the library has the whole stage looked over.
    store.set({ library: [...store.state.library] });
    await settle();
    expect(loads).toEqual(['preset:ur5e', 'preset:stanford_arm']);
    studio.take('r2');
    await settle();
    expect(loads).toEqual(['preset:ur5e', 'preset:stanford_arm', 'preset:stanford_arm']);
    expect(studio.session!.id).toBe('preset:stanford_arm');
    expect(store.state).toMatchObject({ activeKey: 'r2', draftError: null });
  });

  it('stands by when it loads after all, though another has been taken meanwhile', async () => {
    const { studio, hold } = await openStudio('ur5e'), broken = hold('stanford_arm');
    studio.addRobot('preset:stanford_arm');
    await broken.fail('no such mesh');
    const late = hold('stanford_arm');
    studio.take('r2');
    studio.take('main');
    await late.arrive();
    expect(studio.viewport.bystanderKeys()).toEqual(['r2']);
  });
});

describe('a robot just added', () => {
  it('makes room for itself as it arrives in the background, not when it is first taken', async () => {
    const stage = await openStudio('ur5e'), { studio, hold } = stage, late = hold('stanford_arm');
    studio.addRobot('preset:stanford_arm');
    studio.take('main');
    expect(places(stage)).toEqual([0, 1.2]);
    await late.arrive();
    expect(places(stage)).toEqual([0, 1.35]);
    studio.take('r2');
    expect(places(stage)).toEqual([0, 1.35]);
  });

  it('makes room though another was added before it had loaded', async () => {
    const stage = await openStudio('ur5e'), { studio, hold } = stage, first = hold('stanford_arm'), second = hold('cylindrical_robot');
    studio.addRobot('preset:stanford_arm');
    studio.addRobot('preset:cylindrical_robot');
    expect(places(stage)).toEqual([0, 1.2, 2.4]);
    await first.arrive();
    expect(places(stage)).toEqual([0, 3.6, 2.4]);
    await second.arrive();
    expect(places(stage)).toEqual([0, 3.6, 5.1]);
  });

  it('is framed with the others once the last of them stands', async () => {
    const { studio, hold } = await openStudio('ur5e'), first = hold('stanford_arm'), second = hold('cylindrical_robot');
    const framed = vi.spyOn(studio.viewport, 'frameAll');
    studio.addRobot('preset:stanford_arm');
    studio.addRobot('preset:cylindrical_robot');
    studio.take('main');
    await first.arrive();
    expect(framed).not.toHaveBeenCalled();
    await second.arrive();
    expect(framed).toHaveBeenCalledTimes(1);
  });
});
