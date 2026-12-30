/** Two robots that would touch as each is made ready for its work, face to face: they take their places before anybody looks, so nothing stops the stage. */
import { openStudio } from '../../../support/studio';
import { expect, it, vi } from 'vitest';
import { Team } from '@/core/site/robots/team';
import { away, feed } from '../../../support/site/arms';
import { site } from '../../../support/site/made';

/** Who has stopped the stage in the first picture with both of them, and whether it goes on. */
async function comes() {
  const { studio, store, play, settle } = await openStudio('iiwa14', 'ur5e'), { site: desk, site: { plant } } = studio, job = { from: 'belt-1', to: 'belt-2' };
  store.set({ surroundings: { ...store.state.surroundings, environment: 'built', motion: true }, mode: 'stage' });
  studio.viewport.setSurroundings(store.state.surroundings);
  desk.open({ ...site(...feed(4), ...away(2, 0.1, -0.6)), robots: [{ key: 'main', entry: 'preset:iiwa14', at: { x: 0, y: 0, yaw: 0 }, set: job }, { key: 'r2', entry: 'preset:ur5e', at: { x: 1.23, y: 0.14, yaw: 0 }, set: job }] });
  await settle();
  const { time } = plant;
  play(1);
  const by = store.state.stopped?.robots;
  play(64);
  return { by, goesOn: plant.time > time };
}

it('get to work where they would have been in each other’s way', async () => {
  const appear = vi.spyOn(Team.prototype, 'appear').mockReturnValue();
  expect(await comes()).toEqual({ by: ['main', 'r2'], goesOn: false });
  appear.mockRestore();
  expect(await comes()).toEqual({ by: undefined, goesOn: true });
});
