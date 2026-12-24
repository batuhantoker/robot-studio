/** Another robot picked in the library: who is in control, and what Build and the others do, until it has loaded, or can't. */
import { describe, expect, it, vi } from 'vitest';
import type { Mode } from '@/app/state/types';
import { addLink, rawOf } from '@/ui/builder/edit';
import { FRAME, moved, openStudio } from '../../../support/studio';

type Stage = Awaited<ReturnType<typeof openStudio>>;

/** Less than this is rounding: the stage is drawn from where the robot in control stands. */
const STILL = 1e-9;

/** Ten frames along its path. */
const running = ({ store, play }: Stage) => {
  store.set({ mode: 'trajectory', playing: true });
  play(10);
  return store.state.waypoints;
};
const pick = ({ store }: Stage, name: string) => store.set({ activeId: name.includes(':') ? name : `preset:${name}` });
const specOf = ({ store }: Stage, id: string) => store.state.library.find((e) => e.id === id)!.spec!;

describe('the robot in control while the one picked loads', () => {
  it('goes on, and stays when it is picked again', async () => {
    const stage = await openStudio('ur5e'), { studio, store, play, hold, freed } = stage, waypoints = running(stage), { session } = studio, { sessionVersion } = store.state;
    const late = hold('stanford_arm');
    pick(stage, 'stanford_arm');
    play(5);
    expect(studio.session === session).toBe(true);
    pick(stage, 'ur5e');
    await late.arrive();
    play(20);
    expect(studio.session === session).toBe(true);
    expect(store.state).toMatchObject({ time: 35 * FRAME, waypoints, sessionVersion });
    expect(store.state.draft).toBe(specOf(stage, 'preset:ur5e'));
    expect(freed).toEqual(['preset:stanford_arm']);
  });

  it('leaves the other nothing of its own when a third is added first', async () => {
    const stage = await openStudio('ur5e'), { studio, store, play, drawn, hold, settle } = stage, late = hold('stanford_arm');
    running(stage);
    pick(stage, 'stanford_arm');
    play(5);
    const was = drawn('main');
    studio.addRobot('preset:planar_3r');
    await settle();
    expect(moved(was, drawn('main'))).toBeLessThan(STILL);
    await late.arrive();
    const arm = studio.crew.session('main')!;
    expect(arm.id).toBe('preset:stanford_arm');
    expect(studio.crew.doing('main')).toBeNull();
    expect(studio.crew.poses()[0].q).toEqual(arm.home);
    studio.take('main');
    expect(store.state).toMatchObject({ mode: 'pose', q: arm.home });
    expect(store.state.waypoints[0]).toEqual(arm.home);
  });
});

describe('a place taken back while its new robot loads', () => {
  it('has nobody in control, and nothing trips over the robot that stood there', async () => {
    const stage = await openStudio('ur5e', 'planar_3r'), { studio, store, play, hold } = stage, late = hold('stanford_arm');
    studio.take('r2');
    pick(stage, 'stanford_arm');
    studio.take('main');
    store.set({ mode: 'pilot' });
    play(2);
    studio.take('r2');
    for (const mode of ['pilot', 'physics', 'ik', 'task', 'workspace', 'motion', 'trajectory'] as Mode[]) {
      store.set({ mode, playing: true });
      play(2);
      expect(studio.session).toBeNull();
    }
    await late.arrive();
    play(1);
    expect(studio.session!.id).toBe('preset:stanford_arm');
    expect(store.state).toMatchObject({ fieldsOf: 'preset:stanford_arm', q: studio.session!.home });
  });

  it('holds the others where they are until then, and lets them go on from there', async () => {
    const stage = await openStudio('planar_3r', 'ur5e'), { studio, store, play, drawn, hold } = stage, late = hold('stanford_arm');
    running(stage);
    studio.take('r2');
    running(stage);
    studio.take('main');
    pick(stage, 'stanford_arm');
    studio.take('r2');
    play(40);
    const was = drawn('r2');
    studio.take('main');
    play(60);
    await late.arrive();
    expect(moved(was, drawn('r2'))).toBeLessThan(STILL);
    play(1);
    const step = moved(was, drawn('r2'));
    expect(step).toBeGreaterThan(0.001);
    expect(step).toBeLessThan(0.02);
    expect(store.state.stopped).toBeNull();
  });
});

describe('Build while a robot loads', () => {
  it('shows and edits the one picked, not the one before it', async () => {
    const stage = await openStudio('planar_3r'), { studio, store, play, settle, hold } = stage;
    const mine = async (name: string) => (studio.commitDraft({ ...rawOf(store.state.draft!), name }), await settle(), store.state.activeId);
    const a = await mine('A');
    pick(stage, 'cylindrical_robot');
    await settle();
    const b = await mine('B'), late = hold(a), links = specOf(stage, a).links.map((l) => l.name), framed = vi.spyOn(studio.viewport, 'fit');
    pick(stage, a);
    expect(store.state.draft).toBe(specOf(stage, a));
    studio.commitDraft({ ...rawOf(store.state.draft!), payload_mass: 1.25 });
    play(10);
    await late.arrive();
    expect(specOf(stage, a)).toMatchObject({ name: 'A', payload_mass: 1.25 });
    expect(specOf(stage, a).links.map((l) => l.name)).toEqual(links);
    expect(specOf(stage, b).name).toBe('B');
    expect(studio.session!.spec!.payload_mass).toBe(1.25);
    expect(framed).toHaveBeenCalledOnce();
  });

  it('keeps each of two quick edits, though the copy they are made to has yet to load', async () => {
    const { studio, store, play, settle } = await openStudio('planar_3r');
    const add = () => studio.commitDraft(addLink(rawOf(store.state.draft!), 'revolute'));
    add();
    add();
    play(10);
    await settle();
    expect(studio.session!.joints).toHaveLength(5);
  });
});

describe('a robot picked that cannot be loaded', () => {
  it('leaves the one before it its name, its pose and its path, and says so', async () => {
    const stage = await openStudio('ur5e'), { studio, store, play, settle, hold, said } = stage, waypoints = running(stage), { session } = studio, { sessionVersion } = store.state;
    const broken = hold('stanford_arm');
    pick(stage, 'stanford_arm');
    play(5);
    await broken.fail('no such mesh');
    play(5);
    expect(studio.session === session).toBe(true);
    expect(store.state).toMatchObject({ activeId: 'preset:ur5e', draftError: 'no such mesh', time: 20 * FRAME, waypoints, sessionVersion, playing: true });
    expect(store.state.draft).toBe(specOf(stage, 'preset:ur5e'));
    expect(store.state.scene.map((r) => r.entryId)).toEqual(['preset:ur5e']);
    expect(said).toEqual(['Stanford Arm could not be loaded: no such mesh']);
    pick(stage, 'stanford_arm');
    await settle();
    expect(studio.session!.id).toBe('preset:stanford_arm');
  });

  it('leaves it its place too when a third was taken meanwhile', async () => {
    const stage = await openStudio('ur5e', 'planar_3r'), { studio, store, drawn, hold, settle } = stage, broken = hold('stanford_arm'), was = drawn('main');
    pick(stage, 'stanford_arm');
    studio.take('r2');
    await broken.fail('no such mesh');
    expect(store.state).toMatchObject({ activeKey: 'r2', scene: [{ entryId: 'preset:ur5e' }, { entryId: 'preset:planar_3r' }] });
    expect(moved(was, drawn('main'))).toBeLessThan(STILL);
    studio.take('main');
    await settle();
    expect(studio.session!.id).toBe('preset:ur5e');
  });
});
