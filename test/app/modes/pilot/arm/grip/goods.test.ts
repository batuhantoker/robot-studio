/** A robot at work on a stage that was built: it takes the goods that are there, and lays them down where there is room. */
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Good } from '@/core/site/goods';
import type { Item } from '@/core/site/types';
import { stageBuilt } from '../../../../../support/built';
import { pack } from '../../../../../support/pack';
import { item, site } from '../../../../../support/site/made';

/** A Husky with a UR5e at the middle of a stage, in Pilot, its tool pointing down. */
async function at(...items: Item[]) {
  const { studio, store, play } = await stageBuilt('armor-husky', 'ur5e', 'parallel');
  const { pilot, viewport } = studio;
  store.set({ site: site(...items), surroundings: { ...store.state.surroundings, environment: 'built' }, mode: 'pilot' });
  viewport.setSurroundings(store.state.surroundings);
  play(2);
  const arm = pilot['pilots'].steered!, { plant } = studio.site;
  pilot.armDown();
  play(150);
  const move = (x: number, y: number, z: number, frames = 110) => {
    arm['drag']['drag'] = { id: 1, plane: { normal: new Vector3(0, 0, 1) }, offset: new Vector3(), goal: new Vector3(x, y, z), y: 0 } as never;
    play(frames);
    arm['drag']['drag'] = null;
  };
  const make = (x: number, y: number): Good => { const g = plant.make('blank', 'bench-1', { x: x - 0.75, y, z: 0.65, yaw: 0 }); play(1); return g; };
  return { studio, store, play, pilot, viewport, plant, move, make, grip: () => (pilot.armGrip(), play(60), pilot.armState()!) };
}
const bench = item('bench-1', 0.75, 0, 0, { height: 0.65 });

describe.skipIf(!pack)('a gripper on a stage that was built', () => {
  it('takes a part, lays it down where there is room, and keeps it where there is none', async () => {
    const { make, move, grip, pilot, plant, play } = await at(bench), first = make(0.7, 0.2), second = make(0.7, -0.2);
    move(0.7, 0.2, 0.9);
    pilot.armDown();
    play(150);
    move(0.7, 0.2, 0.67);
    expect(grip()).toMatchObject({ closed: true, holding: 'Metal block', why: null });
    expect([first.by, first.on]).toEqual(['main', null]);

    move(0.7, 0.2, 0.9);
    move(0.72, -0.2, 0.9);
    move(0.72, -0.2, 0.5);
    expect(grip()).toMatchObject({ closed: true, holding: 'Metal block', why: 'No room for it here' });
    move(0.72, -0.2, 0.9);
    expect(pilot.armState()!.why).toBeNull();

    move(0.75, 0, 0.9);
    move(0.75, 0, 0.5);
    expect(grip()).toMatchObject({ closed: false, holding: null, why: null });
    const { x, y, z } = plant.poseOf(first);
    expect([first.by, first.on, z]).toEqual([null, 'bench-1', expect.closeTo(0.65, 9)]);
    expect([Math.abs(x - 0.75), Math.abs(y)].every((d) => d < 0.03)).toBe(true);
    expect(plant.poseOf(second).x).toBeCloseTo(0.7, 9);
  });

  it('lets go of nothing when the stage starts over, or the part is gone with its stage', async () => {
    const { make, move, grip, pilot, plant, play, store } = await at(bench);
    make(0.7, 0.2);
    move(0.7, 0.2, 0.9);
    pilot.armDown();
    play(150);
    move(0.7, 0.2, 0.67);
    expect(grip().holding).toBe('Metal block');
    plant.restart();
    play(2);
    expect(pilot.armState()).toMatchObject({ closed: true, holding: null });
    expect(grip()).toMatchObject({ closed: false, holding: null });
    store.set({ site: site() });
    play(2);
    expect(pilot.armState()).toMatchObject({ loose: false, built: true });
  });
});

describe.skipIf(!pack)('a robot that drives', () => {
  it('stops at what stands on the stage, and goes on where there is room', async () => {
    const { pilot, play, viewport, store } = await at(item('bench-1', 1.6, 0, 0, { height: 0.65 }));
    const drive = (frames: number) => { pilot.steer(0, 1); play(frames); pilot.steer(0, 0); play(5); return viewport.placeOf('main')!.p[0]; };
    const there = drive(200);
    expect([there > 0.3, there < 0.75, pilot.blocked]).toEqual([true, true, true]);
    store.set({ site: site() });
    play(2);
    expect(drive(200)).toBeGreaterThan(there + 0.5);
  });
});
