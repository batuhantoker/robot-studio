/** Robots that come, or are put somewhere else: they take their places before anybody looks, so that nothing stops the stage. */
import { openStudio } from '../../../support/studio';
import { describe, expect, it, vi } from 'vitest';
import { moved } from '@/core/site/edit/change';
import { Team } from '@/core/site/robots/team';
import { Planner } from '@/core/site/robots/work/planner';
import type { Spot } from '@/core/site/types';
import { away, feed } from '../../../support/site/arms';
import { site } from '../../../support/site/made';

/** Robots that bring blocks from one belt to another, standing so high at these places, on a stage that runs. */
async function working(stand: number, second: [x: number, y: number], ...places: [string, Spot][]) {
  const all = await openStudio(places[0][0], ...places.slice(1).map(([id]) => id)), { studio, store } = all, { site: desk } = studio;
  store.set({ surroundings: { ...store.state.surroundings, environment: 'built', motion: true }, mode: 'stage' });
  studio.viewport.setSurroundings(store.state.surroundings);
  desk.open({ ...site(...feed(4), ...away(2, ...second)), robots: places.map(([id, at], i) => ({ key: i ? `r${i + 1}` : 'main', entry: `preset:${id}`, at, set: { from: 'belt-1', to: 'belt-2', ...(stand && { stand }) } })) });
  await all.settle();
  return { ...all, desk, plant: desk.plant };
}

describe('two that would touch as each is made ready for its work, face to face', () => {
  /** Who has stopped the stage in the first picture with both of them, and whether it goes on. */
  async function comes() {
    const { store, plant, play } = await working(0, [0.1, -0.6], ['iiwa14', { x: 0, y: 0, yaw: 0 }], ['ur5e', { x: 1.23, y: 0.14, yaw: 0 }]), { time } = plant;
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
});

describe('one in the middle of its work', () => {
  /** Its joints before and in the first picture after it is put there, and where it stood for the stage while it looked for a pose to begin with. */
  async function put(to: Spot, carried?: 'there' | 'back') {
    const { desk, store, plant, play } = await working(0.5, [0.35, 0], ['iiwa14', { x: 0, y: 0, yaw: 0 }]), robot = () => plant.team.worker('main')!, there = moved(store.state.site, { main: to }), { begin } = Planner.prototype;
    play(1);
    for (let i = 0; i < 64 * 30 && !robot().held; i++) play(1);
    if (carried) { desk.preview(there); play(2); }
    const was = [...robot().q], stood: number[][] = [], looks = vi.spyOn(Planner.prototype, 'begin').mockImplementation(function (this: Planner, ...asked) {
      stood.push(plant.robots.map(({ x }) => x));
      return begin.apply(this, asked);
    });
    if (carried === 'back') desk.drop();
    else desk.change(there);
    play(1);
    looks.mockRestore();
    const { q, arm } = robot(), far = (a: readonly number[], b: readonly number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    return { stood, isFolded: far(q.slice(1), arm.ready.slice(1)) < 0.05, stays: far(q, was) < 0.15 };
  }

  it('begins anew where it is put, and looks for room where everyone stands by now', async () => {
    expect(await put({ x: 0.3, y: 0, yaw: 0 })).toEqual({ stood: [[0.3]], isFolded: true, stays: false });
    expect(await put({ x: 0, y: 0, yaw: 0.5 })).toMatchObject({ isFolded: true, stays: false });
  });

  it('works on from the pose it is in where it is only shifted, or carried there and maybe back again', async () => {
    expect(await put({ x: 0.05, y: 0, yaw: 0.1 })).toMatchObject({ isFolded: false, stays: true });
    for (const carried of ['there', 'back'] as const) expect(await put({ x: 0.3, y: 0, yaw: 0 }, carried)).toMatchObject({ isFolded: false, stays: true });
  });
});
