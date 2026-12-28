/** Every way to steer a robot that is at its work takes it off that, from where it is seen: the real studio. */
import { openStudio } from '../../../support/studio';
import { describe, expect, it } from 'vitest';
import { isPlaying, plays, sendsBack, takes, takesOver } from '@/app/site/work/duty';
import type { Mode } from '@/app/state/types';
import { aims } from '@/app/studio/input/targets';
import type { Vec3 } from '@/core/math/linear/vec';
import { away, feed } from '../../../support/site/arms';
import { site } from '../../../support/site/made';

/** An arm that brings metal blocks from one belt to another, looked at in this mode, with one in its hand. */
async function looked(mode: Mode) {
  const all = await openStudio('iiwa14'), { studio, store, play } = all, { plant } = studio.site, robot = () => plant.team.worker('main')!;
  store.set({ surroundings: { ...store.state.surroundings, environment: 'built', motion: true }, mode: 'stage' });
  studio.viewport.setSurroundings(store.state.surroundings);
  studio.site.open({ ...site(...feed(4), ...away(2, 0.35, 0)), robots: [{ key: 'main', entry: 'preset:iiwa14', at: { x: 0, y: 0, yaw: 0 }, set: { from: 'belt-1', to: 'belt-2', stand: 0.5 } }] });
  await all.settle();
  play(1);
  store.set({ mode });
  for (let i = 0; i < 64 * 40 && !robot().held; i++) play(1);
  const tip = () => [...studio.bus.latest!.posed.frames.tip.p] as Vec3;
  return { ...all, plant, robot, tip, good: robot().held!.good };
}

describe('a robot at its work', () => {
  it('doesn’t play what the mode has for it, and doesn’t count as playing', async () => {
    const { store, robot, play } = await looked('trajectory');
    expect([store.state.duty, isPlaying(store.state)]).toEqual(['on', false]);
    const { q } = robot();
    play(20);
    expect(robot().q).not.toEqual(q);
    expect(store.state.targets).toEqual([]);
  });

  it('is taken over by its handle in IK, and goes to where that is dragged', async () => {
    const { studio, store, play, tip, robot, good } = await looked('ik'), [x, y, z] = tip(), { q } = studio.bus.latest!;
    // The handle rides on its tool.
    expect(studio.overlays.target.marker.position.distanceTo({ x, y, z } as never)).toBeLessThan(1e-6);
    aims(store, 0, [x, y, z + 0.12]);
    expect([store.state.duty, store.state.mode, store.state.q]).toEqual(['off', 'ik', q]);
    play(60);
    expect(tip()[2]).toBeCloseTo(z + 0.12, 2);
    expect([robot().isLed, robot().held!.good]).toEqual([true, good]);
  });

  it('is taken over by a play button, for the path, and paused and sent back', async () => {
    const { store, play, robot } = await looked('trajectory');
    plays(store, 'trajectory');
    expect([store.state.duty, isPlaying(store.state)]).toEqual(['off', true]);
    play(30);
    expect(store.state.time).toBeGreaterThan(0.3);
    plays(store);
    expect([store.state.duty, isPlaying(store.state)]).toEqual(['off', false]);
    sendsBack(store);
    play(1);
    expect([store.state.duty, robot().isLed]).toEqual(['on', false]);
  });

  it('hands what it holds to Pilot’s gripper, has it back, and is rid of it once that is opened', async () => {
    const { studio, store, play, robot, good, plant } = await looked('pilot'), { pilot } = studio;
    takesOver(store);
    play(2);
    expect(pilot.armState()).toMatchObject({ closed: true, holding: 'Metal block' });
    expect(robot().held!.good).toBe(good);
    sendsBack(store);
    play(2);
    expect([robot().held?.good, good.by]).toEqual([good, 'main']);
    takesOver(store);
    play(2);
    pilot.armGrip();
    play(64 * 2);
    expect([robot().held, good.by, pilot.armState()!.holding]).toEqual([null, null, null]);
    // It lies on something, and the robot gets on with the next one.
    expect(plant.goods.has(good.id)).toBe(true);
    sendsBack(store);
    const { parts } = plant.tally.of('main');
    for (let i = 0; i < 64 * 40 && plant.tally.of('main').parts === parts; i++) play(1);
    expect(plant.tally.of('main').parts).toBeGreaterThan(parts);
  });

  it('puts what it holds back where a mode has a thing of its own for its hand', async () => {
    const { store, play, robot, good, plant } = await looked('physics');
    takes(store);
    play(1);
    expect(robot().held).toBeNull();
    expect(good.by === 'main' || !plant.goods.has(good.id) ? good.on : 'on something').not.toBeNull();
  });
});

it('without a job nothing of this changes anything', async () => {
  const { store } = await openStudio('iiwa14');
  takes(store);
  sendsBack(store);
  expect(store.state.duty).toBeUndefined();
  plays(store, 'trajectory', true);
  expect(isPlaying(store.state)).toBe(true);
});
