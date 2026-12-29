/** Robots at work on the stage of the real studio: when they begin, where they are drawn, and what stops them. */
import { moved, openStudio } from '../../../support/studio';
import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { sendsBack, takes } from '@/app/site/work/duty';
import type { StudioState } from '@/app/state/types';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { moved as put, without } from '@/core/site/edit/change';
import { adjusted } from '@/core/site/edit/lines/adjust';
import type { Settings } from '@/core/site/types';
import { away, feed } from '../../../support/site/arms';
import { site } from '../../../support/site/made';

const JOB = { from: 'belt-1', to: 'belt-2', stand: 0.5 }, SECOND = 64;

/** A robot beside a belt that brings metal blocks and one that takes them away, and another further off. */
async function shop(other = 'planar_3r', job: Settings = JOB) {
  const all = await openStudio('iiwa14', other), { studio, store, play } = all, { site: desk, site: { plant } } = studio;
  store.set({ surroundings: { ...store.state.surroundings, environment: 'built', motion: true }, mode: 'stage' });
  studio.viewport.setSurroundings(store.state.surroundings);
  desk.open({ ...site(...feed(4), ...away(2, 0.35, 0)), robots: [{ key: 'main', entry: 'preset:iiwa14', at: { x: 0, y: 0, yaw: 0 }, set: job }, { key: 'r2', entry: `preset:${other}`, at: { x: 0, y: -4, yaw: 0 } }] });
  await all.settle();
  const { team } = plant, laid = (key = 'main') => plant.tally.of(key).parts;
  const gives = (key: string, set: Settings) => desk.change(adjusted(plant.layout, key, set));
  /** Seconds on the stage until it has laid so many more. */
  const lays = (n: number, key = 'main', most = 90) => { const until = laid(key) + n; let s = 0; for (; laid(key) < until && s < most; s++) play(SECOND); return s; };
  return { ...all, plant, team, laid, gives, lays };
}

describe('a robot with a job', () => {
  it('gets to work by itself, and is drawn as its work has it, on its stand', async () => {
    const { studio, team, lays, play, laid, drawn } = await shop();
    expect(lays(3)).toBeLessThan(60);
    expect([studio.session!.assembly.stand, laid('r2'), team.worker('r2')]).toEqual([0.5, 0, undefined]);
    let far = 0;
    const s = studio.session!, set = vi.spyOn(s.rigs[0]!.grip!, 'set'), was = drawn('main'), gaps = new Set<number>();
    for (let i = 0; i < 6 * SECOND; i++) {
      play(1);
      const { q, gap } = team.worker('main')!, wrist = s.limbs[0].chain, tip = chainFrames(wrist, q).tip.p, { x, y, z } = s.assembly.effector!.group.getWorldPosition(new Vector3());
      // The stage's floor is the robot's own, half a metre further down.
      expect(Math.hypot(x - tip[0], y - tip[1], z - tip[2])).toBeLessThan(1e-6);
      expect(set).toHaveBeenLastCalledWith(gap);
      gaps.add(gap);
      far = Math.max(far, moved(was, drawn('main')));
    }
    expect(far).toBeGreaterThan(0.3);
    expect(gaps.size).toBeGreaterThan(1);
  });

  it('goes on as another robot beside the one in control, and when that changes', async () => {
    const { studio, settle, lays, team } = await shop();
    lays(1);
    studio.take('r2');
    await settle();
    expect(lays(2)).toBeLessThan(40);
    studio.take('main');
    await settle();
    expect(lays(2)).toBeLessThan(40);
    expect(team.says('main')).toMatchObject({ state: expect.stringMatching(/works|waits/) });
  });

  it('goes on in every mode it is only looked at in', async () => {
    const { store, lays, play } = await shop();
    for (const mode of ['pose', 'ik', 'trajectory', 'motion', 'pilot', 'task', 'workspace'] as const) {
      store.set({ mode });
      play(1);
      expect([mode, store.state.duty, lays(1) < 40]).toEqual([mode, 'on', true]);
    }
  });

  it('stops as it is seen when somebody takes it over, with what it holds, and goes on from wherever that leaves it', async () => {
    const { studio, store, play, team, lays, plant, drawn } = await shop(), robot = () => team.worker('main')!;
    lays(1);
    store.set({ mode: 'pose' });
    for (let i = 0; i < 20 * SECOND && !robot().held; i++) play(1);
    const was = drawn('main'), { good } = robot().held!, { q } = studio.bus.latest!;
    takes(store);
    play(1);
    expect(moved(was, drawn('main'))).toBeLessThan(1e-9);
    expect([store.state.q, robot().isLed, robot().held!.good]).toEqual([q, true, good]);
    // It rides along as the tool has it.
    const tip = () => chainFrames(robot().arm.chain, robot().q).tip.p, off = () => { const [x, y, z] = tip(), { at } = good; return Math.hypot(at.x - x, at.y - y, at.z + 0.5 - z); }, far = off();
    store.set({ q: q.map((v, i) => v + (i === 0 ? 0.4 : i === 3 ? 0.2 : 0)) });
    play(SECOND);
    expect([good.by, plant.goods.has(good.id)]).toEqual(['main', true]);
    expect(moved(was, drawn('main'))).toBeGreaterThan(0.1);
    expect(robot().q).toEqual(store.state.q);
    expect(Math.abs(off() - far)).toBeLessThan(0.05);
    sendsBack(store);
    let most = 0;
    for (let i = 0, last = [...robot().q]; i < 10 * SECOND; i++) {
      play(1);
      most = Math.max(most, ...robot().q.map((v, k) => Math.abs(v - last[k])));
      last = [...robot().q];
    }
    expect(most).toBeLessThan(0.15);
    expect(lays(2)).toBeLessThan(40);
  });

  it('gets back to work once the stage is entered again, and when another robot is taken', async () => {
    const { studio, store, team, lays, play, settle } = await shop();
    play(1);
    store.set({ mode: 'pose' });
    takes(store);
    play(2);
    expect(team.worker('main')!.isLed).toBe(true);
    store.set({ mode: 'stage' });
    play(1);
    expect([store.state.duty, team.worker('main')!.isLed]).toEqual(['on', false]);
    expect(lays(1)).toBeLessThan(40);
    takes(store);
    studio.take('r2');
    await settle();
    play(2);
    // That one has no job.
    expect([store.state.duty, team.worker('main')!.isLed]).toEqual([undefined, false]);
    expect(lays(1)).toBeLessThan(40);
  });

  it('is free where another setting is shown, and what it held is back on a belt', async () => {
    const { studio, store, team, plant, play, lays } = await shop(), shows = (environment: StudioState['surroundings']['environment']) => {
      store.set({ surroundings: { ...store.state.surroundings, environment } });
      studio.viewport.setSurroundings(store.state.surroundings);
    };
    lays(1);
    store.set({ mode: 'pose' });
    for (let i = 0; i < 20 * SECOND && !team.worker('main')!.held; i++) play(1);
    shows('cell');
    play(1);
    expect([store.state.duty, team.worker('main')!.held]).toEqual([undefined, null]);
    expect([...plant.goods.values()].some((g) => g.by === 'main')).toBe(false);
    const q = store.state.q.map((v) => v / 2);
    store.set({ q });
    play(2);
    expect(studio.bus.latest!.q).toEqual(q);
    shows('built');
    play(2);
    expect(store.state.duty).toBe('on');
    expect(lays(2)).toBeLessThan(40);
  });

  it('holds still while it is dragged, and works on from where it is put', async () => {
    const { studio: { site: desk }, store, play, lays, drawn } = await shop();
    lays(1);
    const to = put(store.state.site, { main: { x: 0.1, y: -0.05, yaw: 0.2 } });
    desk.preview(to);
    play(2);
    const was = drawn('main');
    play(SECOND);
    expect(moved(was, drawn('main'))).toBeLessThan(1e-9);
    desk.change(to);
    expect(lays(2)).toBeLessThan(40);
  });

  it('is given one, another one and none in the panel, and undone', async () => {
    const { studio: { site: desk }, gives, team, lays, play } = await shop('planar_3r', {});
    play(SECOND);
    expect(team.worker('main')).toBeUndefined();
    gives('main', JOB);
    expect(lays(1)).toBeLessThan(40);
    gives('main', { from: '', to: '' });
    play(2);
    expect([team.jobOf('main'), team.worker('main')]).toEqual([null, undefined]);
    desk.undo();
    expect(lays(1)).toBeLessThan(40);
  });

  it('is where it begins as soon as it has come, but goes there from where it stood without a job', async () => {
    /** How far off it is in the picture after it was given one, for a robot that has been given that before it came and for others. */
    const off = async (job: Settings, again = false) => {
      const { store, gives, team, play } = await shop('planar_3r', job), was = [...store.state.q];
      play(2);
      if (again) { gives('main', { from: '', to: '' }); play(2); store.set({ q: was }); }
      if (again || job !== JOB) { gives('main', JOB); play(1); }
      return Math.max(...team.worker('main')!.q.map((v, k) => Math.abs(v - was[k])));
    };
    expect([await off(JOB) > 0.3, await off({}) < 0.1, await off(JOB, true) < 0.1]).toEqual([true, true, true]);
  });

  it('is gone with its robot', async () => {
    const { studio: { site: desk }, store, team, lays, play, settle } = await shop();
    lays(1);
    desk.change(without(store.state.site, ['main']));
    await settle();
    play(2);
    expect([team.worker('main'), team.says('main')]).toEqual([undefined, null]);
  });
});

it('says why a robot can’t do its job', async () => {
  const { gives, team, play } = await shop();
  gives('r2', { from: 'belt-1', to: 'belt-2' });
  play(2);
  expect(team.says('r2')).toEqual({ state: 'blocked', text: 'Has no tool to work with' });
  gives('r2', { from: '', to: '' });
  play(2);
  expect(team.says('r2')).toBeNull();
});
