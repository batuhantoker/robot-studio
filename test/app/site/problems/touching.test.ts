import { openStudio } from '../../../support/studio';
import { describe, expect, it } from 'vitest';
import { jog } from '@/app/collision/jog';
import { Touching } from '@/app/site/problems/touching';
import { Wrong } from '@/app/site/problems/wrong';
import { moved } from '@/core/site/edit/change';
import type { Item } from '@/core/site/types';
import { told } from '../../../support/site/checks';
import { item, site } from '../../../support/site/made';

/** Bent over a bench 65 cm high that stands before it, and reaching down into its top. */
const OVER = [0, 0, 0, -1.2, 0, 1.4, 0], INTO = [0, 0.6, 0, -1.2, 0, 1.4, 0];
const bench = (y = 0) => item('bench-1', 0.75, y, 0, { height: 0.65 });

/** An iiwa on a stage that was built, in a pose of its own. */
async function at(q: number[], ...items: Item[]) {
  const { studio, store, play } = await openStudio('iiwa14'), { viewport } = studio;
  store.set({ surroundings: { ...store.state.surroundings, environment: 'built' }, mode: 'stage' });
  studio.site.change({ ...store.state.site, items: site(...items).items });
  viewport.setSurroundings(store.state.surroundings);
  store.set({ q });
  play(1);
  const touching = new Touching(studio), wrong = new Wrong(studio.site, () => false, (last) => touching.problems(last));
  const said = () => touching.problems().map((p) => told(studio.site.plant.layout, p));
  return { studio, store, play, touching, wrong, said };
}

describe('a robot on a stage that was built', () => {
  it('says what it reaches into, and moves out of it', async () => {
    const { studio: { site: desk }, store, said, wrong, play } = await at(INTO, bench(), item('bench-2', -3));
    expect(said()).toEqual(['main touches Workbench. [Move it out]']);
    wrong.look(0);
    const [problem] = wrong.look(400), better = wrong.mend(problem)!;
    expect(better.items).toEqual(store.state.site.items);
    desk.change(better);
    play(2);
    expect(said()).toEqual([]);
    const { x, y } = store.state.scene[0].base;
    expect(Math.hypot(x, y)).toBeGreaterThan(0.05);
    expect(Math.hypot(x, y)).toBeLessThan(1.2);
  });

  it('has the thing moved instead, when that was moved into it', async () => {
    const { studio: { site: desk }, store, said, wrong, play } = await at(INTO, bench(4));
    expect(said()).toEqual([]);
    wrong.look(0);
    desk.change(moved(store.state.site, { 'bench-1': { x: 0.75, y: 0, yaw: 0 } }));
    wrong.look(100);
    const [problem] = wrong.look(500);
    desk.change(wrong.mend(problem)!);
    play(2);
    expect([said(), store.state.scene[0].base.x, store.state.scene[0].base.y]).toEqual([[], 0, 0]);
  });
});

it('says what it runs into on its way for as long as it goes on, and no longer once that is gone', async () => {
  const { studio, store, play, said } = await at(OVER, bench()), { surroundings } = store.state;
  expect(said()).toEqual([]);
  store.set({ waypoints: [OVER, INTO, OVER], stopOpts: [{}, {}, {}], duration: 4, doing: 'trajectory', surroundings: { ...surroundings, motion: true } });
  const seen: number[] = [];
  for (let i = 0; i < 40; i++) {
    play(16);
    seen.push(said().length);
  }
  const first = seen.indexOf(1);
  expect([first > 0, first < 12, seen.slice(first).every((n) => n === 1)]).toEqual([true, true, true]);
  store.set({ surroundings: { ...surroundings, motion: false } });
  play(2);
  expect(said()).toHaveLength(1);
  studio.site.change(moved(store.state.site, { 'bench-1': { x: 0.75, y: 4, yaw: 0 } }));
  play(2);
  expect(said()).toEqual([]);
});

it('stops at a thing when its joints are moved by hand, and may leave it by any way', async () => {
  const { studio } = await at(OVER, bench()), s = studio.session!, down = jog(s, OVER, INTO);
  expect(down.contact).toMatch(/ ↔ Workbench$/);
  expect(down.q[1]).toBeGreaterThan(OVER[1]);
  expect(down.q[1]).toBeLessThan(INTO[1]);
  expect(jog(s, INTO, OVER)).toEqual({ q: OVER, contact: null });
  studio.viewport.setSurroundings({ ...studio.store.state.surroundings, environment: 'open' });
  expect(jog(s, OVER, INTO).contact).toBeNull();
});
